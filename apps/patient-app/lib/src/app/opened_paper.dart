import 'dart:async';

import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/data/papers/paper_repository.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// Why a paper is not shown.
enum PaperTrouble {
  /// Its clinic took it back.
  withdrawn,

  /// It is not on this account any more, without saying why.
  gone,

  /// Never opened on this phone, and no connection.
  offline,

  /// What arrived is not what the clinic issued.
  broken,

  /// The clinic's server still makes it.
  slow,

  /// Of a kind that came after this version of the app.
  newer,

  /// The server failed.
  failed,
}

/// A paper as its screen shows it.
@immutable
class PaperView {
  /// What is known of it now.
  const new({
    this.paper,
    this.bytes,
    this.trouble,
    this.error,
    this.newer,
    this.savedAt,
    this.loading = false,
  });

  /// Its words; null until they are there.
  final OpenedPaper? paper;

  /// Its file, only when its hash is the one the clinic's server gave.
  final Uint8List? bytes;

  /// Why it is not shown.
  final PaperTrouble? trouble;

  /// The error behind [PaperTrouble.failed].
  final AppError? error;

  /// The mouth that was sent after [paper], which the phone kept: shown when
  /// the patient asks for it.
  final OpenedPaper? newer;

  /// When the server said [paper], in UTC.
  final DateTime? savedAt;

  /// Whether something is still on its way.
  final bool loading;
}

/// The paper of an id, opened.
final NotifierProviderFamily<OpenedPaperNotifier, PaperView, String>
openedPaperProvider = NotifierProvider.autoDispose
    .family<OpenedPaperNotifier, PaperView, String>(OpenedPaperNotifier.new);

/// Opens one paper: the copy on the phone at once, then the server's word
/// about it. A file is shown and kept only when its bytes have the hash that
/// came with its words (criterion 25); one the clinic took back is erased
/// (criterion 23).
class OpenedPaperNotifier extends Notifier<PaperView> {
  /// Of the paper [id].
  new(this.id);

  /// The paper's id.
  final String id;

  /// Between two questions while the file is made.
  static const wait = Duration(seconds: 2);

  /// How often it is asked before the patient is told to come back later.
  static const _tries = 15;

  Object _run = Object();

  /// The paper that is shown, as the server sent it.
  Json? _sent;

  @override
  PaperView build() {
    final store = ref.watch(appGateProvider.select((s) => s.store));
    final run = _run = Object();
    if (store == null) return const PaperView();
    unawaited(Future.microtask(() => _open(store, run)));
    return const PaperView(loading: true);
  }

  bool _current(Object run) => ref.mounted && identical(run, _run);

  /// Tries again.
  Future<void> retry() async {
    final store = ref.read(appGateProvider).store;
    if (store == null || state.loading) return;
    final run = _run = Object();
    state = PaperView(
      paper: state.paper,
      bytes: state.bytes,
      savedAt: state.savedAt,
      loading: true,
    );
    await _open(store, run);
  }

  /// Opens it anew for a page that comes to it: what is still in memory may
  /// have been erased from the phone meanwhile, and is not shown again.
  Future<void> reopen() async {
    final store = ref.read(appGateProvider).store;
    if (store == null || state.loading) return;
    final run = _run = Object();
    state = const PaperView(loading: true);
    await _open(store, run);
  }

  /// The server refused something about it: what it took back is erased at
  /// once, without asking again.
  Future<void> refused(RefusedError error) => _failed(error, _run = Object());

  /// The plan as the server just said it, in answer to the patient's own
  /// word: shown and kept in place of the one here, and what was asked before
  /// it knows less.
  Future<void> takePlan(api.PlanCopy plan) async {
    final store = ref.read(appGateProvider).store;
    final before = _sent;
    if (store == null || before == null) return;
    final run = _run = Object();
    final json = {...before, 'plan': plainJson(plan)};
    state = PaperView(
      paper: OpenedPaper.ofJson(json),
      savedAt: ref.read(nowProvider)(),
    );
    try {
      await _keep(store, json, null);
    } on Object {
      // The session ended meanwhile: the store is closed, and so is this.
      if (_current(run)) rethrow;
    }
  }

  /// From the kept mouth to the one that was sent after it, which is asked
  /// for if only the list knows of it.
  Future<void> showNewer() async {
    if (state.newer == null) await retry();
    if (!ref.mounted) return;
    if (state.newer case final newer?) state = PaperView(paper: newer);
  }

  PaperRepository get _papers => ref.read(paperRepositoryProvider);

  Future<void> _open(PatientStore store, Object run) async {
    try {
      final copy = await _copy(store);
      if (!_current(run)) return;
      if (copy != null) {
        state = PaperView(
          paper: copy.paper,
          bytes: copy.bytes,
          savedAt: copy.savedAt,
          loading: true,
        );
      }
      await _fromServer(store, run);
    } on Object catch (thrown) {
      if (!_current(run)) return;
      await _failed(AppError.from(thrown), run);
    }
  }

  /// What the phone kept; only a copy that is still whole.
  Future<({OpenedPaper paper, Uint8List? bytes, DateTime savedAt})?> _copy(
    PatientStore store,
  ) async {
    final docs = await store.docs(openedPaperKind);
    final doc = docs.where((doc) => doc.id == id).firstOrNull;
    if (doc == null) return null;
    final savedAt = doc.savedAt;
    try {
      final json = doc.body['paper']! as Json;
      final paper = OpenedPaper.ofJson(json);
      final part = StorePart.tryParse(doc.body['part']! as String);
      final hash = paper.file?.sha256;
      if (paper.file == null) {
        _sent = json;
        return (paper: paper, bytes: null, savedAt: savedAt);
      }
      if (part == null || hash == null) return null;
      final file = await store.file(part, id);
      if (file == null || !isWhole(file.bytes, hash)) return null;
      return (paper: paper, bytes: file.bytes, savedAt: savedAt);
    } on Object {
      // Kept by a version that wrote it otherwise: it is asked for again.
      return null;
    }
  }

  Future<void> _fromServer(PatientStore store, Object run) async {
    if (await _isOfNewerKind(store)) {
      if (_current(run)) state = const PaperView(trouble: PaperTrouble.newer);
      return;
    }
    for (var left = _tries; ; left--) {
      final json = await _papers.paper(id);
      if (!_current(run)) return;
      final paper = OpenedPaper.ofJson(json);
      final hash = paper.file?.sha256;
      final same = hash != null && hash == state.paper?.file?.sha256;
      final kept = same ? state.bytes : null;
      if (paper.file == null || kept != null) {
        final before = state.paper;
        state = _isNewer(paper, before)
            ? PaperView(paper: before, newer: paper)
            : PaperView(
                paper: paper,
                bytes: kept,
                savedAt: ref.read(nowProvider)(),
              );
        _sent = json;
        return await _keep(store, json, kept);
      }
      // A copy of a version that is no longer this one is not shown, and not
      // left to be found without a connection.
      state = PaperView(paper: paper, loading: true);
      if (left == _tries) {
        await ref.read(papersProvider.notifier).dropCopy(id);
      }
      if (!_current(run)) return;
      final bytes = await _file();
      if (!_current(run)) return;
      if (hash != null && bytes != null) {
        if (!isWhole(bytes, hash)) {
          state = PaperView(paper: paper, trouble: PaperTrouble.broken);
          return;
        }
        state = PaperView(paper: paper, bytes: bytes);
        return await _keep(store, json, bytes);
      }
      if (left == 1) {
        state = PaperView(paper: paper, trouble: PaperTrouble.slow);
        return;
      }
      // Made just now: its hash comes with the next words.
      if (bytes == null) await Future<void>.delayed(wait);
      if (!_current(run)) return;
    }
  }

  /// The list says what this version cannot read.
  Future<bool> _isOfNewerKind(PatientStore store) async {
    for (final doc in await store.docs(paperKind)) {
      if (doc.id == id) return !Paper.isKnown(doc.body['paper']! as Json);
    }
    return false;
  }

  /// Whether another mouth was sent since the one shown; one that was taken
  /// back meanwhile is not left on the screen beside the news of it.
  static bool _isNewer(OpenedPaper paper, OpenedPaper? before) =>
      paper.mouth != null &&
      before?.mouth != null &&
      paper.paper.isAfter(before!.paper);

  /// The file's bytes; null while the clinic's server makes them.
  Future<Uint8List?> _file() async {
    try {
      return await _papers.file(id);
    } on RefusedError catch (error) {
      if (error.code == 'copy_pending') return null;
      rethrow;
    }
  }

  Future<void> _keep(PatientStore store, Json json, Uint8List? bytes) async {
    final papers = ref.read(papersProvider.notifier);
    final paper = OpenedPaper.ofJson(json);
    final part = papers.partOf(paper.paper);
    if (bytes != null) {
      await store.putFile(
        part,
        id,
        bytes: bytes,
        mediaType: paper.file!.mediaType,
      );
    }
    await store.putDoc(part, openedPaperKind, id, {
      'paper': json,
      'part': part.path,
    });
    if (ref.mounted) await papers.opened(id);
  }

  Future<void> _failed(AppError error, Object run) async {
    final refused = error is RefusedError ? error : null;
    if (refused?.status == 410 || refused?.status == 404) {
      state = PaperView(
        // Whom to ask about it.
        paper: state.paper,
        trouble: refused!.status == 410
            ? PaperTrouble.withdrawn
            : PaperTrouble.gone,
      );
      return await ref.read(papersProvider.notifier).gone(id);
    }
    final readable =
        state.paper != null &&
        (state.paper!.file == null || state.bytes != null);
    state = PaperView(
      paper: state.paper,
      bytes: state.bytes,
      newer: state.newer,
      savedAt: state.savedAt,
      error: error,
      trouble: readable
          ? null
          : error is OfflineError
          ? PaperTrouble.offline
          : PaperTrouble.failed,
    );
  }
}
