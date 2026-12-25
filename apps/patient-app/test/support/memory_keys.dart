import 'dart:typed_data';

import 'package:patient_app/src/data/session/session_keys.dart';
import 'package:patient_app/src/data/store/store_key.dart';

/// [StoreKeys] in memory; [unreadable] plays a keystore that does not answer.
class MemoryKeys implements StoreKeys {
  /// The kept key.
  Uint8List? key;

  /// Whether reading fails.
  bool unreadable = false;

  @override
  Future<Uint8List?> read() async {
    if (unreadable) throw const StoreKeyUnreadable();
    return key;
  }

  @override
  Future<void> write(Uint8List value) async {
    key = Uint8List.fromList(value);
    unreadable = false;
  }

  @override
  Future<void> delete() async => key = null;
}

/// [SessionKeys] in memory.
class MemorySessionKeys implements SessionKeys {
  /// The kept token.
  String? kept;

  /// This phone's secret.
  final String secret = 'D' * 43;

  @override
  Future<String?> token() async => kept;

  @override
  Future<void> writeToken(String token) async => kept = token;

  @override
  Future<void> deleteToken() async => kept = null;

  /// The sessions still to be ended at the server.
  Set<String> left = {};

  @override
  Future<Set<String>> ending() async => left;

  @override
  Future<void> writeEnding(Set<String> tokens) async => left = tokens;

  @override
  Future<String> device() async => secret;
}
