import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/api_signals.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/phone_screen.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/data/config/app_config.dart';
import 'package:patient_app/src/data/config/app_version.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The gate, the store behind it and the queue of writes.
final appGateProvider = NotifierProvider<AppGate, AppState>(AppGate.new);

/// The open store; read only behind an open gate.
final storeProvider = Provider<PatientStore>(
  (ref) => ref.watch(appGateProvider.select((state) => state.store))!,
);

/// Whether Android woke the app without a screen, for a push or a press on a
/// notification: it then repairs and erases nothing on its own.
final behindProvider = Provider<bool>((_) => false);

/// In the store's meta while it belongs to an account.
const accountOpenName = 'account_open';

const _configName = 'app_config';
const _tooOldName = 'too_old';

/// Opens the store at a cold start and decides what the patient meets: the
/// app, or the screen that stands in front of it. The network is never waited
/// for: what the server said last time decides until it answers again.
class AppGate extends Notifier<AppState> {
  bool _tooOld = false;
  Future<void>? _ending;

  /// Those of [state], for the end of the app: the state cannot be read there.
  PatientStore? _store;
  PendingQueue? _queue;

  @override
  AppState build() {
    final signals = ref.watch(apiSignalsProvider).stream.listen(_onSignal);
    ref.onDispose(() {
      unawaited(signals.cancel());
      unawaited(_shut(_queue, _store));
    });
    unawaited(Future(_open));
    return const AppState(gate: GateOpening());
  }

  bool get _signedIn => switch (ref.read(sessionProvider)) {
    SessionState.open || SessionState.leaving => true,
    SessionState.unknown || SessionState.guest => false,
  };

  /// An account was opened on this phone with [token].
  Future<void> openSession(String token, {bool leaving = false}) async {
    // First, so that a session that ends half-way is known at the next start.
    await state.store?.setMeta(accountOpenName, 'yes');
    await ref.read(sessionProvider.notifier).open(token, leaving: leaving);
  }

  static Future<void> _shut(PendingQueue? queue, PatientStore? store) async {
    await queue?.close();
    await store?.close();
  }

  /// Tries again: the store that did not open, or the server that is worked on.
  Future<void> retry() async {
    if (state.store == null) return await _open();
    await refreshConfig();
    _decide();
  }

  Future<void> _open() async {
    PatientStore store;
    try {
      final opener = ref.read(storeOpenerProvider);
      final behind = ref.read(behindProvider);
      store = await opener.open(repair: !behind);
      await ref.read(sessionProvider.notifier).load();
      if (!_signedIn && await store.meta(accountOpenName) != null) {
        if (behind) throw StateError('left to the opening');
        // The app was stopped while a session ended: its token is gone and
        // what it kept is not. It goes now.
        await opener.destroy(store);
        store = await opener.open();
      }
    } on Object {
      if (ref.mounted) state = const AppState(gate: GateFailed());
      return;
    }
    if (!ref.mounted) return await store.close();
    await _use(store, await _keptConfig(store));
    if (!ref.read(behindProvider)) unawaited(refreshConfig());
  }

  Future<AppConfig?> _keptConfig(PatientStore store) async {
    final version = ref.read(phoneProvider).appVersion;
    _tooOld = await store.meta(_tooOldName) == version;
    final kept = await store.meta(_configName);
    if (kept == null) return null;
    return AppConfig.fromJson(jsonDecode(kept) as Json);
  }

  Future<void> _use(PatientStore store, AppConfig? config, {Gate? gate}) async {
    if (!ref.mounted) return await store.close();
    final queue = PendingQueue(
      store,
      handlers: ref.read(pendingHandlersProvider),
      now: ref.read(nowProvider),
    );
    _store = store;
    _queue = queue;
    state = AppState(
      gate: gate ?? _gateFor(config),
      store: store,
      queue: queue,
      config: config,
    );
    _send();
  }

  /// Asks what the server says about the app now, and keeps it.
  Future<void> refreshConfig() async {
    final AppConfig? config;
    try {
      config = await ref.read(appConfigServiceProvider).fetch();
    } on AppError {
      return;
    }
    if (config == null || !ref.mounted) return;
    final store = state.store;
    if (store == null) return;
    // Named and new enough: an earlier refusal no longer holds.
    if (config.oldest != null) _tooOld = false;
    state = AppState(
      gate: state.gate,
      store: store,
      queue: state.queue,
      config: config,
    );
    _decide();
    await _keep(store, config);
  }

  Future<void> _keep(PatientStore store, AppConfig config) async {
    // The session may end while the server answers: that store is closed.
    if (_ending != null) return;
    await store.setMeta(_configName, jsonEncode(config.toJson()));
    await store.setMeta(
      _tooOldName,
      _tooOld ? ref.read(phoneProvider).appVersion : '',
    );
  }

  void _decide() {
    if (state.store == null || state.gate is GateSignedOut) return;
    state = AppState(
      gate: _gateFor(state.config),
      store: state.store,
      queue: state.queue,
      config: state.config,
    );
    _send();
  }

  Gate _gateFor(AppConfig? config) {
    final phone = ref.read(phoneProvider);
    final version = AppVersion.tryParse(phone.appVersion);
    final oldest = config?.oldest;
    if (_tooOld || (version != null && oldest != null && version < oldest)) {
      final minSdk = config?.minSdk;
      final sdk = phone.sdk;
      return GateUpdate(
        phoneTooOld: minSdk != null && sdk != null && sdk < minSdk,
      );
    }
    final until = config?.maintenanceUntil;
    if (until != null && ref.read(nowProvider)().isBefore(until)) {
      return GateMaintenance(until);
    }
    return const GateOpen();
  }

  /// The connection or the app is back: what waits is sent, and the server is
  /// asked about the app again.
  void cameBack() {
    if (state.store == null) return;
    _decide();
    unawaited(refreshConfig());
  }

  void _send() {
    if (state.gate is GateOpen) unawaited(state.queue?.flush());
  }

  void _onSignal(ApiSignal signal) {
    switch (signal) {
      case AppTooOld():
        unawaited(_nowTooOld());
      case SessionOver(:final reason):
        unawaited(endSession(reason));
      case AccountLeaving():
        ref.read(sessionProvider.notifier).foundLeaving();
      case ServerReached() || ServerUnreached():
        break;
    }
  }

  Future<void> _nowTooOld() async {
    if (_tooOld || state.store == null) return;
    _tooOld = true;
    _decide();
    if (_ending != null) return;
    await state.store?.setMeta(_tooOldName, ref.read(phoneProvider).appVersion);
  }

  /// Erases everything the phone keeps for the account and says why. Several
  /// answers may say it at once; it happens once.
  Future<void> endSession(SessionEnd reason) =>
      _ending ??= _end(reason).whenComplete(() => _ending = null);

  /// The patient leaves by themselves: the same erasing, with nothing to
  /// explain afterwards.
  Future<void> signOut() =>
      _ending ??= _end(null).whenComplete(() => _ending = null);

  Future<void> _end(SessionEnd? reason) async {
    final AppState(:store, :queue, :config) = state;
    if (store == null || state.gate is GateSignedOut) return;
    final opener = ref.read(storeOpenerProvider);
    state = AppState(gate: const GateOpening(), config: config);
    _store = null;
    _queue = null;
    try {
      // Not waited for: a write on its way may take most of a minute, and the
      // papers must not outlive the session that long.
      if (queue != null) unawaited(queue.close());
      ref.read(paperToolsProvider).forgetShared().ignore();
      try {
        await ref.read(sessionProvider.notifier).forget();
      } finally {
        // Also when the keystore did not let the token go.
        await opener.destroy(store);
      }
      final fresh = await opener.open();
      await _use(
        fresh,
        config,
        gate: reason == null ? null : GateSignedOut(reason),
      );
    } on Object {
      if (ref.mounted) state = const AppState(gate: GateFailed());
    }
  }

  /// The patient has read that they were signed out.
  void leaveSignedOut() {
    if (state.gate is! GateSignedOut) return;
    state = AppState(
      gate: _gateFor(state.config),
      store: state.store,
      queue: state.queue,
      config: state.config,
    );
  }
}
