// What the patient meets first (spec A-11b, criteria 31, 34, 43, 57): the app,
// or the screen in front of it, decided without waiting for the network.
import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/api_client.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';

import '../support/app.dart';
import '../support/store.dart';

extension on TestApp {
  AppState get state => container.read(appGateProvider);
  Gate get gate => state.gate;
  AppGate get notifier => container.read(appGateProvider.notifier);

  /// A request of some screen.
  Future<void> ask([String path = '/patient/x']) async {
    try {
      await container.read(dioProvider).get<Object?>(path);
    } on DioException {
      // The screen would say so.
    }
    await settle();
  }
}

Map<String, Object?> envelope(String code) => {
  'error': {'code': code, 'message': 'x'},
};

void main() {
  /// Starts once online with [config], then again on the same phone.
  Future<TestApp> keeping(Map<String, Object?> config) async {
    final app = TestApp()..api.answers[configPath] = (200, config);
    await app.start();
    return app;
  }

  group('the version', () {
    test('a server without the route limits nothing', () async {
      final app = TestApp();
      await app.start();
      expect(app.gate, isA<GateOpen>());
      expect(app.api.requests.single.queryParameters, {
        'platform': 'android',
        'version': '1.0.0',
      });
      expect(
        app.api.requests.single.headers[appVersionHeader],
        'android/1.0.0',
      );
    });

    for (final (oldest, open) in [('1.0.0', true), ('1.0.1', false)]) {
      test('oldest $oldest: ${open ? 'open' : 'update'}', () async {
        final app = await keeping({'oldest': oldest});
        expect(app.gate, open ? isA<GateOpen>() : isA<GateUpdate>());
      });
    }

    test('too old is still known without a connection', () async {
      final app = await keeping({'oldest': '2.0.0'});
      await app.state.store!.putDoc(linkA1, 'appointment', 'a', const {});
      app.container.dispose();
      await pumpEventQueue();

      final again = TestApp(disk: app.disk..restart())..api.offline = true;
      await again.start();
      expect(again.gate, isA<GateUpdate>());
      expect(await again.state.store!.docs('appointment'), hasLength(1));
    });

    test('any answer 426 closes the app, and what is kept stays', () async {
      final app = TestApp()..api.answers['/patient/x'] = (426, null);
      await app.start();
      await app.state.store!.putDoc(linkA1, 'appointment', 'a', const {});
      await app.ask();
      expect(app.gate, isA<GateUpdate>());
      expect(await app.state.store!.meta('too_old'), '1.0.0');
      expect(await app.state.store!.docs('appointment'), hasLength(1));
    });

    test('a phone the newest version does not run on is told so', () async {
      for (final (sdk, old) in [(25, true), (26, false), (null, false)]) {
        final app = TestApp(phone: FakePhone(sdk: sdk))
          ..api.answers[configPath] = (200, {'oldest': '2.0.0', 'minSdk': 26});
        await app.start();
        expect((app.gate as GateUpdate).phoneTooOld, old, reason: '$sdk');
      }
    });
  });

  group('maintenance', () {
    test('until its time, then open again', () async {
      final app = await keeping({'maintenanceUntil': '2026-12-20T09:00:00Z'});
      expect((app.gate as GateMaintenance).until.hour, 9);
      app.disk.clock.advanceBy(const Duration(hours: 1));
      app.notifier.cameBack();
      expect(app.gate, isA<GateOpen>());
    });

    test('over early when the server says so', () async {
      final app = await keeping({'maintenanceUntil': '2026-12-20T09:00:00Z'});
      app.api.answers[configPath] = (200, const <String, Object?>{});
      await app.notifier.retry();
      expect(app.gate, isA<GateOpen>());
    });
  });

  group('the session', () {
    for (final reason in SessionEnd.values) {
      test(
        '${reason.name}: the store is erased and the patient told',
        () async {
          final app = TestApp()
            ..api.answers['/patient/x'] = (
              401,
              envelope('session_${reason.name}'),
            );
          await app.start();
          final key = app.disk.keys.key;
          final store = app.state.store!;
          await store.putDoc(linkA1, 'appointment', 'a', const {});
          await Future.wait([app.ask(), app.ask()]);

          expect((app.gate as GateSignedOut).reason, reason);
          expect(await app.state.store!.docs('appointment'), isEmpty);
          expect(app.disk.keys.key, isNot(key));

          app.notifier.leaveSignedOut();
          expect(app.gate, isA<GateOpen>());
        },
      );
    }

    test('a write on its way does not hold up the erasing', () async {
      final never = Completer<PendingOutcome>();
      final app = TestApp(handlers: {'k': (_) => never.future});
      await app.start();
      final key = app.disk.keys.key;
      await app.state.queue!.add(
        commandId: 'c1',
        part: linkA1,
        kind: 'k',
        body: const {},
      );
      await app.settle();
      await app.notifier.endSession(SessionEnd.ended);
      expect(app.gate, isA<GateSignedOut>());
      expect(app.disk.keys.key, isNot(key));
      // Its answer comes after all, to a store that is gone.
      never.complete(const PendingDone());
      await app.settle();
      expect(await app.state.store!.pending(), isEmpty);
    });

    test('a 401 without our code erases nothing', () async {
      final app = TestApp()
        ..api.answers['/patient/x'] = (401, envelope('unauthorized'));
      await app.start();
      await app.state.store!.putDoc(linkA1, 'appointment', 'a', const {});
      await app.ask();
      expect(app.gate, isA<GateOpen>());
      expect(await app.state.store!.docs('appointment'), hasLength(1));
    });
  });

  group('the store does not open', () {
    test('says so, erases nothing, and opens when it can', () async {
      final app = TestApp();
      final before = await app.disk.open();
      await before.putDoc(account, 'home', 'h', const {});
      await app.disk.close(before);
      app.disk.keys.unreadable = true;
      await app.start();
      expect(app.gate, isA<GateFailed>());

      app.disk.keys.unreadable = false;
      await app.notifier.retry();
      expect(app.gate, isA<GateOpen>());
      expect(await app.state.store!.docs('home'), hasLength(1));
    });

    test('trying again and again erases nothing', () async {
      final app = TestApp();
      app.disk.keys.unreadable = true;
      await app.start();
      for (var i = 0; i < 5; i++) {
        await app.notifier.retry();
      }
      expect(app.gate, isA<GateFailed>());
    });
  });

  test('a write made offline leaves when the connection returns', () async {
    final sent = <String>[];
    late TestApp app;
    app = TestApp(
      handlers: {
        'k': (write) async {
          if (app.api.offline) return const PendingLater.unsent();
          sent.add(write.commandId);
          return const PendingDone();
        },
      },
    );
    await app.start();
    app.container.listen(onlineProvider, (_, _) {});
    app.api.offline = true;
    await app.ask();
    expect(app.container.read(onlineProvider), isFalse);
    await app.state.queue!.add(
      commandId: 'c1',
      part: linkA1,
      kind: 'k',
      body: const {},
    );
    await app.settle();
    expect(sent, isEmpty);

    app.api.offline = false;
    app.network
      ..joined(true)
      ..joined(true);
    await app.settle();
    expect(app.container.read(onlineProvider), isTrue);
    expect(sent, ['c1']);
  });
}
