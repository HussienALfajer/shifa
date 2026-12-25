// «معلوماتي الصحية», who sees it, and who opened the file (spec A-11b,
// criteria 26, 27, 48 to 50).
import 'dart:async';

import 'package:dio/dio.dart' show RequestOptions;
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/file_answers.dart';
import '../support/shots.dart';
import 'file_pictures_test.dart' show goOffline;

const putHealth = 'PUT $healthPath';

Future<void> comeBack(WidgetTester tester, TestApp app) async {
  app.api.offline = false;
  app.network.joined(true);
  await tester.pump(const Duration(seconds: 31));
  await TestApp.settleScreen(tester);
}

extension on TestApp {
  /// The answers sent; the phone tells the server of itself too.
  Iterable<RequestOptions> get puts => api.requests.where(
    (request) => request.method == 'PUT' && request.uri.path == healthPath,
  );

  /// What the phone keeps of [personId]'s answers.
  Future<StoredDoc?> answersOf(WidgetTester tester, String personId) =>
      tester.runAsync<StoredDoc?>(
        () async => await container
            .read(storeProvider)
            .doc(PersonPart(personId), 'health', CachedNotifier.onlyDoc),
      );
}

void main() {
  testWidgets('an answer is saved with the others, and said to be sent', (
    tester,
  ) async {
    final app = healthApp();
    await app.pump(tester, at: Routes.health(reem));
    await press(tester, 'الحساسية');
    await type(tester, 'أضف حساسية', '  أسبرين ');
    await press(tester, 'أضف');
    app.api.answers[putHealth] = (
      200,
      {
        ...reemHealth,
        'allergies': said(['بنسلين', 'فول سوداني', 'أسبرين']),
        'version': 4,
      },
    );
    await press(tester, 'احفظ');
    final body = app.api.sent('PUT', healthPath);
    expect(body['allergies'], said(['بنسلين', 'فول سوداني', 'أسبرين']));
    expect(body['chronic'], said(['ربو']));
    expect(body['medicines'], nothing);
    expect(body['blood'], 'A+');
    expect(body['expectVersion'], 3);
    expect(find.text('حُفظت، وأُرسلت إلى مجمع النجار الطبي'), findsOneWidget);
    expect(find.text('بنسلين، فول سوداني، أسبرين'), findsOneWidget);
  });

  testWidgets('«نعم» without what is not an answer', (tester) async {
    final app = healthApp(health());
    await app.pump(tester, at: Routes.healthTopic(reem, 'chronic'));
    await press(tester, 'نعم');
    await press(tester, 'احفظ');
    expect(find.text('اكتب ما هو، أو اختر جوابًا آخر.'), findsOneWidget);
    expect(app.puts, isEmpty);
  });

  testWidgets('what is typed and not added is saved too', (tester) async {
    final app = healthApp(health())
      ..api.answers[putHealth] = (200, health(version: 1));
    await app.pump(tester, at: Routes.healthTopic(reem, 'chronic'));
    await press(tester, 'نعم');
    await type(tester, 'أضف مرضًا', 'ربو');
    await press(tester, 'احفظ');
    expect(app.api.sent('PUT', healthPath)['chronic'], said(['ربو']));
  });

  testWidgets('another phone’s answers are not written over', (tester) async {
    final app = healthApp();
    await app.pump(tester, at: Routes.healthTopic(reem, 'blood'));
    await press(tester, '\u2066O-\u2069');
    app.api
      ..answers[healthPath] = (
        200,
        {...reemHealth, 'chronic': nothing, 'version': 7},
      )
      ..answers[putHealth] = (409, refusal('stale'));
    await press(tester, 'احفظ');
    // Read again, and only the blood group changed in what is there now.
    final body = app.api.sent('PUT', healthPath);
    expect(body['expectVersion'], 7);
    expect(body['chronic'], nothing);
    expect(body['blood'], 'O-');
    final commands = {
      for (final request in app.puts)
        (request.data as Map<String, Object?>)['commandId'],
    };
    expect(commands, hasLength(1), reason: 'one change, one command');
  });

  testWidgets('a press after the server failed is the first press again', (
    tester,
  ) async {
    // It may have written the answer and not reached a clinic: only the same
    // command goes on telling it.
    final app = healthApp()..api.answers[putHealth] = (500, null);
    await app.pump(tester, at: Routes.healthTopic(reem, 'blood'));
    await press(tester, '\u2066O-\u2069');
    await press(tester, 'احفظ');
    app.api.answers
      ..[healthPath] = (200, {...reemHealth, 'blood': 'O-', 'version': 4})
      ..[putHealth] = (200, {...reemHealth, 'blood': 'O-', 'version': 4});
    await press(tester, 'احفظ');
    final commands = [
      for (final request in app.puts)
        (request.data as Map<String, Object?>)['commandId'],
    ];
    expect(commands, hasLength(2));
    expect(commands.toSet(), hasLength(1));
    expect(find.text('احفظ'), findsNothing);
  });

  testWidgets('without a connection it waits, shows, and is sent once', (
    tester,
  ) async {
    final app = healthApp();
    await app.pump(tester, at: Routes.health(reem));
    await goOffline(tester, app);
    await press(tester, 'أدوية حالية');
    await press(tester, 'لا أعرف');
    await press(tester, 'احفظ');
    expect(find.text('لا أعرف'), findsOneWidget);
    expect(find.textContaining('يُرسل حين يعود الاتصال'), findsWidgets);

    const unknown = {'says': 'unknown', 'items': <String>[]};
    final saved = {...reemHealth, 'medicines': unknown, 'version': 4};
    app.api.answers[putHealth] = (200, saved);
    await comeBack(tester, app);
    app.api.answers[healthPath] = (200, saved);
    expect(app.api.sent('PUT', healthPath)['medicines'], unknown);
    expect(find.text('لا أعرف'), findsOneWidget);
    expect(find.text('ربو'), findsOneWidget);
    final sent = app.puts.length;
    await comeBack(tester, app);
    expect(app.puts.length, sent, reason: 'nothing waits any more');
  });

  testWidgets('one that was refused is said until it was read', (tester) async {
    final app = healthApp();
    await app.pump(tester, at: Routes.healthTopic(reem, 'medicines'));
    await goOffline(tester, app);
    await press(tester, 'لا أعرف');
    await press(tester, 'احفظ');
    app.api.answers[putHealth] = (403, refusal('forbidden'));
    await comeBack(tester, app);
    expect(find.text('لم يُحفظ آخر تعديل'), findsOneWidget);
    expect(find.text('لا يوجد'), findsOneWidget);
    await press(tester, 'فهمت');
    expect(find.text('لم يُحفظ آخر تعديل'), findsNothing);
  });

  testWidgets('an adult’s own answers are read, not changed', (tester) async {
    final app = healthApp({...reemHealth, 'readOnly': true});
    await app.pump(tester, at: Routes.health(reem));
    await press(tester, 'الحساسية');
    expect(find.text('احفظ'), findsNothing);
    expect(find.text('من يراها'), findsNothing);
  });

  testWidgets('an adult’s own answers leave the phone with their consent', (
    tester,
  ) async {
    final open = {
      ...ahmadPerson,
      'links': [
        chartLink(id: '04000000-0000-4000-8000-000000000006', why: 'consent'),
      ],
    };
    const ahmadHealth = '$personsPath/$ahmad/health';
    final app = signedInApp(family: familyList([reemPerson, open]))
      ..api.answers[ahmadHealth] = (
        200,
        {...reemHealth, 'personId': ahmad, 'readOnly': true},
      );
    await app.pump(tester, at: Routes.health(ahmad));
    expect(find.text('بنسلين، فول سوداني'), findsOneWidget);

    // Nobody opens the answers again while there is a connection.
    goTo(tester, Routes.home);
    await TestApp.settleScreen(tester);
    app.api.answers[personsPath] = (200, familyList([reemPerson, ahmadPerson]));
    app.api.answers.remove(ahmadHealth);
    app.container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
    expect(await app.answersOf(tester, ahmad), isNull);

    await goOffline(tester, app);
    goTo(tester, Routes.health(ahmad));
    await TestApp.settleScreen(tester);
    expect(find.text('بنسلين، فول سوداني'), findsNothing);
  });

  testWidgets('an answer that comes after signing out is kept nowhere', (
    tester,
  ) async {
    final app = healthApp(health());
    await app.pump(tester, at: Routes.healthTopic(reem, 'chronic'));
    app.api.answers[putHealth] = (200, reemHealth);
    await press(tester, 'نعم');
    await type(tester, 'أضف مرضًا', 'ربو');
    final hold = app.api.hold = Completer<void>();
    await tester.tap(find.text('احفظ'));
    await tester.pump();
    await tester.runAsync<void>(
      app.container.read(appGateProvider.notifier).signOut,
    );
    hold.complete();
    await TestApp.settleScreen(tester);
    expect(await app.answersOf(tester, reem), isNull);
  });

  testWidgets('a clinic is shown them at once, and stopped after a yes', (
    tester,
  ) async {
    const sharingPath = '$healthPath/sharing';
    final app = healthApp()..api.answers[sharingPath] = (200, reemHealth);
    await app.pump(tester, at: Routes.healthSharing(reem));
    await press(tester, 'مركز النور');
    expect(app.api.sent('PUT', sharingPath), containsPair('on', true));

    app.api.requests.clear();
    await press(tester, 'مجمع النجار الطبي');
    await press(tester, 'تراجع');
    expect(app.api.requests, isEmpty);
    app.api.answers[sharingPath] = (
      200,
      {
        ...reemHealth,
        ...{'sharedWith': health(shared: false)['sharedWith']},
      },
    );
    await press(tester, 'مجمع النجار الطبي');
    await press(tester, 'أوقف المشاركة');
    final body = app.api.sent('PUT', sharingPath);
    expect(body, containsPair('clinicId', najjar));
    expect(body, containsPair('on', false));
  });

  testWidgets('sharing waits for a connection', (tester) async {
    final app = healthApp();
    await app.pump(tester, at: Routes.healthSharing(reem));
    await goOffline(tester, app);
    app.api.requests.clear();
    await press(tester, 'مركز النور');
    expect(app.puts, isEmpty);
    expect(find.text('تغيير المشاركة يحتاج اتصالًا.'), findsOneWidget);
  });

  testWidgets('who opened the file is told by role, and older ones follow', (
    tester,
  ) async {
    final app = signedInApp()..api.answers[openingsPath] = (200, reemOpenings);
    await app.pump(tester, at: Routes.openings(reem));
    expect(find.text('كانون الأول 2026'), findsOneWidget);
    expect(find.text('طبيب'), findsOneWidget);
    app.api.answers[openingsPath] = (
      200,
      openingList([opening('2026-11-02', 'owner')]),
    );
    await press(tester, 'اعرض الأقدم');
    expect(app.api.requests.last.uri.queryParameters, {'cursor': 'older'});
    expect(find.text('تشرين الثاني 2026'), findsOneWidget);
    expect(find.text('صاحب العيادة'), findsOneWidget);
    expect(find.text('اعرض الأقدم'), findsNothing);
  });
}
