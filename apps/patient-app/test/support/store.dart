import 'dart:io';

import 'package:drift/drift.dart' show driftRuntimeOptions;
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_opener.dart';
import 'package:patient_app/src/data/store/store_part.dart';
import 'package:shifa_testing/shifa_testing.dart';

import 'memory_keys.dart';

/// Ids as the server makes them; synthetic.
const personA = '0a000000-0000-4000-8000-000000000001';
const personB = '0b000000-0000-4000-8000-000000000002';
const linkOne = '01000000-0000-4000-8000-000000000003';
const linkTwo = '02000000-0000-4000-8000-000000000004';

const account = AccountPart();
final partA = PersonPart(personA);
final partB = PersonPart(personB);
final linkA1 = LinkPart(personId: personA, linkId: linkOne);
final linkA2 = LinkPart(personId: personA, linkId: linkTwo);
final linkB1 = LinkPart(personId: personB, linkId: linkOne);

/// A phone's store folder for one test: opened, closed and opened again.
class PhoneStore {
  new({String now = '2026-12-20T08:00:00Z'})
    : clock = FixedClock.parse(now),
      _directory = Directory.systemTemp.createTempSync('shifa-store-') {
    // Each test opens its own file, some of them twice: a cold start.
    driftRuntimeOptions.dontWarnAboutMultipleDatabases = true;
    addTearDown(() async {
      for (final store in _open) {
        await store.close();
      }
      _directory.deleteSync(recursive: true);
    });
  }

  final Directory _directory;

  /// The store's file.
  File get file => opener.file;
  final keys = MemoryKeys();
  final session = MemorySessionKeys();
  final FixedClock clock;
  final _open = <PatientStore>{};

  late StoreOpener opener = _newOpener();

  /// The app was stopped and starts again.
  void restart() => opener = _newOpener();

  StoreOpener _newOpener() => StoreOpener(
    directory: _directory,
    keys: keys,
    now: clock.now,
    background: false,
  );

  Future<PatientStore> open() async {
    final store = await opener.open();
    _open.add(store);
    return store;
  }

  Future<void> close(PatientStore store) {
    _open.remove(store);
    return store.close();
  }

  Future<void> destroy(PatientStore store) {
    _open.remove(store);
    return opener.destroy(store);
  }

  /// Every byte the store has on disk.
  List<int> bytes() => [
    for (final entry in _directory.listSync().whereType<File>())
      ...entry.readAsBytesSync(),
  ];

  List<String> files() => [
    for (final entry in _directory.listSync()) entry.uri.pathSegments.last,
  ];
}
