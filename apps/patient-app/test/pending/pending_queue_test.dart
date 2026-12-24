// The queue of writes made without a connection (spec A-11b, criteria 31 and
// 45): each is sent once, in order, and can be taken back until it leaves.
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import '../support/store.dart';

const cancel = 'appointment.cancel';

/// A server that answers a command it knows with its first answer, as ours.
class FakeServer {
  final received = <String>[];
  final applied = <String>{};
  bool reachable = true;
  bool loseAnswer = false;
  final refuses = <String, String>{};
  Completer<void>? hold;

  Future<PendingOutcome> send(PendingWrite write) async {
    if (!reachable) return const PendingLater.unsent();
    received.add(write.commandId);
    await hold?.future;
    if (refuses[write.commandId] case final code?) return PendingRefused(code);
    applied.add(write.commandId);
    return loseAnswer ? const PendingLater() : const PendingDone();
  }
}

void main() {
  late PhoneStore phone;
  late PatientStore store;
  late FakeServer server;
  late PendingQueue queue;

  PendingQueue newQueue() => PendingQueue(
    store,
    handlers: {cancel: server.send},
    now: phone.clock.now,
  );

  setUp(() async {
    phone = PhoneStore();
    store = await phone.open();
    server = FakeServer();
    queue = newQueue();
    addTearDown(() => queue.close());
  });

  Future<void> add(String id, {Duration undoFor = Duration.zero}) => queue.add(
    commandId: id,
    part: linkA1,
    kind: cancel,
    body: {'id': id},
    undoFor: undoFor,
  );

  test('made offline, it is sent once after two reconnects', () async {
    server.reachable = false;
    await add('c1');
    await queue.flush();
    expect((await store.pending()).single.waiting, isTrue);

    server.reachable = true;
    await Future.wait([queue.flush(), queue.flush()]);
    await queue.flush();
    expect(server.received, ['c1']);
    expect(await store.pending(), isEmpty);
  });

  test('two returns of the connection at the same moment send once', () async {
    server
      ..reachable = false
      ..hold = Completer();
    await add('c1');
    await queue.flush();
    server.reachable = true;
    final first = queue.flush();
    final second = queue.flush();
    await pumpEventQueue();
    server.hold!.complete();
    await Future.wait([first, second]);
    expect(server.received, ['c1']);
  });

  test('a lost answer is asked again with the same command', () async {
    server.loseAnswer = true;
    await add('c1');
    await queue.flush();
    expect(await store.pending(), hasLength(1));
    server.loseAnswer = false;
    await queue.flush();
    expect(server.received, everyElement('c1'));
    expect(server.applied, {'c1'}, reason: 'it happened once');
    expect(await store.pending(), isEmpty);
  });

  test('it outlives the app', () async {
    server.reachable = false;
    await add('c1');
    await queue.close();
    await phone.close(store);

    store = await phone.open();
    server.reachable = true;
    queue = newQueue();
    await queue.flush();
    expect(server.received, ['c1']);
  });

  test('writes go in the order they were made', () async {
    server.reachable = false;
    for (final id in ['c1', 'c2', 'c3']) {
      await add(id);
    }
    server.reachable = true;
    await queue.flush();
    expect(server.received, ['c1', 'c2', 'c3']);
  });

  test('a connection back during a failing round is not missed', () async {
    server
      ..loseAnswer = true
      ..hold = Completer();
    await add('c1');
    await pumpEventQueue();
    final back = queue.flush();
    server
      ..loseAnswer = false
      ..hold!.complete();
    await back;
    expect(await store.pending(), isEmpty);
  });

  test('one added while another is on its way follows it', () async {
    server.hold = Completer();
    await add('c1');
    await pumpEventQueue();
    await add('c2');
    server.hold!.complete();
    await queue.flush();
    expect(server.received, ['c1', 'c2']);
    expect(await store.pending(), isEmpty);
  });

  test('the same command added twice is one write', () async {
    server.reachable = false;
    await add('c1');
    await add('c1');
    expect(await store.pending(), hasLength(1));
  });

  test('a refusal is kept for the patient and not sent again', () async {
    server.refuses['c1'] = 'too_late';
    await add('c1');
    await add('c2');
    await queue.flush();
    await queue.flush();
    expect(server.received, ['c1', 'c2']);
    expect((await store.pending()).single.refused, 'too_late');
    await queue.acknowledge('c1');
    expect(await store.pending(), isEmpty);
  });

  test('one that keeps failing holds up only its own part', () async {
    queue = PendingQueue(
      store,
      now: phone.clock.now,
      handlers: {
        cancel: (write) async => write.commandId == 'bad'
            ? const PendingLater()
            : await server.send(write),
      },
    );
    await add('bad');
    await add('after');
    await queue.add(commandId: 'other', part: linkB1, kind: cancel, body: {});
    await queue.flush();
    expect(server.received, ['other']);
    expect(await store.pending(), hasLength(2));
  });

  test('a clock put back holds nothing', () async {
    server.reachable = false;
    var now = phone.clock.now().add(const Duration(hours: 1));
    queue = PendingQueue(
      store,
      handlers: {cancel: server.send},
      now: () => now,
    );
    await add('c1', undoFor: const Duration(seconds: 10));
    now = phone.clock.now();
    server.reachable = true;
    await queue.flush();
    expect(server.received, ['c1']);
  });

  test('a handler that breaks keeps the write', () async {
    var broken = true;
    queue = PendingQueue(
      store,
      now: phone.clock.now,
      handlers: {
        cancel: (write) {
          if (broken) throw StateError('broken');
          return server.send(write);
        },
      },
    );
    await add('c1');
    await queue.flush();
    expect(await store.pending(), hasLength(1));
    broken = false;
    await queue.flush();
    expect(await store.pending(), isEmpty);
  });

  test('its part erased, it is never sent', () async {
    server.reachable = false;
    await add('c1');
    await store.erase(partA);
    server.reachable = true;
    await queue.flush();
    expect(server.received, isEmpty);
  });

  test('a kind nobody sends is refused at once', () async {
    await expectLater(
      queue.add(commandId: 'x', part: account, kind: 'other', body: const {}),
      throwsArgumentError,
    );
  });

  group('taken back', () {
    const ten = Duration(seconds: 10);

    test('within its time, it never leaves', () async {
      await add('c1', undoFor: ten);
      await queue.flush();
      expect(server.received, isEmpty);
      expect(await queue.takeBack('c1'), isTrue);
      phone.clock.advanceBy(ten);
      await queue.flush();
      expect(server.received, isEmpty);
      expect(await queue.takeBack('c1'), isFalse);
    });

    test('after its time, it is sent', () async {
      await add('c1', undoFor: ten);
      phone.clock.advanceBy(ten);
      await queue.flush();
      expect(server.received, ['c1']);
      expect(await queue.takeBack('c1'), isFalse);
    });

    test('made offline and tried in vain, it still can be', () async {
      server.reachable = false;
      await add('c1');
      await queue.flush();
      expect(await queue.takeBack('c1'), isTrue);
      expect(await store.pending(), isEmpty);
    });

    test('not after a lost answer: the clinic may have it', () async {
      server.loseAnswer = true;
      await add('c1');
      await queue.flush();
      expect(await queue.takeBack('c1'), isFalse);
      server.reachable = false;
      await queue.flush();
      expect(await queue.takeBack('c1'), isFalse, reason: 'still not known');
      expect(await store.pending(), hasLength(1));
    });

    test('it cannot be stopped once it is on its way', () async {
      server.hold = Completer();
      await add('c1');
      await pumpEventQueue();
      expect(await queue.takeBack('c1'), isFalse);
      server.hold!.complete();
      await queue.flush();
      expect(server.applied, {'c1'});
    });

    test('a write waiting its time does not hold up the next', () async {
      await add('c1', undoFor: ten);
      await add('c2');
      await queue.flush();
      expect(server.received, ['c2']);
    });
  });
}
