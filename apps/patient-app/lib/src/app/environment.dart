import 'package:flutter/foundation.dart';

/// Where this build talks to. Set by `--dart-define`; production hosts are
/// never in the repository (ADR-0026).
@immutable
class AppEnvironment {
  /// An environment of the given addresses.
  const new({required this.apiUrl, required this.siteUrl});

  /// The addresses this build was given. A release without them is refused at
  /// its first start, so it can never be handed out by mistake.
  factory fromDefines() {
    const api = String.fromEnvironment('SHIFA_API_URL');
    const site = String.fromEnvironment('SHIFA_SITE_URL');
    if (kReleaseMode && (api.isEmpty || site.isEmpty)) {
      throw StateError('SHIFA_API_URL and SHIFA_SITE_URL are not set');
    }
    return AppEnvironment(
      // The computer that runs the emulator, seen from inside it.
      apiUrl: Uri.parse(api.isEmpty ? 'http://10.0.2.2:3000' : api),
      siteUrl: Uri.parse(site.isEmpty ? 'http://10.0.2.2:5175' : site),
    );
  }

  /// The API.
  final Uri apiUrl;

  /// The public site: booking pages and the app's own page.
  final Uri siteUrl;
}
