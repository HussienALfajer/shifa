import 'dart:io';

import 'package:drift/drift.dart';
import 'package:drift/native.dart';

// «IF NOT EXISTS»: the phone may stop between a table and the version that is
// written after the last one, and the next start makes the rest.
const _schema = [
  '''
  CREATE TABLE IF NOT EXISTS doc (
    part TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL,
    body TEXT NOT NULL, saved_at INTEGER NOT NULL,
    PRIMARY KEY (part, kind, id)
  ) WITHOUT ROWID''',
  'CREATE INDEX IF NOT EXISTS doc_kind ON doc (kind)',
  '''
  CREATE TABLE IF NOT EXISTS file (
    part TEXT NOT NULL, id TEXT NOT NULL, media_type TEXT NOT NULL,
    bytes BLOB NOT NULL, saved_at INTEGER NOT NULL,
    PRIMARY KEY (part, id)
  )''',
  '''
  CREATE TABLE IF NOT EXISTS pending (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, command_id TEXT NOT NULL UNIQUE,
    part TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL,
    created_at INTEGER NOT NULL, send_after INTEGER NOT NULL,
    may_have_arrived INTEGER NOT NULL DEFAULT 0, refused TEXT
  )''',
  '''
  CREATE TABLE IF NOT EXISTS meta (
    name TEXT PRIMARY KEY, value TEXT NOT NULL
  ) WITHOUT ROWID''',
];

/// The encrypted database under the store: SQLCipher through drift, plain SQL
/// in four small tables. The patient's answers are kept as the JSON they came
/// in, because the store shows them again and never searches inside them.
class StoreDatabase extends GeneratedDatabase {
  /// The database on [executor].
  new(super.executor);

  /// Opens [file] locked with [key]; in a background isolate when
  /// [background], so reading never holds up a frame.
  factory open(File file, Uint8List key, {bool background = true}) {
    final setup = _setup(_pragmaKey(key));
    return StoreDatabase(
      background
          ? NativeDatabase.createInBackground(file, setup: setup)
          : NativeDatabase(file, setup: setup),
    );
  }

  @override
  Iterable<TableInfo<Table, dynamic>> get allTables => const [];

  @override
  List<DatabaseSchemaEntity> get allSchemaEntities => const [];

  @override
  int get schemaVersion => 1;

  @override
  MigrationStrategy get migration => MigrationStrategy(
    onCreate: (_) async {
      for (final statement in _schema) {
        await customStatement(statement);
      }
    },
  );
}

/// 32 random bytes are a key already: given raw, SQLCipher skips the slow
/// derivation it does for a password, which a cold start would pay for.
String _pragmaKey(Uint8List key) {
  final hex = key.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return 'PRAGMA key = "x\'$hex\'"';
}

// A top-level function returning the closure: it is sent to the background
// isolate and must hold nothing but the statement.
DatabaseSetup _setup(String pragmaKey) => (db) {
  // Plain SQLite ignores `PRAGMA key` and would write what it is given in the
  // clear, so any other build of the library is refused.
  if (db.select('PRAGMA cipher_version').isEmpty) {
    throw StateError('SQLCipher is not linked');
  }
  db
    ..execute(pragmaKey)
    // The first read: a wrong key fails here, not on a patient's screen.
    ..select('SELECT count(*) FROM sqlite_master')
    // A push may open it for a moment beside the app: one waits for the other.
    ..execute('PRAGMA busy_timeout = 5000')
    ..execute('PRAGMA journal_mode = WAL')
    // What is erased is overwritten, not left in free pages.
    ..execute('PRAGMA secure_delete = ON');
};
