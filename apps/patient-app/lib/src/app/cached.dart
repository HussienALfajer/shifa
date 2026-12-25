import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// Something the server keeps, as a screen shows it.
@immutable
class Loaded<T extends Object> {
  /// What is known now.
  const new({this.value, this.savedAt, this.error, this.loading = false});

  /// The last answer; null before the first one.
  final T? value;

  /// When the server said [value], in UTC.
  final DateTime? savedAt;

  /// Why it could not be asked again just now.
  final AppError? error;

  /// Whether an answer is awaited.
  final bool loading;

  /// Whether [value] is what the phone kept and the server did not confirm.
  bool get stale => value != null && error != null;

  /// Nothing to show and nothing awaited.
  bool get failed => value == null && error != null && !loading;
}

/// Counts the returns of the app from behind another one.
final resumedProvider = NotifierProvider<Resumed, int>(Resumed.new);

/// See [resumedProvider].
class Resumed extends Notifier<int> {
  @override
  int build() => 0;

  /// The app is back.
  void returned() => state += 1;
}

/// What the server keeps, with a copy in the encrypted store (criterion 31):
/// the copy shows at once, the answer replaces it, and without a connection
/// the copy stays with its time. Asked again when the connection or the app
/// comes back.
abstract class CachedNotifier<T extends Object> extends Notifier<Loaded<T>> {
  /// Whose it is in the store.
  StorePart get part => const AccountPart();

  /// Its kind in the store.
  String get kind;

  /// Its id among those of [kind].
  String get docId => onlyDoc;

  /// The [docId] of a kind that has one.
  static const onlyDoc = 'all';

  /// Whether it belongs to an account: nothing is asked without one.
  bool get personal => true;

  /// Whether the server answers it while the account is being deleted.
  bool get whileLeaving => false;

  /// Asks the server; the answer as plain JSON.
  Future<Json> ask();

  /// The app's own model of what [ask] or the store gave.
  T read(Json json);

  /// The copy on the phone, as [ask] would answer it.
  Future<StoredDoc?> kept(PatientStore store) => store.doc(part, kind, docId);

  /// Keeps an answer for [kept].
  Future<void> keep(PatientStore store, Json json) =>
      store.putDoc(part, kind, docId, json);

  /// After an answer was kept.
  Future<void> answered(T value, PatientStore store) async {}

  /// Changes with every new store or session: an answer to an earlier one is
  /// dropped.
  Object _run = Object();
  Future<void>? _asking;
  Future<void>? _next;
  PatientStore? _store;

  /// Counts the answers of [take]: a question asked before one of them knows
  /// less than it, and its answer is dropped.
  int _taken = 0;

  @override
  Loaded<T> build() {
    final store = ref.watch(appGateProvider.select((s) => s.store));
    final signedIn = _answers(ref.watch(sessionProvider));
    _run = Object();
    _asking = null;
    _next = null;
    // None without an account: an answer that comes after the patient left
    // must not enter the store that was opened for the next one.
    _store = personal && !signedIn ? null : store;
    if (_store == null) return Loaded<T>();
    ref
      ..listen(onlineProvider, (was, online) {
        if (online && was == false) unawaited(refresh());
      })
      ..listen(resumedProvider, (_, _) => unawaited(refresh()));
    unawaited(Future.microtask(() => _start(store!, _run)));
    return Loaded<T>(loading: true);
  }

  Future<void> _start(PatientStore store, Object run) async {
    if (!_current(run)) return;
    final asked = refresh();
    final kept = await _kept(store);
    // Shown only while the answer is still on its way, or did not come.
    if (_current(run) && kept != null && state.value == null) {
      state = Loaded(
        value: kept.$1,
        savedAt: kept.$2,
        error: state.error,
        loading: state.loading,
      );
    }
    await asked;
  }

  Future<(T, DateTime)?> _kept(PatientStore store) async {
    try {
      final doc = await kept(store);
      return doc == null ? null : (read(doc.body), doc.savedAt);
    } on Object {
      // Kept by a version that wrote it otherwise, or the store just closed:
      // the server is asked anyway.
      return null;
    }
  }

  bool _current(Object run) => ref.mounted && identical(run, _run);

  /// Asks the server again; calls that meet one on its way join it.
  Future<void> refresh() {
    if (_store == null || (personal && !_signedIn)) return Future.value();
    return _asking ??= _refresh(
      _store!,
      _run,
    ).whenComplete(() => _asking = null);
  }

  /// Asks because something changed: an answer already on its way may be from
  /// before it, so the server is asked once more after that one.
  Future<void> again() => switch (_asking) {
    null => refresh(),
    final asking => _next ??= asking.then((_) {
      _next = null;
      return ref.mounted ? refresh() : null;
    }),
  };

  bool get _signedIn => _answers(ref.read(sessionProvider));

  bool _answers(SessionState session) =>
      session == SessionState.open ||
      (whileLeaving && session == SessionState.leaving);

  Future<void> _refresh(PatientStore store, Object run) async {
    if (!state.loading) {
      state = Loaded(value: state.value, savedAt: state.savedAt, loading: true);
    }
    final taken = _taken;
    try {
      final json = await ask();
      if (_current(run) && taken == _taken) await take(json);
    } on Object catch (error) {
      if (!_current(run) || taken != _taken) return;
      state = Loaded(
        value: state.value,
        savedAt: state.savedAt,
        error: AppError.from(error),
      );
    }
  }

  /// Sends a change whose answer is what [ask] would give, and shows it; an
  /// answer that comes after the session ended is dropped.
  Future<void> change(Future<Json> Function() send) async {
    final run = _run;
    final json = await send();
    if (_current(run)) await take(json);
  }

  /// Shows and keeps [json]: the answer of [ask], or of a change that answers
  /// the same.
  Future<void> take(Json json) async {
    final store = _store;
    final run = _run;
    if (store == null) return;
    final value = read(json);
    _taken += 1;
    state = Loaded(value: value, savedAt: ref.read(nowProvider)());
    try {
      await keep(store, json);
      if (_current(run)) await answered(value, store);
    } on Object {
      // The session ended meanwhile: the store is closed, and so is this.
      if (_current(run)) rethrow;
    }
  }
}
