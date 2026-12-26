// Signing in, the holder and the family, as a patient walks through them
// (spec A-11b, criteria 1 to 11, 31, 37 to 39, 52, 57).
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/data/store/store_part.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/shots.dart';
import 'start_pictures_test.dart'
    show
        asking,
        atReception,
        chartId,
        linking,
        newAccount,
        poll,
        proving,
        readPath,
        toCode,
        toWait;

extension on TestApp {
  SessionState get session => container.read(sessionProvider);
}

void main() {
  group('signing in', () {
    testWidgets('goes through WhatsApp and opens the account', (tester) async {
      final app = proving();
      await app.pump(tester, at: Routes.startPrivacy);
      await toCode(tester, app);
      expect(app.api.sent('POST', signInPath), {
        'phone': '+963930000123',
        'privacyVersion': 1,
        'client': 'app',
        'device': {'model': 'Phone A1', 'appVersion': '1.0.0'},
      });
      await press(tester, 'افتح واتساب وأرسل');
      expect(app.phone.opened.single, startsWith('https://wa.me/963930000100'));

      app.api.answers[readPath] = (
        200,
        signInRead(state: 'verified', next: 'open', token: testToken),
      );
      app.api.answers[personsPath] = (200, familyList());
      app.api.answers[sessionPath] = (200, accountSession());
      app.container.read(resumedProvider.notifier).returned();
      await TestApp.settleScreen(tester);
      expect(app.session, SessionState.open);
      expect(app.disk.session.kept, testToken);
      expect(find.byType(ShifaTabBar), findsOneWidget);
    });

    testWidgets('goes on after Android stopped the app', (tester) async {
      final app = proving();
      await app.pump(tester, at: Routes.startPrivacy);
      await toCode(tester, app);
      final kept = await tester.runAsync(
        () => app.container.read(storeProvider).meta('sign_in'),
      );
      expect(kept, contains('K7M4PX'));

      app.container.read(signInProvider.notifier).begin();
      final goesOn = await tester.runAsync(
        app.container.read(signInProvider.notifier).resume,
      );
      expect(goesOn, isTrue);
      expect(app.container.read(signInProvider).code!.code, 'K7M4PX');
      expect(app.container.read(signInProvider).phone, '+963930000123');

      app.disk.clock.advanceBy(const Duration(minutes: 11));
      app.container.read(signInProvider.notifier).begin();
      final late = await tester.runAsync(
        app.container.read(signInProvider.notifier).resume,
      );
      expect(late, isFalse, reason: 'the code is over');
    });

    testWidgets('at reception needs no WhatsApp', (tester) async {
      final app = proving(start: (201, phoneProof(code: '')));
      await app.pump(tester, at: Routes.startPrivacy);
      await press(tester, 'أوافق وأتابع');
      await type(tester, 'رقم الهاتف', '0930000123');
      await press(tester, 'ليس عندي واتساب');
      expect(app.api.sent('POST', signInPath)['way'], 'reception');
      expect(find.textContaining('7Q2'), findsOneWidget);

      app.api.answers[readPath] = (
        200,
        signInRead(state: 'verified', next: 'open', token: testToken),
      );
      app.api.answers[personsPath] = (200, familyList());
      await poll(tester);
      expect(find.text('تم. أهلًا بك'), findsOneWidget);
      await press(tester, 'متابعة');
      expect(find.byType(ShifaTabBar), findsOneWidget);
    });

    testWidgets('an account that is there opens a day after reception', (
      tester,
    ) async {
      final app = atReception();
      await app.pump(tester, at: Routes.startPrivacy);
      await toWait(tester, app);
      expect(
        find.textContaining('يُفتح الحساب هنا غدًا الساعة'),
        findsOneWidget,
      );
      // Until when it stays there to be fetched, and how not to stop it.
      expect(find.textContaining('وقبل يوم الثلاثاء'), findsOneWidget);
      expect(find.textContaining('على الهاتف القديم قبل ذلك'), findsOneWidget);
      expect(app.session, SessionState.guest);

      app.disk.clock.advanceBy(const Duration(hours: 25));
      final later = TestApp(disk: app.disk..restart())
        ..api.answers.addAll(app.api.answers);
      await later.pump(tester, at: Routes.home);
      expect(find.textContaining('يُفتح الحساب هنا'), findsOneWidget);
      later.api.answers[readPath] = (
        200,
        signInRead(state: 'verified', next: 'open', token: testToken),
      );
      later.api.answers[personsPath] = (200, familyList());
      later.api.answers[sessionPath] = (200, accountSession());
      await poll(tester);
      expect(later.session, SessionState.open);
      expect(find.byType(ShifaTabBar), findsOneWidget);
    });

    testWidgets('who has WhatsApp need not wait the day', (tester) async {
      final app = atReception();
      await app.pump(tester, at: Routes.startPrivacy);
      await toWait(tester, app);
      await press(tester, 'افتحه الآن برسالة واتساب');
      expect(find.text('أعطني الرمز'), findsOneWidget);
      // Pressing it gives up nothing: the day goes on after a restart.
      final later = TestApp(disk: app.disk..restart())
        ..api.answers.addAll(app.api.answers);
      await later.pump(tester, at: Routes.home);
      expect(find.textContaining('يُفتح الحساب هنا'), findsOneWidget);
    });

    testWidgets('an account used meanwhile does not open here', (tester) async {
      final app = atReception();
      await app.pump(tester, at: Routes.startPrivacy);
      await toWait(tester, app);
      app.api.answers[readPath] = (
        200,
        signInRead(state: 'verified', next: 'stopped'),
      );
      // Not asked every few seconds for a whole day.
      await poll(tester);
      expect(find.text('توقف فتح الحساب'), findsNothing);
      app.disk.clock.advanceBy(const Duration(minutes: 1));
      await poll(tester);
      expect(find.text('توقف فتح الحساب'), findsOneWidget);
      expect(app.session, SessionState.guest);
      final kept = await tester.runAsync(
        () => app.container.read(storeProvider).meta('sign_in'),
      );
      expect(kept, isEmpty);
      await press(tester, 'أثبت رقمك من واتساب');
      expect(find.text('أعطني الرمز'), findsOneWidget);
    });

    testWidgets('an identity paper goes on after a refusal', (tester) async {
      final app = atReception();
      await app.pump(tester, at: Routes.startPrivacy);
      await toWait(tester, app);
      void stopped({String? identity}) => app.api.answers[readPath] = (
        200,
        signInRead(state: 'verified', next: 'stopped', identity: identity),
      );
      stopped();
      app.disk.clock.advanceBy(const Duration(minutes: 1));
      await poll(tester);
      expect(find.textContaining('قبل أربعة أسابيع'), findsOneWidget);

      stopped(identity: 'waiting');
      await press(tester, 'أظهر رمز الاستقبال');
      await poll(tester);
      expect(find.text('أرِ الاستقبال هويتك وهذا الرمز'), findsOneWidget);
      // Back is to what was said, not to a birth year.
      await tester.tap(find.bySemanticsLabel('رجوع'));
      await tester.pumpAndSettle();
      expect(find.text('توقف فتح الحساب'), findsOneWidget);
      await press(tester, 'أظهر رمز الاستقبال');
      stopped(identity: 'expired');
      await poll(tester);
      expect(find.text('رمز جديد'), findsOneWidget);
      app.api.answers[readPath] = (
        200,
        signInRead(
          state: 'verified',
          next: 'waiting',
          opensAt: '2026-12-16T08:00:00.000Z',
        ),
      );
      await poll(tester);
      expect(find.textContaining('يُفتح الحساب هنا'), findsOneWidget);
    });

    testWidgets('a day that passed unused says so', (tester) async {
      final app = atReception();
      await app.pump(tester, at: Routes.startPrivacy);
      await toWait(tester, app);
      app.api.answers[readPath] = (200, signInRead(state: 'expired'));
      app.disk.clock.advanceBy(const Duration(hours: 30));
      await poll(tester);
      expect(find.text('انتهت المدة'), findsOneWidget);
    });

    testWidgets('a third wrong year leaves only reception', (tester) async {
      final app = asking();
      await app.pump(tester, at: Routes.startPrivacy);
      await toCode(tester, app);
      await poll(tester);
      app.api.answers['$readPath/birth-year'] = (
        409,
        refusal('year_wrong', {'attemptsLeft': 0}),
      );
      await type(tester, 'سنة الميلاد', '1979');
      await press(tester, 'متابعة');
      expect(find.text('يلزم أن تمرّ بالاستقبال'), findsOneWidget);
      expect(app.session, SessionState.guest);
    });

    testWidgets('a privacy text that changed is read again', (tester) async {
      final app = proving(start: (409, refusal('privacy_changed')));
      await app.pump(tester, at: Routes.startPrivacy);
      await toCode(tester, app);
      expect(find.text('خصوصيتك'), findsOneWidget);
      expect(app.container.read(signInProvider.notifier).agreed, 1);
    });
  });

  group('what is open to whom', () {
    testWidgets('nobody: the welcome in front of an account', (tester) async {
      for (final at in [Routes.home, Routes.family, Routes.file]) {
        final app = guestApp();
        await app.pump(tester, at: at);
        expect(find.text('ابدأ برقم هاتفك'), findsOneWidget, reason: at);
        expect(find.byType(ShifaTabBar), findsNothing);
      }
    });

    testWidgets('an account with no holder: who they are', (tester) async {
      final app = newAccount();
      await app.pump(tester, at: Routes.appointments);
      expect(find.text('عرّفنا بنفسك'), findsOneWidget);

      app.api.answers['POST $personsPath'] = (201, reemPerson);
      app.api.answers['PUT $personsPath/self'] = (200, reemPerson);
      await type(tester, 'الاسم الكامل', 'ريم أحمد العلي');
      await press(tester, 'أنثى');
      await type(tester, 'تاريخ الميلاد', '14/03/1992');
      app.api.answers['GET $personsPath'] = (200, familyList([reemPerson]));
      await press(tester, 'متابعة');
      expect(find.text('وجدنا ملفين على رقمك'), findsOneWidget);
      await press(tester, 'ليس الآن');
      expect(find.text('تقفل ملفك الطبي ببصمتك؟'), findsOneWidget);
      await press(tester, 'ليس الآن');
      expect(find.byType(ShifaTabBar), findsOneWidget);
    });

    testWidgets('an account being deleted: only its restoring', (tester) async {
      final app = signedInApp(
        session: accountSession(deletesOn: '2026-12-29T08:00:00.000Z'),
      )..api.answers[personsPath] = (403, refusal('being_deleted'));
      await app.pump(tester, at: Routes.appointments);
      expect(find.text('حسابك قيد الحذف'), findsOneWidget);
      app.api.answers['/patient/account/restore'] = (200, accountSession());
      app.api.answers[personsPath] = (200, familyList());
      await press(tester, 'استعد حسابي');
      expect(app.session, SessionState.open);
      expect(find.byType(ShifaTabBar), findsOneWidget);
    });

    testWidgets('a new privacy text is asked for once', (tester) async {
      final app = signedInApp(session: accountSession(current: 2))
        ..api.answers[privacyPath] = (200, privacyText(version: 2));
      await app.pump(tester);
      expect(find.text('تغيّر نص الخصوصية'), findsOneWidget);
      await press(tester, 'ليس الآن');
      expect(find.byType(ShifaTabBar), findsOneWidget);
      await tester.runAsync(
        app.container.read(accountProvider.notifier).refresh,
      );
      await TestApp.settleScreen(tester);
      expect(find.text('تغيّر نص الخصوصية'), findsNothing);
    });
  });

  group('the family', () {
    testWidgets('a chart opens after the year only', (tester) async {
      final app = linking((201, chartLink()));
      await app.pump(tester, at: Routes.chart(chartId));
      await type(tester, 'سنة ميلاد سلمى', '2018');
      await press(tester, 'اربط الملف');
      final sent = app.api.sent('POST', '$foundPath/$chartId/link');
      expect(sent['personId'], salma);
      expect(sent['birthYear'], 2018);
      expect(find.text('ارتبط ملف سلمى'), findsOneWidget);
    });

    testWidgets('a removed link takes its papers off the phone', (
      tester,
    ) async {
      final app = signedInApp();
      await app.pump(tester, at: Routes.person(salma));
      final store = app.container.read(storeProvider);
      const linkId = '03000000-0000-4000-8000-000000000005';
      final part = LinkPart(personId: salma, linkId: linkId);
      await tester.runAsync(() => store.putDoc(part, 'paper', 'p1', {'a': 1}));

      final without = {...salmaPerson, 'links': const <Object>[]};
      app.api.answers['/patient/links/$linkId'] = (204, null);
      app.api.answers['GET $personsPath'] = (
        200,
        familyList([reemPerson, without]),
      );
      await press(tester, 'إزالة');
      await press(tester, 'أزل الربط');
      final left = await tester.runAsync(() => store.doc(part, 'paper', 'p1'));
      expect(left, isNull);
      expect(find.text('لا ملف مرتبط بعد'), findsOneWidget);
    });

    testWidgets('what is kept is shown at a cold start with no connection', (
      tester,
    ) async {
      final app = signedInApp();
      await app.pump(tester, at: Routes.family);
      expect(find.text('سلمى خالد العمر'), findsOneWidget);
      final later = TestApp(disk: app.disk..restart(), signedIn: true)
        ..api.offline = true;
      await later.pump(tester, at: Routes.family);
      expect(find.text('سلمى خالد العمر'), findsOneWidget);
    });
  });
}
