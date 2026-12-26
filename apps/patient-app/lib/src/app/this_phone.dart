import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/api_client.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/data/devices/devices.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The push service.
final pushServiceProvider = Provider<PushService>((_) => const NoPush());

/// The phone's notifications.
final noticeTrayProvider = Provider<NoticeTray>(
  (_) => throw UnimplementedError('given in main() and in tests'),
);

/// The devices' requests.
final devicesRepositoryProvider = Provider<DevicesRepository>(
  (ref) => DevicesRepository(ref.watch(shifaApiProvider).core),
);

/// How notifications stand on this phone.
@immutable
class PhoneNotices {
  /// See the fields.
  const new({
    this.known = false,
    this.allowed = false,
    this.asked = false,
    this.channel = ChannelLevel.high,
    this.battery = BatteryUse.unknown,
    this.reached = false,
    this.lastReceiptAt,
    this.liveTurn = true,
    this.leaveNow = true,
  });

  /// Whether the phone was asked yet; nothing is said of it before.
  final bool known;

  /// The permission.
  final bool allowed;

  /// Whether the patient was asked for it.
  final bool asked;

  /// How loud «مواعيد» is.
  final ChannelLevel channel;

  /// Whether the phone stops the app to save battery.
  final BatteryUse battery;

  /// Whether push has a way to this phone.
  final bool reached;

  /// When a notification arrived last.
  final DateTime? lastReceiptAt;

  /// The silent notification that follows a turn.
  final bool liveTurn;

  /// «انطلق الآن».
  final bool leaveNow;

  /// Turned off in the phone: nothing is shown.
  bool get off => known && (!allowed || channel == ChannelLevel.off);

  /// Whether nobody asked for the permission yet, and it is needed.
  bool get mayAsk => known && !allowed && !asked;

  /// Nothing will ring, whatever happens: the patient has to look.
  bool get silent => known && ((off && !mayAsk) || !reached);

  /// The same with these changed.
  PhoneNotices copy({
    bool? asked,
    bool? liveTurn,
    bool? leaveNow,
    TrayState? tray,
    BatteryUse? battery,
    bool? reached,
    DateTime? lastReceiptAt,
  }) => PhoneNotices(
    known: tray != null || known,
    allowed: tray?.allowed ?? allowed,
    channel: tray?.channel ?? channel,
    asked: asked ?? this.asked,
    battery: battery ?? this.battery,
    reached: reached ?? this.reached,
    lastReceiptAt: lastReceiptAt ?? this.lastReceiptAt,
    liveTurn: liveTurn ?? this.liveTurn,
    leaveNow: leaveNow ?? this.leaveNow,
  );
}

/// See [PhoneNotices]. Told to the server at each opening and after each
/// change (criterion 30), and taken back when the session ends.
final thisPhoneProvider = NotifierProvider<ThisPhoneNotices, PhoneNotices>(
  ThisPhoneNotices.new,
);

/// See [thisPhoneProvider].
class ThisPhoneNotices extends Notifier<PhoneNotices> {
  /// In the store's meta: `off` when the patient turned the live turn off.
  static const liveTurnName = 'notices_live_turn';

  static const _leaveNowName = 'notices_leave_now';
  static const _askedName = 'notices_asked';

  PatientStore? _store;
  Future<void>? _reporting;
  bool _again = false;
  bool _wasOpen = false;

  @override
  PhoneNotices build() {
    _store = ref.watch(appGateProvider.select((state) => state.store));
    final session = ref.watch(sessionProvider);
    final open = session == SessionState.open;
    if (session == SessionState.guest) {
      final left = _wasOpen;
      unawaited(Future.microtask(() => _leave(forget: left)));
    }
    if (session != SessionState.unknown) {
      ref.listen(onlineProvider, (_, online) {
        if (online) unawaited(_endLeft());
      });
      unawaited(Future.microtask(_endLeft));
    }
    _wasOpen = open;
    if (_store == null || !open) return const PhoneNotices();
    final moved = ref
        .watch(pushServiceProvider)
        .moved
        .listen((_) => byItself(report));
    ref
      ..onDispose(() => unawaited(moved.cancel()))
      ..listen(resumedProvider, (_, _) => unawaited(report()));
    unawaited(Future.microtask(report));
    return const PhoneNotices();
  }

  /// Nothing more of this account reaches the phone, nor stays on its lock
  /// screen.
  Future<void> _leave({required bool forget}) async {
    if (!ref.mounted) return;
    final push = ref.read(pushServiceProvider);
    await ref.read(noticeTrayProvider).clear();
    if (!forget) return;
    await ref.read(phoneProvider).forgetPushes();
    await push.forget();
  }

  /// Who left without a connection is told to the server now. The address of
  /// push could not be given back then either.
  Future<void> _endLeft() async {
    if (!ref.mounted) return;
    final push = ref.read(pushServiceProvider);
    try {
      final ended = await ref.read(sessionProvider.notifier).endLeft();
      if (!ended || !ref.mounted) return;
      if (ref.read(sessionProvider) == SessionState.guest) await push.forget();
    } on Object {
      // The keystore did not answer: at the next opening.
    }
  }

  /// Looks at the phone and tells the server. Calls that meet one under way
  /// look once more after it.
  Future<void> report() {
    if (_reporting case final running?) {
      _again = true;
      return running;
    }
    return _reporting = _report().whenComplete(() => _reporting = null);
  }

  Future<void> _report() async {
    do {
      _again = false;
      final store = _store;
      if (store == null || !ref.mounted) return;
      final tray = await ref.read(noticeTrayProvider).state();
      final address = await ref.read(pushServiceProvider).address();
      final battery = await ref.read(phoneProvider).battery();
      try {
        final [asked, liveTurn, leaveNow] = await Future.wait([
          store.meta(_askedName),
          store.meta(liveTurnName),
          store.meta(_leaveNowName),
        ]);
        if (!ref.mounted || !identical(store, _store)) return;
        state = state.copy(
          tray: tray,
          battery: battery,
          reached: address != null,
          asked: asked != null,
          liveTurn: liveTurn != 'off',
          leaveNow: leaveNow != 'off',
        );
        await _tell(address);
      } on Object {
        // Without a connection, or the session just ended: the next opening
        // tells it.
      }
    } while (_again);
  }

  Future<void> _tell(String? address) async {
    final phone = ref.read(phoneProvider);
    final now = state;
    final saved = await ref
        .read(devicesRepositoryProvider)
        .save(
          DeviceReport(
            pushToken: address,
            permission: now.allowed
                ? NoticePermission.granted
                : now.asked
                ? NoticePermission.denied
                : NoticePermission.notAsked,
            channel: now.channel,
            battery: now.battery,
            brand: phone.brand,
            model: phone.model,
            sdk: phone.sdk,
            appVersion: phone.appVersion,
            liveTurn: now.liveTurn,
            leaveNow: now.leaveNow,
          ),
        );
    if (ref.mounted) state = state.copy(lastReceiptAt: saved.lastReceiptAt);
  }

  /// Asks for the permission; true when notifications are shown from now on.
  /// Refused for good, only the phone's settings give it.
  Future<bool> ask() async {
    final given = await ref.read(noticeTrayProvider).ask();
    await _store?.setMeta(_askedName, 'yes');
    await report();
    return given;
  }

  /// Not now: it is not asked again after the next booking.
  Future<void> notNow() async {
    await _store?.setMeta(_askedName, 'yes');
    if (ref.mounted) state = state.copy(asked: true);
    unawaited(report());
  }

  /// Turns the live turn on the lock screen [on] or off.
  Future<void> followTurn({required bool on}) async {
    state = state.copy(liveTurn: on);
    await _store?.setMeta(liveTurnName, on ? 'on' : 'off');
    if (!on) {
      final tray = ref.read(noticeTrayProvider);
      for (final tag in await tray.shown()) {
        if (tag.event == 'turn') await tray.remove(tag);
      }
    }
    await report();
  }

  /// Turns «انطلق الآن» [on] or off.
  Future<void> tellWhenToLeave({required bool on}) async {
    state = state.copy(leaveNow: on);
    await _store?.setMeta(_leaveNowName, on ? 'on' : 'off');
    await report();
  }

  /// Asks for one notification now. Throws `push_off` when none can show.
  Future<void> tryOne() async {
    await report();
    try {
      await ref.read(devicesRepositoryProvider).test();
    } on RefusedError catch (error) {
      // The server no longer reaches this address: a new one is told.
      if (error.code == 'push_off') unawaited(report());
      rethrow;
    }
  }
}
