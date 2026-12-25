import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/routes.dart';

/// The addresses of the public site that Android opens in the app: a clinic's
/// link, or the code on its wall read by the phone's camera (criterion 14).
abstract interface class SiteLinks {
  /// The one that started the app; null when none did.
  Future<Uri?> startedBy();

  /// Hears the others from now on.
  void listen(void Function(Uri link) onLink);
}

/// Android's (`MainActivity.kt`).
class AndroidLinks implements SiteLinks {
  /// Asks Android.
  const new();

  static const _channel = MethodChannel('shifa/links');

  @override
  Future<Uri?> startedBy() async {
    try {
      return _read(await _channel.invokeMethod<String>('startedBy'));
    } on PlatformException {
      return null;
    } on MissingPluginException {
      return null;
    }
  }

  @override
  void listen(void Function(Uri link) onLink) =>
      _channel.setMethodCallHandler((call) async {
        if (_read(call.arguments) case final link?) onLink(link);
      });

  static Uri? _read(Object? link) => link is String ? Uri.tryParse(link) : null;
}

/// The links of the public site.
final siteLinksProvider = Provider<SiteLinks>((_) => const AndroidLinks());

final _clinic = RegExp(r'^[a-z0-9-]{1,63}$');
final _doctor = RegExp(r'^[a-z0-9-]{1,40}$');

/// The app's screen for [link] of the public site at [site]: `najjar.<site>`
/// is a clinic, and `/dr-2` under it a doctor. Any other page of the clinic
/// opens the clinic; null of what is not on that site: any app may send one.
String? wayOfLink(Uri link, Uri site) {
  final under = '.${site.host}';
  if (link.scheme != site.scheme || !link.host.endsWith(under)) return null;
  final address = link.host.substring(0, link.host.length - under.length);
  if (!_clinic.hasMatch(address)) return null;
  final parts = link.pathSegments.where((part) => part.isNotEmpty).toList();
  if (parts case [final slug]
      when slug != 'privacy' && _doctor.hasMatch(slug)) {
    final branch = link.queryParameters['branch'];
    return Routes.doctor(
      address,
      slug,
      branch: branch != null && _doctor.hasMatch(branch) ? branch : null,
    );
  }
  return Routes.clinic(address);
}
