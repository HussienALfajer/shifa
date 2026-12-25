import 'dart:async';

import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/inbox.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/data/appointments/saved_appointment.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// The family's requests.
final familyRepositoryProvider = Provider<FamilyRepository>(
  (ref) => FamilyRepository(ref.watch(shifaApiProvider).core),
);

/// The people of the account and their charts; kept on the phone.
final familyProvider = NotifierProvider<FamilyNotifier, Loaded<Family>>(
  FamilyNotifier.new,
);

/// What the clinics have on the proven number; those that did not answer are
/// `missing`.
typedef FoundOnMyNumber = ({
  List<ChartOnMyNumber> charts,
  List<String> missing,
});

/// The charts on the proven number, and the clinics that did not answer. Not
/// kept: a chart is offered only while the server says so.
final FutureProvider<FoundOnMyNumber> foundChartsProvider =
    FutureProvider.autoDispose<FoundOnMyNumber>((ref) async {
      final (charts, missing) = await ref
          .watch(familyRepositoryProvider)
          .chartsOnMyNumber();
      return (charts: charts, missing: missing);
    }, retry: (_, _) => null);

/// Who sees the holder's file from their own account.
final AsyncNotifierProvider<FileViewers, ViewersNow> fileViewersProvider =
    AsyncNotifierProvider.autoDispose<FileViewers, ViewersNow>(
      FileViewers.new,
      retry: (_, _) => null,
    );

/// See [fileViewersProvider].
class FileViewers extends AsyncNotifier<ViewersNow> {
  @override
  Future<ViewersNow> build() =>
      ref.watch(familyRepositoryProvider).fileViewers();

  /// Closes the holder's file to [viewer].
  Future<void> end(FileViewer viewer) async {
    final left = await ref.read(familyRepositoryProvider).endConsent(viewer.id);
    if (ref.mounted) state = AsyncData(left);
  }
}

/// Reads the family, and erases what the phone keeps of a file that is no
/// longer open to this account (criteria 31, 39).
class FamilyNotifier extends CachedNotifier<Family> {
  static const _keptAs = 'family';

  /// The family as [store] keeps it, where no screen reads it.
  static Future<Family?> keptIn(PatientStore store) async {
    final doc = await store.doc(const AccountPart(), _keptAs, 'all');
    if (doc == null) return null;
    try {
      return Family.of(api.PersonList.fromJson(doc.body));
    } on Object {
      // Kept by a version that wrote it otherwise.
      return null;
    }
  }

  @override
  String get kind => _keptAs;

  @override
  Future<Json> ask() => ref.read(familyRepositoryProvider).persons();

  @override
  Family read(Json json) => Family.of(api.PersonList.fromJson(json));

  /// The charts by person, as they were last answered.
  Map<String, String> _charts = const {};

  /// Whoever has another chart than before, or one that opened or closed.
  Set<String> _moved(Family family) {
    final before = _charts;
    _charts = {
      for (final person in family.people)
        person.id: [
          for (final link in person.links) '${link.id} ${link.file.name}',
        ].join(','),
    };
    return {
      for (final id in {...before.keys, ..._charts.keys})
        if (before.isNotEmpty && before[id] != _charts[id]) id,
    };
  }

  /// What the phone keeps of the whole family at once: with one person or one
  /// chart less, it goes and is asked for again.
  static const List<String> _ofAll = [
    'home',
    AppointmentsNotifier.keptAs,
    SavedAppointment.kind,
    TurnNotifier.keptAs,
    InboxNotifier.keptAs,
  ];

  @override
  Future<void> keep(PatientStore store, Json json) async {
    final before = await keptIn(store);
    final now = read(json);
    final less = before?.people.any(
      (person) =>
          _gone(PersonPart(person.id), now) ||
          person.links.any(
            (link) =>
                link.file == FileAccess.open &&
                _gone(LinkPart(personId: person.id, linkId: link.id), now),
          ),
    );
    if (less ?? false) {
      for (final kind in _ofAll) {
        await store.replaceDocs(const AccountPart(), kind, const {});
      }
    }
    await super.keep(store, json);
  }

  @override
  Future<void> answered(Family value, PatientStore store) async {
    final moved = _moved(value);
    for (final part in await store.parts()) {
      if (_gone(part, value)) await store.erase(part);
    }
    if (ref.mounted && moved.isNotEmpty) {
      // Their papers and answers are others now: asked for at once, not when
      // the app comes back next.
      unawaited(ref.read(papersProvider.notifier).again());
      for (final id in moved) {
        ref.invalidate(healthProvider(id));
      }
    }
    // Their consent ended, and with it what they say of themselves; a clinic
    // that did not answer has not ended anything.
    if (value.failed.isNotEmpty) return;
    for (final person in value.people) {
      if (person.id == value.holder?.id || person.hasOpenFile) continue;
      if (await forgetClosedHealth(store, person.id) && ref.mounted) {
        ref.invalidate(healthProvider(person.id));
      }
    }
  }

  static bool _gone(StorePart part, Family family) {
    switch (part) {
      case AccountPart():
        return false;
      case PersonPart(:final personId):
        return family.person(personId) == null;
      case LinkPart(:final personId, :final linkId):
        final person = family.person(personId);
        if (person == null) return true;
        final link = person.links.where((l) => l.id == linkId).firstOrNull;
        // A clinic that did not answer has not ended anything.
        if (link == null) return family.failed.isEmpty;
        return link.file != FileAccess.open;
    }
  }
}
