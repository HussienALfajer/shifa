import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/phone_screen.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/data/papers/paper_repository.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// The papers' requests.
final paperRepositoryProvider = Provider<PaperRepository>(
  (ref) =>
      PaperRepository(ref.watch(shifaApiProvider).core, ref.watch(dioProvider)),
);

/// Everything clinics released to the account (criterion 41); kept on the
/// phone.
final papersProvider = NotifierProvider<PapersNotifier, Loaded<PaperList>>(
  PapersNotifier.new,
);

/// The kind of a row of the list in the store, under the link it came by.
const paperKind = 'paper';

/// The kind of an opened paper in the store, beside its file.
const openedPaperKind = 'paper_opened';

const _aboutKind = 'papers_about';

/// Reads the list and erases from the phone what a clinic took back
/// (criterion 23). Each row is kept under the link it came by, so that the
/// papers of one clinic go with that link and no others do (criterion 31).
class PapersNotifier extends CachedNotifier<PaperList> {
  /// More than anybody has: a server that never ends is not followed for ever.
  static const _mostPages = 50;

  PatientStore? get _storeNow => ref.read(appGateProvider).store;

  @override
  String get kind => paperKind;

  @override
  Future<Json> ask() async {
    final pages = <PaperPage>[];
    String? cursor;
    do {
      final page = await ref.read(paperRepositoryProvider).page(cursor);
      if (!ref.mounted) return const {};
      pages.add(page);
      cursor = page.next;
      // The newest are read while the older ones are still on their way.
      if (cursor != null && state.value == null) {
        final json = await _json(pages);
        if (!ref.mounted) return const {};
        state = Loaded(value: read(json), loading: true);
      }
    } while (cursor != null && pages.length < _mostPages);
    return await _json(pages);
  }

  Future<Json> _json(List<PaperPage> pages) async {
    final store = _storeNow;
    final failed = {for (final page in pages) ...page.unavailable};
    final before = store == null
        ? const <StoredDoc>[]
        : await store.docs(paperKind);
    final fresh = {
      for (final page in pages)
        for (final row in page.items) row['id'],
    };
    final rows = [
      for (final page in pages)
        for (final row in page.items)
          {'paper': row, 'part': partOf(Paper.ofJson(row)).path},
      // A clinic that did not answer has not taken anything back.
      for (final doc in before)
        // Clinics are named here, and two may share a name: what one of them
        // just said of a paper stands.
        if (!fresh.contains(doc.id) &&
            failed.contains(_paperOf(doc.body).clinicName))
          {'paper': doc.body['paper'], 'part': doc.body['part']},
    ];
    return {
      'items': rows,
      'closed': {for (final page in pages) ...page.closed}.toList(),
      'unavailable': failed.toList(),
      'kept': store == null ? const <String>[] : await _opened(store),
    };
  }

  static Future<List<String>> _opened(PatientStore store) async => [
    for (final doc in await store.docs(openedPaperKind)) doc.id,
  ];

  static Paper _paperOf(Json row) => Paper.ofJson(row['paper']! as Json);

  @override
  PaperList read(Json json) {
    final items = [
      for (final row in json['items']! as List) _paperOf(row as Json),
    ];
    // The newest first, also when kept rows were added at the end.
    final order = [for (final (i, paper) in items.indexed) (i, paper)]
      ..sort((a, b) {
        final byDay = b.$2.day.compareTo(a.$2.day);
        return byDay != 0 ? byDay : a.$1.compareTo(b.$1);
      });
    return PaperList(
      items: [for (final (_, paper) in order) paper],
      closed: {...(json['closed']! as List).cast<String>()},
      failed: (json['unavailable']! as List).cast<String>(),
      kept: {...(json['kept']! as List).cast<String>()},
    );
  }

  @override
  Future<StoredDoc?> kept(PatientStore store) async {
    final about = await store.doc(const AccountPart(), _aboutKind, docId);
    if (about == null) return null;
    final rows = await store.docs(paperKind)
      ..sort(
        (a, b) => (a.body['order']! as int).compareTo(b.body['order']! as int),
      );
    return StoredDoc(
      id: docId,
      savedAt: about.savedAt,
      body: {
        ...about.body,
        'items': [for (final row in rows) row.body],
        'kept': await _opened(store),
      },
    );
  }

  @override
  Future<void> keep(PatientStore store, Json json) async {
    final byPart = <String, Map<String, Json>>{
      // A part that lists nothing any more is emptied.
      for (final doc in await store.docs(paperKind))
        doc.body['part']! as String: {},
    };
    final ids = <String, Json>{};
    for (final (i, row) in (json['items']! as List).cast<Json>().indexed) {
      final paper = row['paper']! as Json;
      final id = paper['id']! as String;
      ids[id] = paper;
      (byPart[row['part']! as String] ??= {})[id] = {...row, 'order': i};
    }
    for (final MapEntry(:key, :value) in byPart.entries) {
      if (StorePart.tryParse(key) case final part?) {
        await store.replaceDocs(part, paperKind, value);
      }
    }
    await store.putDoc(const AccountPart(), _aboutKind, docId, {
      'closed': json['closed'],
      'unavailable': json['unavailable'],
    });
    for (final doc in await store.docs(openedPaperKind)) {
      final listed = ids[doc.id];
      final copy = doc.body['paper']! as Json;
      // Taken back; or void or changed since, and then the copy would still
      // pass for good without a connection.
      if (listed?['state'] != copy['state'] ||
          (listed?['editedAt'] != copy['editedAt'] &&
              !_isKeptMouth(listed!, copy)) ||
          _isAnother(listed!, copy)) {
        await _erase(store, doc);
      }
    }
  }

  /// A mouth says its day, and stays until the one sent after it is seen.
  static bool _isKeptMouth(Json listed, Json copy) =>
      copy['mouth'] != null && Paper.ofJson(listed).isAfter(Paper.ofJson(copy));

  /// The mouth or the plan was taken back and another sent: that one is a
  /// first one again, so only that it is new, or its day, tells it from the
  /// copy.
  static bool _isAnother(Json listed, Json copy) =>
      (copy['mouth'] != null || copy['plan'] != null) &&
      listed['editedAt'] == null &&
      (listed['isNew'] == true || listed['date'] != copy['date']);

  Future<void> _erase(PatientStore store, StoredDoc opened) async {
    final part = StorePart.tryParse(opened.body['part']! as String);
    if (part == null) return;
    await store.removeFile(part, opened.id);
    await store.removeDoc(part, openedPaperKind, opened.id);
    if (ref.mounted) ref.read(paperToolsProvider).forgetShared().ignore();
  }

  /// The paper [id] was read here: it is no longer new, and opens without a
  /// connection from now on.
  Future<void> opened(String id) => _change(
    (row) => {
      ...row,
      'paper': {...row['paper']! as Json, 'isNew': false},
    },
    id,
  );

  /// The clinic took the paper [id] back: nothing of it stays here.
  Future<void> gone(String id) async {
    await dropCopy(id);
    await _change((_) => null, id);
  }

  /// Erases the opened copy of the paper [id]: there is a newer one.
  Future<void> dropCopy(String id) async {
    final store = _storeNow;
    if (store == null) return;
    for (final doc in await store.docs(openedPaperKind)) {
      if (doc.id == id) await _erase(store, doc);
    }
  }

  /// Rewrites the row of [id] by [change], or takes it out.
  Future<void> _change(Json? Function(Json row) change, String id) async {
    final store = _storeNow;
    if (store == null) return;
    for (final doc in await store.docs(paperKind)) {
      if (doc.id != id) continue;
      final part = StorePart.tryParse(doc.body['part']! as String);
      if (part == null) continue;
      if (change(doc.body) case final row?) {
        await store.putDoc(part, paperKind, id, row);
      } else {
        await store.removeDoc(part, paperKind, id);
      }
    }
    final now = await kept(store);
    if (now == null || !ref.mounted) return;
    state = Loaded(
      value: read(now.body),
      savedAt: state.savedAt,
      error: state.error,
      loading: state.loading,
    );
  }

  /// Where an opened paper is kept.
  StorePart partOf(Paper paper) =>
      LinkPart(personId: paper.personId, linkId: paper.linkId);
}
