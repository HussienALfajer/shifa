import 'package:flutter/services.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

/// This installation, the phone it is on, and what opens outside the app.
abstract interface class Phone {
  /// «1.4.2».
  String get appVersion;

  /// The Android API level; null when it is not known.
  int? get sdk;

  /// Opens this app's page in the phone's app store; false when there is none.
  Future<bool> openAppStore();

  /// Opens [url] in the browser, the dialer; false when nothing can.
  Future<bool> open(Uri url);
}

/// The real [Phone].
class ThisPhone implements Phone {
  const new _({
    required this.appVersion,
    required this.sdk,
    required this._package,
  });

  static const _channel = MethodChannel('shifa/phone');

  /// Asks Android about this installation.
  static Future<ThisPhone> read() async {
    final (info, sdk) = await (PackageInfo.fromPlatform(), _readSdk()).wait;
    return ThisPhone._(
      appVersion: info.version,
      sdk: sdk,
      package: info.packageName,
    );
  }

  static Future<int?> _readSdk() async {
    try {
      return await _channel.invokeMethod<int>('sdk');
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
