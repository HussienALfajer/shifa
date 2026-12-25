import 'package:flutter/services.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:patient_app/src/data/devices/devices.dart';
import 'package:url_launcher/url_launcher.dart';

/// This installation, the phone it is on, and what opens outside the app.
abstract interface class Phone {
  /// «1.4.2».
  String get appVersion;

  /// The Android API level; null when it is not known.
  int? get sdk;

  /// «Samsung SM-A155F»: how the phone is told apart in «أجهزتي».
  String get model;

  /// «samsung»: whose guide to the battery settings fits; null when it is not
  /// known.
  String? get brand;

  /// Whether the phone lets the app work behind others.
  Future<BatteryUse> battery();

  /// Opens this app's notifications in Android's settings.
  Future<bool> openNoticeSettings();

  /// Opens this app's page in the phone's app store; false when there is none.
  Future<bool> openAppStore();

  /// Opens [url] in the browser, the dialer; false when nothing can.
  Future<bool> open(Uri url);

  /// Offers [event] to the phone's calendar, where the patient saves it or
  /// not; false when there is none.
  Future<bool> addToCalendar(CalendarEvent event);

  /// Opens this app's page in Android's settings, where a permission refused
  /// for good is given again.
  Future<bool> openSettings();

  /// Erases what the push service's library keeps on the phone of the pushes
  /// that came: it is not in the store, so signing out does not reach it.
  Future<void> forgetPushes();

  /// Hands [text] to an app the patient chooses; false when nothing takes it.
  Future<bool> share(String text);
}

/// A time to be written in the phone's calendar.
typedef CalendarEvent = ({
  String title,
  String place,
  DateTime start,
  DateTime end,
});

/// The real [Phone].
class ThisPhone implements Phone {
  const new _({
    required this.appVersion,
    required this.sdk,
    required this.model,
    required this.brand,
    required this._package,
  });

  static const _channel = MethodChannel('shifa/phone');

  /// Asks Android about this installation.
  static Future<ThisPhone> read() async {
    final (info, sdk, model, brand) = await (
      PackageInfo.fromPlatform(),
      _ask<int>('sdk'),
      _ask<String>('model'),
      _ask<String>('brand'),
    ).wait;
    return ThisPhone._(
      appVersion: info.version,
      sdk: sdk,
      model: model ?? 'Android',
      brand: brand,
      package: info.packageName,
    );
  }

  @override
  Future<bool> addToCalendar(CalendarEvent event) async =>
      await _ask<bool>('calendar', {
        'title': event.title,
        'place': event.place,
        'start': event.start.millisecondsSinceEpoch,
        'end': event.end.millisecondsSinceEpoch,
      }) ??
      false;

  @override
  Future<BatteryUse> battery() async => switch (await _ask<String>('battery')) {
    'free' => BatteryUse.free,
    'restricted' => BatteryUse.restricted,
    _ => BatteryUse.unknown,
  };

  @override
  Future<bool> openNoticeSettings() async =>
      await _ask<bool>('noticeSettings') ?? false;

  @override
  Future<bool> openSettings() async => await _ask<bool>('settings') ?? false;

  @override
  Future<void> forgetPushes() => _ask<bool>('forgetPushes');

  @override
  Future<bool> share(String text) async =>
      await _ask<bool>('share', {'text': text}) ?? false;

  static Future<T?> _ask<T>(String what, [Map<String, Object>? about]) async {
    try {
      return await _channel.invokeMethod<T>(what, about);
    } on PlatformException {
      return null;
    } on MissingPluginException {
      return null;
    }
  }

  @override
  final String appVersion;

  @override
  final int? sdk;

  @override
  final String model;

  @override
  final String? brand;

  final String _package;

  @override
  Future<bool> openAppStore() =>
      open(Uri(scheme: 'market', host: 'details', query: 'id=$_package'));

  @override
  Future<bool> open(Uri url) async {
    try {
      return await launchUrl(url, mode: LaunchMode.externalApplication);
    } on PlatformException {
      return false;
    }
  }
}
