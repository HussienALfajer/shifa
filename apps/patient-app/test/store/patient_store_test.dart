// The encrypted store (spec A-11b, criterion 31): read back after a cold start,
// unreadable without its key, each part erased alone.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/data/store/store_database.dart';
import 'package:patient_app/src/data/store/store_key.dart';
import 'package:patient_app/src/data/store/store_opener.dart';
import 'package:patient_app/src/data/store/store_part.dart';
import 'package:sqlite3/sqlite3.dart';

import '../support/store.dart';

/// A word that would show in a file written in the clear.
const mark = 'MARK-IN-CLEAR';

bool contains(List<int> haystack, String needle) =>
    latin1.decode(haystack).contains(needle);

void main() {
  group('after a cold start', () {
    test('answers, files, facts and waiting writes are read back', () async {
      final phone = PhoneStore();
      final before = await phone.open();
      await before.putDoc(linkA1, 'appointment', 'a1', {'state': 'confirmed'});
      await before.putFile(
        linkA1,
        'paper',
        bytes: Uint8List.fromList([1, 2, 3]),
        mediaType: 'application/pdf',
      );
      await before.setMeta('look', 'dark');
      await before.addPending(
        PendingWrite(
          commandId: 'c1',
          part: linkA1.path,
          kind: 'appointment.cancel',
          body: const {'id': 'a1'},
          createdAt: phone.clock.now(),
          sendAfter: phone.clock.now(),
        ),
      );
      final savedAt = phone.clock.now();
      await phone.close(before);
      phone.clock.advanceBy(const Duration(days: 1));

      final after = await phone.open();
      final doc = await after.doc(linkA1, 'appointment', 'a1');
      expect(doc!.body, {'state': 'confirmed'});
      expect(doc.savedAt, savedAt);
      final file = await after.file(linkA1, 'paper');
      expect(file!.bytes, [1, 2, 3]);
      expect(file.mediaType, 'application/pdf');
      expect(await after.meta('look'), 'dark');
      expect((await after.pending()).single.commandId, 'c1');
    });

    test('the background isolate opens the same encrypted file', () async {
      final phone = PhoneStore();
      final opener = StoreOpener(
        directory: phone.opener.directory,
        keys: phone.keys,
        now: phone.clock.now,
      );
      final before = await opener.open();
      await before.putDoc(account, 'home', 'home', {'text': mark});
      await before.close();
      expect(contains(phone.bytes(), mark), isFalse);

      final after = await opener.open();
      expect((await after.docs('home')).single.body, {'text': mark});
      await after.close();

      phone.keys.key = newStoreKey();
      final cleared = await opener.open();
      expect(await cleared.docs('home'), isEmpty);
      await cleared.close();
    });
  });

  group('the key', () {
    test('without it nothing on disk can be read', () async {
      final phone = PhoneStore();
      final store = await phone.open();
      await store.putDoc(account, 'home', 'home', {'text': mark});
      expect(contains(phone.bytes(), mark), isFalse, reason: 'journal');
      await phone.close(store);
      expect(contains(phone.bytes(), mark), isFalse, reason: 'file');
      expect(contains(phone.bytes(), 'SQLite format 3'), isFalse);

      final other = StoreDatabase.open(
        phone.opener.file,
        newStoreKey(),
        background: false,
      );
      await expectLater(
        other.customSelect('SELECT * FROM doc').get(),
        throwsA(anything),
      );
      await other.close();
    });

    test('32 random bytes, new for each install', () async {
      final one = PhoneStore();
      final two = PhoneStore();
      await one.open();
      await two.open();
      expect(one.keys.key, hasLength(storeKeyBytes));
      expect(one.keys.key, isNot(two.keys.key));
    });

    test('gone while the file is there: the noise is cleared', () async {
      final phone = PhoneStore();
      final store = await phone.open();
      await store.putDoc(account, 'home', 'home', const {});
      await phone.close(store);
      phone.keys.key = null;
      final after = await phone.open();
      expect(await after.docs('home'), isEmpty);
    });

    test('not the key of the file: the noise is cleared', () async {
      final phone = PhoneStore();
      await phone.close(await phone.open());
      phone.keys.key = newStoreKey();
      final after = await phone.open();
      await after.putDoc(account, 'home', 'home', const {});
      expect(await after.docs('home'), hasLength(1));
    });

    test('a keystore that does not answer erases nothing', () async {
      final phone = PhoneStore();
      final store = await phone.open();
      await store.putDoc(account, 'home', 'home', const {});
      await phone.close(store);

      phone.keys.unreadable = true;
      await expectLater(phone.open(), throwsA(isA<StoreKeyUnreadable>()));

      phone.keys.unreadable = false;
      expect(await (await phone.open()).docs('home'), hasLength(1));
    });

    test('one good start forgets the failed ones', () async {
      final phone = PhoneStore();
      await phone.close(await phone.open());
      for (var i = 0; i < 3; i++) {
        phone
          ..restart()
          ..keys.unreadable = true;
        await expectLater(phone.open(), throwsA(isA<StoreKeyUnreadable>()));
        phone
          ..restart()
          ..keys.unreadable = false;
        await phone.close(await phone.open());
      }
    });

    test('without a screen nothing is counted, made or cleared', () async {
      final phone = PhoneStore();
      await expectLater(
        phone.opener.open(repair: false),
        throwsA(isA<StoreKeyUnreadable>()),
      );
      expect(phone.keys.key, isNull);
      final store = await phone.open();
      await store.putDoc(account, 'home', 'home', const {});
      await phone.close(store);
      phone.keys.unreadable = true;
      for (var i = 0; i < 4; i++) {
        phone.restart();
        await expectLater(
          phone.opener.open(repair: false),
          throwsA(isA<StoreKeyUnreadable>()),
        );
      }
      phone
        ..restart()
        ..keys.unreadable = false;
      expect(await (await phone.open()).docs('home'), hasLength(1));
    });

    test('that never answers is given up at the third start', () async {
      final phone = PhoneStore();
      final before = await phone.open();
      await before.putDoc(account, 'home', 'home', const {});
      await phone.close(before);
      phone.keys.unreadable = true;
      for (var start = 1; start < 3; start++) {
        phone.restart();
        for (var tap = 0; tap < 5; tap++) {
          await expectLater(phone.open(), throwsA(isA<StoreKeyUnreadable>()));
        }
      }
      phone.restart();
      final store = await phone.open();
      expect(await store.docs('home'), isEmpty);
      expect(phone.keys.key, hasLength(storeKeyBytes));
    });
  });

  test('a first start that was cut short is finished by the next', () async {
    final phone = PhoneStore();
    final key = phone.keys.key = newStoreKey();
    final hex = key.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    sqlite3.open(phone.file.path)
      ..execute('PRAGMA key = "x\'$hex\'"')
      ..execute(
        'CREATE TABLE doc (part TEXT NOT NULL, kind TEXT NOT NULL, '
        'id TEXT NOT NULL, body TEXT NOT NULL, saved_at INTEGER NOT NULL, '
        'PRIMARY KEY (part, kind, id)) WITHOUT ROWID',
      )
      ..close();
    final store = await phone.open();
    await store.putDoc(account, 'home', 'home', const {});
    expect(await store.docs('home'), hasLength(1));
  });

  test('the first bytes of the file tell one store from another', () async {
    // scripts/check-app-start.mjs compares them between two starts.
    List<int> salt(PhoneStore phone) =>
        phone.file.readAsBytesSync().take(16).toList();
    final phone = PhoneStore();
    final store = await phone.open();
    final first = salt(phone);
    expect(first, hasLength(16));
    await store.putDoc(account, 'home', 'home', const {});
    await phone.close(store);
    final again = await phone.open();
    expect(salt(phone), first);
    await phone.destroy(again);
    await phone.open();
    expect(salt(phone), isNot(first));
  });

  group('erasing', () {
    Future<(PhoneStore, List<StorePart>)> full() async {
      final phone = PhoneStore();
      final store = await phone.open();
      final parts = [account, partA, partB, linkA1, linkA2, linkB1];
      for (final part in parts) {
        await store.putDoc(part, 'appointment', 'x', {'part': part.path});
        await store.putFile(
          part,
          'x',
          bytes: Uint8List(8),
          mediaType: 'image/jpeg',
        );
        await store.addPending(
          PendingWrite(
            commandId: part.path,
            part: part.path,
            kind: 'k',
            body: const {},
            createdAt: phone.clock.now(),
            sendAfter: phone.clock.now(),
          ),
        );
      }
      return (phone, parts);
    }

    for (final (name, erased, gone) in [
      ('a link leaves the rest', linkA1, [linkA1]),
      ('a person takes their links along', partA, [partA, linkA1, linkA2]),
    ]) {
      test(name, () async {
        final (phone, parts) = await full();
        final store = await phone.open();
        await store.erase(erased);
        for (final part in parts) {
          final there = !gone.contains(part);
          expect(
            (await store.doc(part, 'appointment', 'x')) != null,
            there,
            reason: part.path,
          );
          expect((await store.file(part, 'x')) != null, there);
          expect(
            (await store.pending()).any((w) => w.part == part.path),
            there,
          );
        }
      });
    }

    test('leaves no trace that the key could still open', () async {
      final phone = PhoneStore();
      final store = await phone.open();
      await store.putDoc(linkA1, 'paper', 'x', {'text': mark});
      final journal = File('${phone.opener.file.path}-wal');
      expect(journal.lengthSync(), isPositive);
      await store.erase(linkA1);
      expect(journal.lengthSync(), 0, reason: 'the journal is emptied');
      await phone.close(store);

      final db = StoreDatabase.open(
        phone.opener.file,
        phone.keys.key!,
        background: false,
      );
      final secure = await db.customSelect('PRAGMA secure_delete').getSingle();
      expect(secure.data.values.single, 1, reason: 'free pages overwritten');
      await db.close();
    });

    test('signing out leaves neither the key nor a file', () async {
      final phone = PhoneStore();
      final store = await phone.open();
      await store.putDoc(account, 'home', 'home', const {});
      await phone.destroy(store);
      expect(phone.keys.key, isNull);
      expect(phone.files(), isEmpty);
    });

    test('a withdrawn document goes alone', () async {
      final phone = PhoneStore();
      final store = await phone.open();
      for (final id in ['one', 'two']) {
        await store.putFile(
          linkA1,
          id,
          bytes: Uint8List(1),
          mediaType: 'application/pdf',
        );
      }
      await store.removeFile(linkA1, 'one');
      expect(await store.file(linkA1, 'one'), isNull);
      expect(await store.file(linkA1, 'two'), isNotNull);
    });

    test('an id cannot reach into another part', () {
      for (final id in ['', 'a/b', '%', "a' OR 1", '../x']) {
        expect(() => PersonPart(id), throwsArgumentError, reason: id);
        expect(
          () => LinkPart(personId: personA, linkId: id),
          throwsArgumentError,
        );
      }
    });
  });

  test('a new list takes away what the server no longer lists', () async {
    final phone = PhoneStore();
    final store = await phone.open();
    await store.replaceDocs(linkA1, 'appointment', {
      'a1': {'n': 1},
      'a2': {'n': 2},
    });
    await store.putDoc(linkB1, 'appointment', 'b1', {'n': 3});
    await store.replaceDocs(linkA1, 'appointment', {
      'a2': {'n': 4},
    });
    final docs = await store.docs('appointment');
    expect([for (final d in docs) d.id], ['a2', 'b1']);
    expect(docs.first.body, {'n': 4});
  });

  test('a watched kind follows its changes and only those', () async {
    final phone = PhoneStore();
    final store = await phone.open();
    final seen = <int>[];
    final sub = store
        .watchDocs('appointment')
        .listen((d) => seen.add(d.length));
    await pumpEventQueue();
    await store.putDoc(linkA1, 'appointment', 'a1', const {});
    await pumpEventQueue();
    await store.putDoc(linkA1, 'inbox', 'i1', const {});
    await pumpEventQueue();
    await store.erase(partA);
    await pumpEventQueue();
    expect(seen, [0, 1, 0]);
    await sub.cancel();
  });

  test('the library is SQLCipher, not plain SQLite', () async {
    final phone = PhoneStore();
    await phone.open();
    final db = StoreDatabase.open(
      phone.opener.file,
      phone.keys.key!,
      background: false,
    );
    final version = await db.customSelect('PRAGMA cipher_version').get();
    expect(version, isNotEmpty);
    await db.close();
  });
}
