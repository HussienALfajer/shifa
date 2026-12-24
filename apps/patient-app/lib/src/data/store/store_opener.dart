import 'dart:io';
import 'dart:typed_data';

import 'package:drift/isolate.dart';
import 'package:drift/native.dart';
import 'package:patient_app/src/core/now.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_database.dart';
import 'package:patient_app/src/data/store/store_key.dart';

/// Opens the one store of this phone, and destroys it.
class StoreOpener {
  /// The store in [directory], locked by the key in [keys].
  const new({
    required this.directory,
    required this.keys,
    this.now = systemNow,
    this.background = true,
  });

  /// Where the file is: the app's own support folder.
  final Directory directory;

  /// Where the key is.
  final StoreKeys keys;

  /// The time written beside what is kept.
  final Now now;

  /// Whether SQL runs in an isolate of its own (off in tests).
  final bool background;

  /// The database file; SQLite puts its journal files next to it.
  File get file => File('${directory.path}/shifa.db');

  /// Opens the store, or makes an empty one.
  ///
  /// A file without its key is noise (the app's data was restored on another
  /// phone), and so is a file that its key does not open: both are cleared.
  /// When the keystore does not answer, [StoreKeyUnreadable] is thrown and
  /// nothing is touched, unless [clearUnreadable]: the caller has tried again
  /// and there is no other way back.
  Future<PatientStore> open({bool clearUnreadable = false}) async {
    Uint8List? key;
    try {
      key = await keys.read();
    } on StoreKeyUnreadable {
      if (!clearUnreadable) rethrow;
    }
    if (key == null) return await _fresh();
    final store = _store(key);
    try {
      await store.check();
      return store;
    } on Object catch (error) {
      await store.close();
      if (!_isUnreadable(error)) rethrow;
      return await _fresh();
    }
  }

  /// Erases everything: the key first, so that a file left behind by a crash
  /// is already unreadable.
  Future<void> destroy(PatientStore? store) async {
    try {
      await keys.delete();
    } finally {
      try {
        await store?.close();
      } finally {
        await _deleteFiles();
      }
    }
  }

  Future<PatientStore> _fresh() async {
    await _deleteFiles();
    final key = newStoreKey();
    // Kept before anything is written: a file never exists without its key.
    await keys.write(key);
    final store = _store(key);
    await store.check();
    return store;
  }

  PatientStore _store(Uint8List key) => PatientStore(
    StoreDatabase.open(file, key, background: background),
    now: now,
  );

  Future<void> _deleteFiles() async {
    for (final suffix in const ['', '-wal', '-shm', '-journal']) {
      final part = File('${file.path}$suffix');
      if (part.existsSync()) await part.delete();
    }
  }
}

/// SQLite's «file is not a database» and «malformed»: a wrong key or a broken
/// file. Every other error (a full disk, no permission) may pass by itself.
bool _isUnreadable(Object error) {
  final cause = error is DriftRemoteException ? error.remoteCause : error;
  return cause is SqliteException && const {11, 26}.contains(cause.resultCode);
}
