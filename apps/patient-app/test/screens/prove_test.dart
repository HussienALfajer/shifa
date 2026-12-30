// «أثبت رقمي»: a number that only a clinic confirmed, proven from the phone
// itself (ADR-0069). From the plan it is in `plan_test.dart`.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/devices.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/doctor_answers.dart';
import '../support/file_answers.dart';
import '../support/settings_answers.dart';
import '../support/shots.dart';
import '../support/store.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

void main() {
  Future<TestApp> asking(WidgetTester tester) async {
    final app = unproven(settingsApp());
    await app.pump(tester, at: Routes.account);
    await press(tester, 'رقم هاتفي');
    // Another number would be refused: the way there is shown instead.
    expect(find.text('الرقم الجديد'), findsNothing);
    await press(tester, 'أثبت رقمي');
    expect(find.text(phoneText('+963 ••• 123')), findsOneWidget);
    return app;
  }

  testWidgets('a number is proven here, and may then be changed', (
    tester,
  ) async {
    final app = await asking(tester);
    await press(tester, 'أعطني الرمز');
    // Reception has said its word already.
    expect(find.text('ليس عندي واتساب'), findsNothing);
    proveNumber(app);
    await pass(tester, const Duration(seconds: 3));
    expect(find.textContaining('تأكدنا أن الرقم معك'), findsOneWidget);
    expect(find.text('الرقم الجديد'), findsOneWidget);
    expect(app.container.read(accountProvider).value!.inOneClinic, isFalse);
  });

  testWidgets('what was read of one clinic is asked for again', (tester) async {
    final app = await asking(tester);
    int asked(String path) => app.api.requests
        .where((request) => request.method == 'GET' && request.uri.path == path)
        .length;
    // Opened before: whom the health answers go to, and the phones.
    app.container
      ..listen(healthProvider(reem), (_, _) {})
      ..listen(devicesProvider, (_, _) {});
    await press(tester, 'أعطني الرمز');
    final paths = [
      sessionPath,
      homePath,
      appointmentsPath,
      personsPath,
      papersPath,
      inboxPath,
      devicesPath,
      healthPath,
    ];
    final before = {for (final path in paths) path: asked(path)};
    proveNumber(app);
    await pass(tester, const Duration(seconds: 3));
    for (final path in paths) {
      expect(asked(path), greaterThan(before[path]!), reason: path);
    }
  });

  group('when Android stopped the app behind WhatsApp', () {
    Future<PhoneStore> stopped(WidgetTester tester) async {
      final disk = PhoneStore(now: wednesday);
      final app = unproven(visitsApp(disk: disk));
      await app.pump(tester, at: Routes.phoneProof);
      await press(tester, 'أعطني الرمز');
      return disk..restart();
    }

    testWidgets('the message that arrived opens the account at the start', (
      tester,
    ) async {
      final app = unproven(visitsApp(disk: await stopped(tester)));
      app.api.answers['$sessionProofPath/$proofId'] = (
        200,
        sessionProof('verified'),
      );
      await app.pump(tester);
      Iterable<Object?> reads(String path) =>
          app.api.requests.where((request) => request.uri.path == path);
      expect(reads('$sessionProofPath/$proofId'), hasLength(1));
      // The account was asked again after it, as everything else.
      expect(reads(sessionPath).length, greaterThan(1));
      expect(reads(homePath).length, greaterThan(1));
    });

    testWidgets('the page goes on with the same code', (tester) async {
      final app = unproven(visitsApp(disk: await stopped(tester)));
      await app.pump(tester, at: Routes.phoneProof);
      expect(find.textContaining('K7M4PX'), findsWidgets);
      expect(
        app.api.requests.where((request) => request.method == 'POST'),
        isEmpty,
      );
      proveNumber(app);
      await pass(tester, const Duration(seconds: 3));
      expect(app.container.read(accountProvider).value!.inOneClinic, isFalse);
    });

    testWidgets('back leaves the page, and the code waits for the way in', (
      tester,
    ) async {
      final app = unproven(visitsApp());
      await app.pump(tester);
      await press(tester, 'أثبت رقمي');
      await press(tester, 'أعطني الرمز');
      await tester.tap(find.bySemanticsLabel('رجوع').first);
      await TestApp.settleScreen(tester);
      expect(find.textContaining('ترى هنا عيادة واحدة فقط'), findsOneWidget);
      // The message was sent, and the patient comes back from WhatsApp.
      proveNumber(app);
      app.container.read(resumedProvider.notifier).returned();
      await TestApp.settleScreen(tester);
      expect(find.textContaining('ترى هنا عيادة واحدة فقط'), findsNothing);
    });

    testWidgets('a code that is over is not shown again', (tester) async {
      final disk = await stopped(tester);
      disk.clock.advanceBy(const Duration(minutes: 11));
      final app = unproven(visitsApp(disk: disk));
      app.api.answers['$sessionProofPath/$proofId'] = (
        200,
        sessionProof('expired'),
      );
      await app.pump(tester, at: Routes.phoneProof);
      expect(find.text('أعطني الرمز'), findsOneWidget);
    });
  });

  testWidgets('a number proven already goes on without a code', (tester) async {
    final app = await asking(tester);
    proveNumber(app);
    app.api.answers[sessionProofPath] = refused('conflict');
    await press(tester, 'أعطني الرمز');
    expect(find.textContaining('تأكدنا أن الرقم معك'), findsOneWidget);
    expect(find.text('الرقم الجديد'), findsOneWidget);
  });

  testWidgets('the page waits, and says when another number sent it', (
    tester,
  ) async {
    final app = await asking(tester);
    await press(tester, 'أعطني الرمز');
    await pass(tester, const Duration(seconds: 3));
    expect(find.text('أثبت رقم هاتفك'), findsOneWidget);
    app.api.answers['$sessionProofPath/$proofId'] = (
      200,
      sessionProof('wrong_sender'),
    );
    await pass(tester, const Duration(seconds: 3));
    expect(find.text('وصلت الرسالة من رقم آخر'), findsOneWidget);
    expect(find.textContaining(phoneText('+963 ••• 123')), findsOneWidget);
    expect(find.text('غيّر الرقم'), findsNothing);
    app.api.answers['$sessionProofPath/$proofId'] = (404, refusal('not_found'));
    await pass(tester, const Duration(seconds: 3));
    expect(find.text('انتهت مدة الرمز'), findsOneWidget);
    expect(find.text('رمز جديد'), findsOneWidget);
  });

  for (final (code, status, title) in [
    ('too_many', 429, 'جرّب بعد قليل'),
    ('verification_down', 503, 'التحقق بواتساب متوقف الآن'),
  ]) {
    testWidgets('no code: $code, and no way at reception', (tester) async {
      final app = await asking(tester);
      app.api.answers[sessionProofPath] = (status, refusal(code));
      await press(tester, 'أعطني الرمز');
      expect(find.text(title), findsOneWidget);
      expect(find.textContaining('استقبال'), findsNothing);
    });
  }

  testWidgets('without WhatsApp to open, the whole message is said', (
    tester,
  ) async {
    final app = await asking(tester);
    app.phone.opensLinks = false;
    await press(tester, 'أعطني الرمز');
    await press(tester, 'افتح واتساب وأرسل');
    expect(
      find.textContaining('هذا النص كاملًا: «رمز التحقق في شفاء:'),
      findsOneWidget,
    );
  });

  testWidgets('the way there is named when something else is refused', (
    tester,
  ) async {
    // The app does not know yet that a clinic alone confirmed it.
    final app = settingsApp();
    app.api.answers['POST $phoneChangePath'] = refused('phone_unproven');
    await app.pump(tester, at: Routes.phone);
    await type(tester, 'الرقم الجديد', '0930000456');
    await press(tester, 'أعطني الرمز');
    expect(find.textContaining('أن تثبت أولًا أن رقمك معك'), findsOneWidget);
  });
}
