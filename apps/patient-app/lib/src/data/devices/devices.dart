import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// Whether this phone lets the app show notifications.
enum NoticePermission {
  /// It does.
  granted,

  /// It does not.
  denied,

  /// The patient was not asked yet.
  notAsked,
}

/// How loud the channel «مواعيد» is in the phone's settings.
enum ChannelLevel {
  /// Rings and shows at the top.
  high,

  /// Rings.
  normal,

  /// Silent.
  low,

  /// Turned off.
  off,
}

/// Whether the phone lets the app work behind others.
enum BatteryUse {
  /// Without limits.
  free,

  /// It stops the app.
  restricted,

  /// The phone does not say.
  unknown,
}

/// What this phone tells the server of its notifications.
@immutable
class DeviceReport {
  /// See the fields.
  const new({
    required this.pushToken,
    required this.permission,
    required this.channel,
    required this.battery,
    required this.brand,
    required this.model,
    required this.sdk,
    required this.appVersion,
    required this.liveTurn,
    required this.leaveNow,
  });

  /// Where push reaches it, a secret; null when it does not.
  final String? pushToken;

  /// Whether they may be shown.
  final NoticePermission permission;

  /// How loud.
  final ChannelLevel channel;

  /// Whether the app is stopped to save battery.
  final BatteryUse battery;

  /// «samsung».
  final String? brand;

  /// «Samsung SM-A155F».
  final String? model;

  /// The Android API level.
  final int? sdk;

  /// This app's version.
  final String appVersion;

  /// The silent notification that follows a turn.
  final bool liveTurn;

  /// «انطلق الآن».
  final bool leaveNow;
}

/// What the server knows of this phone.
typedef ThisDevice = ({bool reachable, DateTime? lastReceiptAt});

/// A phone, or a browser, the account is open on.
@immutable
class MyDevice {
  /// The device [id].
  const new({
    required this.id,
    required this.model,
    required this.lastUsedAt,
    required this.current,
  });

  /// Its id: that of its session.
  final String id;

  /// As the phone names itself; null when it did not.
  final String? model;

  /// When it asked last.
  final DateTime lastUsedAt;

  /// Whether it is this phone.
  final bool current;
}

/// The devices' requests.
class DevicesRepository {
  /// Asks [_api].
  const new(this._api);

  final api.CoreClient _api;

  /// Says what this phone allows.
  Future<ThisDevice> save(DeviceReport report) async {
    final saved = await answerOf(
      _api.patientDeviceSave(
        body: api.SaveDevice(
          pushToken: report.pushToken,
          permission: switch (report.permission) {
            NoticePermission.granted => api.DevicePermission.granted,
            NoticePermission.denied => api.DevicePermission.denied,
            NoticePermission.notAsked => api.DevicePermission.notAsked,
          },
          channel: switch (report.channel) {
            ChannelLevel.high => api.DeviceChannel.high,
            ChannelLevel.normal => api.DeviceChannel.valueDefault,
            ChannelLevel.low => api.DeviceChannel.low,
            ChannelLevel.off => api.DeviceChannel.none,
          },
          battery: switch (report.battery) {
            BatteryUse.free => api.DeviceBattery.free,
            BatteryUse.restricted => api.DeviceBattery.restricted,
            BatteryUse.unknown => api.DeviceBattery.unknown,
          },
          brand: report.brand,
          model: report.model,
          sdk: report.sdk,
          appVersion: report.appVersion,
          liveTurn: report.liveTurn,
          leaveNow: report.leaveNow,
        ),
      ),
    );
    return (reachable: saved.reachable, lastReceiptAt: saved.lastReceiptAt);
  }

  /// Sends one test notification to this phone. Throws `push_off` when it
  /// could not be shown.
  Future<void> test() => answerOf(_api.patientDeviceTest());

  /// Says that the notifications [ids] reached this phone.
  Future<void> received(List<String> ids) => answerOf(
    _api.patientPushReceipts(body: api.PushReceipts(messageIds: ids)),
  );

  /// Every device, as the server sent it.
  Future<Json> list() async => plainJson(await answerOf(_api.patientDevices()));

  /// Ends the device [id] and answers those left.
  Future<Json> end(String id) async =>
      plainJson(await answerOf(_api.patientDeviceEnd(id: id)));

  /// The app's own model of [list].
  static List<MyDevice> read(Json json) => [
    for (final device in api.MyDeviceList.fromJson(json).items)
      MyDevice(
        id: device.id,
        model: device.model,
        lastUsedAt: device.lastUsedAt,
        current: device.current,
      ),
  ];
}
