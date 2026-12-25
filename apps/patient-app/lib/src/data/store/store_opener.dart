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
  new({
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

  /// Starts of the app in a row in which the keystore did not answer, this
  /// one included, after which it is given up.
  static const startsBeforeClearing = 3;

  bool _counted = false;

  /// How often that was. Beside the store, because the store is what does not
  /// open; it says nothing about the patient.
  File get _failedStarts => File('${directory.path}/failed_starts');

  /// The database file; SQLite puts its journal files next to it.
  File get file => File('${directory.path}/shifa.db');

  /// Opens the store, or makes an empty one.
  ///
  /// A file without its key is noise (the app's data was restored on another
  /// phone), and so is a file that its key does not open: both are cleared.
  /// When the keystore does not answer, [StoreKeyUnreadable] is thrown and
  /// nothing is touched: it may only be busy, however often the patient taps
  /// «أعد المحاولة». At the third start in a row it will not open this file
  /// again, and an app that never opens is worse than one that asks the server
  /// again for what it kept.
  ///
  /// Without [repair] nothing is cleared, made or counted: whoever has no
  /// screen leaves that to the next opening, and fails.
  Future<PatientStore> open({bool repair = true}) async {
    Uint8List? key;
    try {
      key = await keys.read();
    } on StoreKeyUnreadable {
      if (!repair || _countFailedStart() < startsBeforeClearing) rethrow;
    }
    if (!repair && key == null) throw const StoreKeyUnreadable();
    if (repair && _failedStarts.existsSync()) _failedStarts.deleteSync();
    if (key == null) return await _fresh();
    final store = _store(key);
    try {
      await store.check();
      return store;
    } on Object catch (error) {
      await store.close();
      if (!repair || !_isUnreadable(error)) rethrow;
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
        _deleteFiles();
      }
    }
  }

  int _countFailedStart() {
    final file = _failedStarts;
    final before = file.existsSync()
        ? int.tryParse(file.readAsStringSync()) ?? 0
        : 0;
    if (_counted) return before;
    _counted = true;
    file.writeAsStringSync('${before + 1}', flush: true);
    return before + 1;
  }

  Future<PatientStore> _fresh() async {
    _deleteFiles();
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

  void _deleteFiles() {
    for (final suffix in const ['', '-wal', '-shm', '-journal']) {
      final part = File('${file.path}$suffix');
      if (part.existsSync()) part.deleteSync();
    }
  }
}

/// SQLite's «file is not a database» and «malformed»: a wrong key or a broken
/// file. Every other error (a full disk, no permission) may pass by itself.
bool _isUnreadable(Object error) {
  final cause = error is DriftRemoteException ? error.remoteCause : error;
  return cause is SqliteException && const {11, 26}.contains(cause.resultCode);
}
