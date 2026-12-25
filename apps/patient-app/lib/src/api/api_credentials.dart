/// Who asks: read by the one HTTP client at every request, written by the
/// session. Kept in memory only; the keystore is its source.
class ApiCredentials {
  /// The account's token; null while nobody is signed in.
  String? token;

  /// This installation's own secret; null until the keystore was read.
  String? device;

  /// The header of [token].
  String? get authorization => token == null ? null : 'Patient $token';

  /// Only the kind: neither value may reach a log.
  @override
  String toString() => 'ApiCredentials(signedIn: ${token != null})';
}
