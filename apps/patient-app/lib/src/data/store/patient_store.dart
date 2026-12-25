import 'dart:async';
import 'dart:convert';

import 'package:drift/drift.dart';
import 'package:patient_app/src/core/now.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/data/store/store_database.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// An answer of the server, kept as it came.
typedef Json = Map<String, Object?>;

/// A kept answer and when it was received.
class StoredDoc {
  /// The answer [body] of [id], received at [savedAt].
  const new({required this.id, required this.body, required this.savedAt});

  /// Its id within its kind.
  final String id;

  /// The answer.
  final Json body;

  /// When it was received: «كما كانت يوم …».
  final DateTime savedAt;
}

/// An opened document's bytes.
class StoredFile {
  /// [bytes] of [mediaType], received at [savedAt].
  const new({
    required this.bytes,
    required this.mediaType,
    required this.savedAt,
  });

  /// The file itself.
  final Uint8List bytes;

  /// `application/pdf`, `image/jpeg`.
  final String mediaType;

  /// When it was received.
  final DateTime savedAt;
}

/// What the phone keeps so that it can be read without a connection:
/// answers, opened documents and the writes still to be sent. Everything is in
/// one encrypted file, and every row names its [StorePart].
class PatientStore {
  /// The store on [_db].
  new(this._db, {this._now = systemNow});

  final StoreDatabase _db;
  final Now _now;

  /// Names of the tables whose rows changed.
  final _changes = StreamController<Set<String>>.broadcast(sync: true);

  /// Opens the file; throws when it cannot be read.
  Future<void> check() async {
    await _db.customSelect('SELECT count(*) FROM meta').get();
  }

  /// Closes the file; what is in it stays.
  Future<void> close() async {
    await _changes.close();
    await _db.close();
  }

  /// The parts that hold something now.
  Future<List<StorePart>> parts() async {
    final rows = await _db
        .customSelect('SELECT part FROM doc UNION SELECT part FROM file')
        .get();
    return [
      for (final row in rows) ?StorePart.tryParse(row.read<String>('part')),
    ];
  }

  // Answers.

  /// Keeps [body] as [id] of [kind] in [part].
  Future<void> putDoc(StorePart part, String kind, String id, Json body) async {
    await _insertDoc(part, kind, id, body);
    _changed({kind});
  }

  /// Keeps [docs] as everything [part] has of [kind]: what the server no
  /// longer lists leaves the phone with it.
  Future<void> replaceDocs(
    StorePart part,
    String kind,
    Map<String, Json> docs,
  ) async {
    await _db.transaction(() async {
      await _db.customStatement('DELETE FROM doc WHERE part = ? AND kind = ?', [
        part.path,
        kind,
      ]);
      for (final MapEntry(:key, :value) in docs.entries) {
        await _insertDoc(part, kind, key, value);
      }
    });
    _changed({kind});
  }

  Future<void> _insertDoc(StorePart part, String kind, String id, Json body) =>
      _db.customStatement(
        'INSERT OR REPLACE INTO doc (part, kind, id, body, saved_at) '
        'VALUES (?, ?, ?, ?, ?)',
        [part.path, kind, id, jsonEncode(body), _millis(_now())],
      );

  /// Erases one answer: what a clinic took back.
  Future<void> removeDoc(StorePart part, String kind, String id) async {
    await _db.customStatement(
      'DELETE FROM doc WHERE part = ? AND kind = ? AND id = ?',
      [part.path, kind, id],
    );
    await _forgetJournal();
    _changed({kind});
  }

  /// The kept [id] of [kind] in [part], or null.
  Future<StoredDoc?> doc(StorePart part, String kind, String id) async {
    final row = await _db
        .customSelect(
          'SELECT id, body, saved_at FROM doc '
          'WHERE part = ? AND kind = ? AND id = ?',
          variables: [Variable(part.path), Variable(kind), Variable(id)],
        )
        .getSingleOrNull();
    return row == null ? null : _doc(row);
  }

  /// Everything kept of [kind], over every part, in the order of the ids.
  Future<List<StoredDoc>> docs(String kind) async {
    final rows = await _db
        .customSelect(
          'SELECT id, body, saved_at FROM doc WHERE kind = ? ORDER BY id, part',
          variables: [Variable(kind)],
        )
        .get();
    return rows.map(_doc).toList();
  }

  /// [docs] of [kind] now and again after each change.
  Stream<List<StoredDoc>> watchDocs(String kind) =>
      _watch(kind, () => docs(kind));

  // Files.

  /// Keeps an opened document.
  Future<void> putFile(
    StorePart part,
    String id, {
    required Uint8List bytes,
    required String mediaType,
  }) => _db.customStatement(
    'INSERT OR REPLACE INTO file (part, id, media_type, bytes, saved_at) '
    'VALUES (?, ?, ?, ?, ?)',
    [part.path, id, mediaType, bytes, _millis(_now())],
  );

  /// The kept file [id] of [part], or null.
  Future<StoredFile?> file(StorePart part, String id) async {
    final row = await _db
        .customSelect(
          'SELECT media_type, bytes, saved_at FROM file '
          'WHERE part = ? AND id = ?',
          variables: [Variable(part.path), Variable(id)],
        )
        .getSingleOrNull();
    if (row == null) return null;
    return StoredFile(
      bytes: row.read<Uint8List>('bytes'),
      mediaType: row.read<String>('media_type'),
      savedAt: _time(row.read<int>('saved_at')),
    );
  }

  /// Erases one file: a document that was withdrawn.
  Future<void> removeFile(StorePart part, String id) async {
    await _db.customStatement('DELETE FROM file WHERE part = ? AND id = ?', [
      part.path,
      id,
    ]);
    await _forgetJournal();
  }

  // Erasing.

  /// Erases [part] and everything under it: answers, files and the writes
  /// that were still to be sent.
  Future<void> erase(StorePart part) async {
    final kinds = <String>{};
    const mine = '(part = ? OR substr(part, 1, length(?)) = ?)';
    final path = part.path;
    final under = '$path/';
    await _db.transaction(() async {
      final rows = await _db
          .customSelect(
            'SELECT DISTINCT kind FROM doc WHERE $mine',
            variables: [Variable(path), Variable(under), Variable(under)],
          )
          .get();
      kinds.addAll(rows.map((row) => row.read<String>('kind')));
      for (final table in const ['doc', 'file', 'pending']) {
        await _db.customStatement('DELETE FROM $table WHERE $mine', [
          path,
          under,
          under,
        ]);
      }
    });
    await _forgetJournal();
    _changed({...kinds, _pending});
  }

  /// Empties the write-ahead journal, which still holds what was erased
  /// (encrypted, but under a key that is still there).
  Future<void> _forgetJournal() async {
    await _db.customSelect('PRAGMA wal_checkpoint(TRUNCATE)').get();
  }

  // Small facts about the app itself.

  /// The kept value of [name], or null.
  Future<String?> meta(String name) async {
    final row = await _db
        .customSelect(
          'SELECT value FROM meta WHERE name = ?',
          variables: [Variable(name)],
        )
        .getSingleOrNull();
    return row?.read<String>('value');
  }

  /// Keeps [value] as [name].
  Future<void> setMeta(String name, String value) => _db.customStatement(
    'INSERT OR REPLACE INTO meta (name, value) VALUES (?, ?)',
    [name, value],
  );

  // Writes still to be sent (used by PendingQueue only).

  static const _pending = 'pending';

  /// Adds [write]; the same command twice is one write.
  Future<void> addPending(PendingWrite write) async {
    await _db.customStatement(
      'INSERT OR IGNORE INTO pending '
      '(command_id, part, kind, body, created_at, send_after) '
      'VALUES (?, ?, ?, ?, ?, ?)',
      [
        write.commandId,
        write.part,
        write.kind,
        jsonEncode(write.body),
        _millis(write.createdAt),
        _millis(write.sendAfter),
      ],
    );
    _changed({_pending});
  }

  /// Every write still here, in the order it was made.
  Future<List<PendingWrite>> pending() async {
    final rows = await _db
        .customSelect('SELECT * FROM pending ORDER BY seq')
        .get();
    return [
      for (final row in rows)
        PendingWrite(
          commandId: row.read<String>('command_id'),
          part: row.read<String>('part'),
          kind: row.read<String>('kind'),
          body: jsonDecode(row.read<String>('body')) as Json,
          createdAt: _time(row.read<int>('created_at')),
          sendAfter: _time(row.read<int>('send_after')),
          mayHaveArrived: row.read<bool>('may_have_arrived'),
          refused: row.readNullable<String>('refused'),
        ),
    ];
  }

  /// [pending] now and again after each change.
  Stream<List<PendingWrite>> watchPending() => _watch(_pending, pending);

  /// Forgets the write [commandId]: sent, taken back or read by the patient.
  Future<void> removePending(String commandId) async {
    await _db.customStatement('DELETE FROM pending WHERE command_id = ?', [
      commandId,
    ]);
    _changed({_pending});
  }

  /// Marks whether the server may have the write [commandId].
  Future<void> setMayHaveArrived(
    String commandId, {
    required bool value,
  }) async {
    await _db.customStatement(
      'UPDATE pending SET may_have_arrived = ? WHERE command_id = ?',
      [if (value) 1 else 0, commandId],
    );
    _changed({_pending});
  }

  /// Marks the write [commandId] refused with the server's [code].
  Future<void> refusePending(String commandId, String code) async {
    await _db.customStatement(
      'UPDATE pending SET refused = ? WHERE command_id = ?',
      [code, commandId],
    );
    _changed({_pending});
  }

  void _changed(Set<String> names) {
    if (!_changes.isClosed) _changes.add(names);
  }

  /// [read] now and after each change of [name], one at a time and in order. It
  /// listens before the first read, so a change during that read is not lost.
  Stream<T> _watch<T>(String name, Future<T> Function() read) {
    late final StreamController<T> out;
    StreamSubscription<Set<String>>? changes;
    var chain = Future<void>.value();
    void refresh() {
      chain = chain.then((_) async {
        if (out.isClosed || _changes.isClosed) return;
        try {
          final value = await read();
          if (!out.isClosed) out.add(value);
        } on Object catch (error, trace) {
          if (!out.isClosed && !_changes.isClosed) out.addError(error, trace);
        }
      });
    }

    out = StreamController<T>(
      onListen: () {
        changes = _changes.stream
            .where((names) => names.contains(name))
            .listen((_) => refresh(), onDone: () => unawaited(out.close()));
        refresh();
      },
      onCancel: () => changes?.cancel(),
    );
    return out.stream;
  }
}

StoredDoc _doc(QueryRow row) => StoredDoc(
  id: row.read<String>('id'),
  body: jsonDecode(row.read<String>('body')) as Json,
  savedAt: _time(row.read<int>('saved_at')),
);

int _millis(DateTime time) => time.millisecondsSinceEpoch;

DateTime _time(int millis) =>
    DateTime.fromMillisecondsSinceEpoch(millis, isUtc: true);
