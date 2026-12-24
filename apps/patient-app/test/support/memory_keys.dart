import 'dart:typed_data';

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
