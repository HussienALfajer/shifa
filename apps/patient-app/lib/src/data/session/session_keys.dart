import 'dart:convert';
import 'dart:math';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:patient_app/src/data/store/store_key.dart';

/// Where the session is kept: the phone's keystore in the app, memory in
/// tests. Neither value is ever logged, stored elsewhere or shown.
abstract interface class SessionKeys {
  /// The account's token, or null when nobody is signed in. Throws
  /// [StoreKeyUnreadable] when the keystore did not answer.
  Future<String?> token();

  /// Keeps the token of the account that was just opened.
  Future<void> writeToken(String token);

  /// Forgets the token.
  Future<void> deleteToken();

  /// The tokens of sessions the patient left while the server did not answer.
  Future<Set<String>> ending();

  /// Keeps [tokens] as the ones still to be ended.
  Future<void> writeEnding(Set<String> tokens);

  /// This installation's own secret, made at the first call: what proves a
  /// number or holds a time for this phone and no other. It names nobody and
  /// outlives an account.
  Future<String> device();
}

/// 32 random bytes as base64url without padding.
String newDeviceSecret() {
  final random = Random.secure();
  final bytes = List.generate(32, (_) => random.nextInt(256));
  return base64UrlEncode(bytes).replaceAll('=', '');
}

final _deviceSecret = RegExp(r'^[A-Za-z0-9_-]{43}$');

/// [SessionKeys] in the Android keystore (and the iOS keychain later).
class SecureSessionKeys implements SessionKeys {
  /// Keys in [storage].
  new([FlutterSecureStorage? storage]) : _storage = storage ?? _default;

  // As in `SecureStoreKeys`: one bad read must not erase what is kept.
  static const _default = FlutterSecureStorage(
    aOptions: AndroidOptions(resetOnError: false),
  );
  static const _tokenName = 'session_token';
  static const _deviceName = 'device_secret';
  static const _endingName = 'sessions_ending';

  final FlutterSecureStorage _storage;

  @override
  Future<String?> token() => _read(_tokenName);

  @override
  Future<void> writeToken(String token) =>
      _storage.write(key: _tokenName, value: token);

  @override
  Future<void> deleteToken() => _storage.delete(key: _tokenName);

  @override
  Future<Set<String>> ending() async => {
    ...?(await _read(_endingName))?.split(' ').where((t) => t.isNotEmpty),
  };

  @override
  Future<void> writeEnding(Set<String> tokens) => tokens.isEmpty
      ? _storage.delete(key: _endingName)
      : _storage.write(key: _endingName, value: tokens.join(' '));

  @override
  Future<String> device() async {
    final kept = await _read(_deviceName);
    if (kept != null && _deviceSecret.hasMatch(kept)) return kept;
    final made = newDeviceSecret();
    await _storage.write(key: _deviceName, value: made);
    return made;
  }

  Future<String?> _read(String name) async {
    try {
      return await _storage.read(key: name);
    } on PlatformException {
      throw const StoreKeyUnreadable();
    }
  }
}
