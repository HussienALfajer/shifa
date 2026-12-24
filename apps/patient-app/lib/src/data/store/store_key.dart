import 'dart:convert';
import 'dart:math';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Where the store's key is kept: the phone's keystore in the app, memory in
/// tests. The key is never logged and never leaves the phone.
abstract interface class StoreKeys {
  /// The key, or null when this phone holds none. Throws
  /// [StoreKeyUnreadable] when the keystore did not answer: that says nothing
  /// about whether a key exists.
  Future<Uint8List?> read();

  /// Keeps [key].
  Future<void> write(Uint8List key);

  /// Forgets the key: what it locked can never be read again.
  Future<void> delete();
}

/// The keystore did not answer.
class StoreKeyUnreadable implements Exception {
  /// The keystore did not answer.
  const new();

  @override
  String toString() => 'StoreKeyUnreadable';
}

/// The bytes of a store key (AES-256).
const storeKeyBytes = 32;

/// A new random key.
Uint8List newStoreKey() {
  final random = Random.secure();
  return Uint8List.fromList(
    List.generate(storeKeyBytes, (_) => random.nextInt(256)),
  );
}

/// [StoreKeys] in the Android keystore (and the iOS keychain later).
class SecureStoreKeys implements StoreKeys {
  /// Keys in [storage].
  new([FlutterSecureStorage? storage]) : _storage = storage ?? _default;

  // The plugin's default erases everything it holds on any error. Then one bad
  // read would take the patient's papers: the opener decides that instead.
  static const _default = FlutterSecureStorage(
    aOptions: AndroidOptions(resetOnError: false),
  );
  static const _name = 'store_key';

  final FlutterSecureStorage _storage;

  @override
  Future<Uint8List?> read() async {
    try {
      final value = await _storage.read(key: _name);
      if (value == null) return null;
      final key = base64Decode(value);
      // A key cut short cannot have locked anything.
      return key.length == storeKeyBytes ? key : null;
    } on PlatformException {
      throw const StoreKeyUnreadable();
    } on FormatException {
      return null;
    }
  }

  @override
  Future<void> write(Uint8List key) =>
      _storage.write(key: _name, value: base64Encode(key));

  @override
  Future<void> delete() => _storage.delete(key: _name);
}
