import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/api_client.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/gate_state.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/session/session_keys.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/store.dart';

extension on TestApp {
  SessionState get session => container.read(sessionProvider);
  AppGate get gate => container.read(appGateProvider.notifier);
  AppState get state => container.read(appGateProvider);

  Future<void> get(String path) async {
    try {
      await container.read(dioProvider).get<Object?>(path);
    } on Object {
      // Its signals are what is looked at.
    }
    await settle();
  }

  Map<String, Object?> get lastHeaders => api.requests.last.headers;

  /// Watches the family as a screen does.
  ProviderSubscription<Object> watchFamily() =>
      container.listen(familyProvider, (_, _) {});
}

void main() {
  group('who asks', () {
    test('a signed-in phone names its account and itself', () async {
      final app = TestApp(signedIn: true);
      await app.start();
      expect(app.session, SessionState.open);
      await app.get('/patient/x');
      expect(app.lastHeaders[authorizationHeader], 'Patient $testToken');
      expect(app.lastHeaders[deviceHeader], app.disk.session.secret);
      expect(app.lastHeaders[appVersionHeader], 'android/1.0.0');
    });

    test('nobody is named on what anyone may read', () async {
      final app = TestApp(signedIn: true);
      await app.start();
      for (final path in ['/public/places', '/public/clinics/x']) {
        await app.get(path);
        expect(app.lastHeaders, isNot(contains(authorizationHeader)));
        expect(app.lastHeaders, isNot(contains(deviceHeader)));
      }
      await app.get('/public/holds/x');
      expect(app.lastHeaders, contains(deviceHeader));
    });

    test('a guest has a phone and no account', () async {
      final app = TestApp();
      await app.start();
      expect(app.session, SessionState.guest);
      await app.get('/patient/sign-in/x');
      expect(app.lastHeaders, isNot(contains(authorizationHeader)));
      expect(app.lastHeaders[deviceHeader], app.disk.session.secret);
    });

    test('the device secret and command ids have the server’s form', () {
      expect(newDeviceSecret(), matches(r'^[A-Za-z0-9_-]{43}$'));
      expect(newDeviceSecret(), isNot(newDeviceSecret()));
      expect(
        newId(),
        matches(
          '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-'
          r'[0-9a-f]{12}$',
        ),
      );
    });
  });

  group('the end of a session', () {
    test('signing out forgets the token and erases the store', () async {
      final app = TestApp(signedIn: true);
      await app.start();
      final key = app.disk.keys.key;
      await app.state.store!.putDoc(linkA1, 'paper', 'a', const {});
      await app.gate.signOut();
      expect(app.session, SessionState.guest);
      expect(app.disk.session.kept, isNull);
      expect(app.disk.keys.key, isNot(key));
      expect(await app.state.store!.docs('paper'), isEmpty);
      // Asked for by the patient: there is nothing to explain.
      expect(app.state.gate, isA<GateOpen>());
      await app.get('/patient/x');
      expect(app.lastHeaders, isNot(contains(authorizationHeader)));
    });

    test('without a connection it is ended at the server later', () async {
      final app = TestApp(signedIn: true);
      await app.start();
      // As the open app does.
      app.container.listen(thisPhoneProvider, (_, _) {});
      await app.settle();
      app.api.offline = true;
      await app.container.read(accountProvider.notifier).signOut();
      await app.settle();
      expect(app.session, SessionState.guest);
      expect(app.disk.session.left, {testToken});

      app.api
        ..offline = false
        ..answers['DELETE /patient/session'] = (200, null);
      app.network.joined(true);
      await app.get('/public/places');
      await app.settle();
      final ended = app.api.requests.lastWhere((r) => r.method == 'DELETE');
      expect(ended.headers[authorizationHeader], 'Patient $testToken');
      expect(app.disk.session.left, isEmpty);
      expect(app.push.forgotten, 2);
      expect(app.state.gate, isA<GateOpen>());
    });

    test('what was typed in it is not the next person’s', () async {
      final app = TestApp(signedIn: true);
      await app.start();
      app.container.read(afterSignInProvider.notifier).goOnAt('/book');
      app.container.read(signInProvider.notifier).agree(3);
      await app.gate.signOut();
      expect(app.container.read(afterSignInProvider), Routes.home);
      expect(app.container.read(signInProvider.notifier).agreed, isNull);
    });

    test('an account past its last day is over', () async {
      final app = TestApp(signedIn: true)
        ..api.answers['/patient/x'] = (410, refusal('account_erased'))
        ..api.answers['/patient/account/recovery'] = (
          410,
          refusal('account_erased'),
        );
      await app.start();
      // Said of the account asked for by its old number, not of this one.
      await app.get('/patient/account/recovery');
      expect(app.session, SessionState.open);
      await app.get('/patient/x');
      expect(app.session, SessionState.guest);
    });

    test('a device ended from elsewhere loses token and store', () async {
      final app = TestApp(signedIn: true)
        ..api.answers['/patient/x'] = (401, refusal('session_ended'));
      await app.start();
      await app.get('/patient/x');
      expect((app.state.gate as GateSignedOut).reason, SessionEnd.ended);
      expect(app.disk.session.kept, isNull);
    });

    test('a stop half-way is finished at the next start', () async {
      final app = TestApp();
      await app.start();
      await app.gate.openSession(testToken);
      await app.state.store!.putDoc(linkA1, 'paper', 'a', const {});
      app.container.dispose();
      await pumpEventQueue();
      app.disk.session.kept = null;

      final again = TestApp(disk: app.disk..restart());
      await again.start();
      expect(await again.state.store!.docs('paper'), isEmpty);
      expect(again.state.gate, isA<GateOpen>());
    });

    test('a late answer to the account before ends nothing', () async {
      final app = TestApp(signedIn: true)
        ..api.answers['/patient/x'] = (401, refusal('session_ended'));
      await app.start();
      await app.settle();
      app.api.hold = Completer();
      final asked = app.get('/patient/x');
      await app.settle();
      app.container.read(apiCredentialsProvider).token = 'N' * 43;
      app.api.hold!.complete();
      await asked;
      expect(app.lastHeaders[authorizationHeader], 'Patient $testToken');
      expect(app.state.gate, isA<GateOpen>());
    });

    test('an account being deleted is known by any refusal', () async {
      final app = TestApp(signedIn: true)
        ..api.answers['/patient/x'] = (409, refusal('being_deleted'));
      await app.start();
      await app.get('/patient/x');
      expect(app.session, SessionState.leaving);
    });
  });

  group('a change while the server is asked', () {
    test('asks once more after the answer on its way', () async {
      final app = TestApp(signedIn: true)
        ..api.answers[personsPath] = (200, familyList());
      await app.start();
      app.watchFamily();
      await app.settle();
      int asked() =>
          app.api.requests.where((r) => r.uri.path == personsPath).length;
      final before = asked();
      app.api.hold = Completer();
      final family = app.container.read(familyProvider.notifier);
      final first = family.refresh();
      final more = [family.again(), family.again()];
      await app.settle();
      expect(asked(), before + 1);
      app.api.hold!.complete();
      await Future.wait([first, ...more]);
      expect(asked(), before + 2);
    });

    test('is not undone by an answer from before it', () async {
      final app = TestApp(signedIn: true)
        ..api.answers[personsPath] = (200, familyList());
      await app.start();
      app.watchFamily();
      await app.settle();
      app.api.hold = Completer();
      final family = app.container.read(familyProvider.notifier);
      final old = family.refresh();
      await app.settle();
      await family.take(familyList([reemPerson]));
      app.api.hold!.complete();
      await old;
      final now = app.container.read(familyProvider);
      expect(now.value!.people, hasLength(1));
      expect(now.loading, isFalse);
    });
  });

  group('the family on the phone', () {
    Loaded<Object> family(TestApp app) => app.container.read(familyProvider);

    test('is read, kept, and there without a connection', () async {
      final app = TestApp(signedIn: true)
        ..api.answers[personsPath] = (200, familyList());
      await app.start();
      app.watchFamily();
      await app.settle();
      final people = app.container.read(familyProvider).value!;
      expect(people.holder!.name.full, 'ريم أحمد العلي');
      expect(people.people, hasLength(4));
      expect(people.person(salma)!.age(app.disk.clock.now()), 8);
      app.container.dispose();
      await pumpEventQueue();

      final again = TestApp(disk: app.disk..restart(), signedIn: true)
        ..api.offline = true;
      await again.start();
      again.watchFamily();
      await again.settle();
      expect(family(again).value, isNotNull);
      expect(family(again).stale, isTrue);
      expect(family(again).error, isA<OfflineError>());
    });

    test('nothing is asked for a guest', () async {
      final app = TestApp();
      await app.start();
      app.watchFamily();
      await app.settle();
      expect(family(app).value, isNull);
      expect(app.api.requests.where((r) => r.uri.path == personsPath), isEmpty);
    });

    test('a person who left takes the lists they stand in', () async {
      final app = TestApp(signedIn: true)
        ..api.answers[personsPath] = (200, familyList());
      await app.start();
      final store = app.state.store!;
      app.watchFamily();
      await app.settle();
      await store.putDoc(account, 'home', 'all', const {});
      await store.putDoc(account, 'appointments', 'all', const {});
      final family = app.container.read(familyProvider.notifier);
      await family.refresh();
      expect(await store.docs('home'), hasLength(1));
      app.api.answers[personsPath] = (200, familyList([reemPerson]));
      await family.refresh();
      expect(await store.docs('home'), isEmpty);
      expect(await store.docs('appointments'), isEmpty);
    });

    test('a link that ended or a file that closed takes its papers', () async {
      final app = TestApp(signedIn: true)
        ..api.answers[personsPath] = (200, familyList());
      await app.start();
      final store = app.state.store!;
      app.watchFamily();
      await app.settle();
      await store.putDoc(linkA1, 'paper', 'kept', const {});
      await store.putDoc(linkA2, 'paper', 'closed', const {});
      await store.putDoc(partB, 'health', 'removed', const {});

      Future<void> now(Json answer) async {
        app.api.answers[personsPath] = (200, answer);
        await app.container.read(familyProvider.notifier).refresh();
        await app.settle();
      }

      // A clinic that did not answer ended nothing.
      await now(
        familyList(
          [
            {
              ...reemPerson,
              'links': [chartLink(why: 'holder')],
            },
            salmaPerson,
          ],
          ['مركز النور'],
        ),
      );
      expect(await store.docs('paper'), hasLength(2));

      await now(
        familyList([
          {
            ...reemPerson,
            'links': [
              chartLink(why: 'holder'),
              chartLink(id: linkTwo, file: 'closed'),
            ],
          },
        ]),
      );
      expect((await store.docs('paper')).map((d) => d.id), ['kept']);
      expect(await store.docs('health'), isEmpty);
    });
  });
}
