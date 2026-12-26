// «حسابي», the inbox and the way out (spec A-11b, criteria 2, 5, 28, 30, 31,
// 42, 43, 51, 58, 62).
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/data/devices/devices.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/settings_answers.dart';
import '../support/shots.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

Finder dots() => find.bySemanticsLabel('غير مقروءة');

const ({bool allowed, ChannelLevel channel}) _all = (
  allowed: true,
  channel: ChannelLevel.high,
);

void main() {
  group('the inbox', () {
    testWidgets('groups its lines, and a press reads one and opens it', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final app = settingsApp();
      await app.pump(tester, at: Routes.inbox);
      expect(find.text('اليوم'), findsOneWidget);
      expect(find.text('أقدم'), findsOneWidget);
      expect(find.text('اقترب دور ريم'), findsOneWidget);
      expect(find.textContaining('وصل أيضًا على واتساب'), findsOneWidget);
      expect(find.text('ورقة جديدة من العيادة'), findsOneWidget);
      app.api.answers[turnPath] = (200, turnNow());
      await press(tester, 'اقترب دور ريم');
      expect(app.api.sent('POST', inboxReadPath)['ids'], [messageOf(1)]);
      expect(asked(app, 'GET', turnPath), greaterThan(0));
      semantics.dispose();
    });

    testWidgets('«اقرأ الكل» reads everything', (tester) async {
      final app = settingsApp();
      await app.pump(tester, at: Routes.inbox);
      app.api.answers[inboxPath] = (200, inboxPage(inboxLines(read: true)));
      await press(tester, 'اقرأ الكل');
      expect(app.api.sent('POST', inboxReadPath)['all'], isTrue);
      expect(find.text('اقرأ الكل'), findsNothing);
    });

    testWidgets('goes on to older pages', (tester) async {
      final app = settingsApp();
      app.api.answers[inboxPath] = (
        200,
        inboxPage(inboxLines(), next: 'next-one'),
      );
      app.api.answers['$inboxPath?cursor=next-one'] = (
        200,
        inboxPage([inboxLine(20, 'cancelled', at: '2026-11-02T09:00:00.000Z')]),
      );
      await app.pump(tester, at: Routes.inbox);
      await press(tester, 'اعرض الأقدم');
      expect(find.text('أُلغي موعد ريم'), findsOneWidget);
      expect(find.text('اعرض الأقدم'), findsNothing);
    });

    testWidgets('leaves out an event of a newer server', (tester) async {
      final app = settingsApp(
        inbox: [inboxLine(30, 'something_new'), ...inboxLines()],
      );
      await app.pump(tester, at: Routes.inbox);
      expect(find.text('اقترب دور ريم'), findsOneWidget);
    });

    testWidgets('stays readable without a connection', (tester) async {
      final first = settingsApp();
      await first.pump(tester, at: Routes.inbox);
      await line(tester, first, on: false);
      expect(find.text('اقترب دور ريم'), findsOneWidget);
      expect(find.byType(ShifaOfflineBand), findsOneWidget);
    });
  });

  group('what this phone tells the server', () {
    testWidgets('is whole, at the first opening', (tester) async {
      final app = settingsApp()..phone.batteryUse = BatteryUse.restricted;
      await app.pump(tester);
      expect(app.api.sent('PUT', thisDevicePath), {
        'pushToken': app.push.token,
        'permission': 'granted',
        'channel': 'high',
        'battery': 'restricted',
        'brand': 'google',
        'model': 'Phone A1',
        'sdk': 34,
        'appVersion': '1.0.0',
        'liveTurn': true,
        'leaveNow': true,
      });
    });

    testWidgets('is told again with a new address', (tester) async {
      final app = settingsApp();
      await app.pump(tester);
      app.push.move('push-${'U' * 20}');
      await TestApp.settleScreen(tester);
      expect(
        app.api.sent('PUT', thisDevicePath)['pushToken'],
        'push-${'U' * 20}',
      );
    });

    testWidgets('is nothing for a guest', (tester) async {
      final app = guestApp();
      await app.pump(tester);
      expect(asked(app, 'PUT', thisDevicePath), 0);
      expect(app.container.read(thisPhoneProvider).known, isFalse);
    });
  });

  group('notifications', () {
    testWidgets('«جرّب» sends one and asks whether it showed', (tester) async {
      final app = settingsApp();
      await app.pump(tester, at: Routes.notices);
      expect(find.text('الإشعارات تعمل'), findsOneWidget);
      expect(find.textContaining('أمس'), findsOneWidget);
      await press(tester, 'جرّب إشعارًا الآن');
      expect(asked(app, 'POST', testPath), 1);
      expect(find.text('هل ظهر على هاتفك؟'), findsOneWidget);
      await press(tester, 'لم يظهر');
      expect(find.text('دليل البطارية'), findsOneWidget);
    });

    testWidgets('turned off, the way leads to the settings and back', (
      tester,
    ) async {
      final app = settingsApp()
        ..tray.allows = (allowed: true, channel: ChannelLevel.off);
      await app.pump(tester, at: Routes.notices);
      expect(find.text('الإشعارات مغلقة'), findsOneWidget);
      await press(tester, 'افتح إعدادات الهاتف');
      expect(app.phone.opened, ['notice-settings']);
      app.tray.allows = _all;
      const [
        AppLifecycleState.inactive,
        AppLifecycleState.hidden,
        AppLifecycleState.inactive,
        AppLifecycleState.resumed,
      ].forEach(tester.binding.handleAppLifecycleStateChanged);
      await TestApp.settleScreen(tester);
      expect(find.text('الإشعارات تعمل'), findsOneWidget);
    });

    testWidgets('a phone that push does not reach says so', (tester) async {
      final app = settingsApp()..push.token = null;
      await app.pump(tester, at: Routes.notices);
      expect(find.text('لا تصل الإشعارات إلى هذا الهاتف'), findsOneWidget);
      expect(app.api.sent('PUT', thisDevicePath)['pushToken'], isNull);
    });

    testWidgets('the battery guide opens at the phone’s maker', (tester) async {
      final app = settingsApp()..phone.brand = 'Redmi';
      await app.pump(tester, at: Routes.battery);
      expect(find.textContaining('التشغيل التلقائي'), findsOneWidget);
      await press(tester, 'Samsung');
      expect(find.textContaining('وضع السكون'), findsOneWidget);
      await press(tester, 'افتح إعدادات التطبيق');
      expect(app.phone.opened, ['settings']);
    });
  });

  group('the devices', () {
    testWidgets('one is ended from here', (tester) async {
      final app = settingsApp();
      await app.pump(tester, at: Routes.devices);
      expect(find.text('هذا الهاتف'), findsOneWidget);
      await press(tester, 'أخرجه');
      expect(find.textContaining('تُمحى أوراقك منه'), findsOneWidget);
      app.api.answers[devicesPath] = (200, devicesList(other: false));
      await press(tester, 'أخرجه');
      expect(asked(app, 'DELETE', '$devicesPath/$xiaomi'), 1);
      expect(find.text('أخرجه'), findsNothing);
      expect(find.textContaining('من حسابك'), findsOneWidget);
    });

    testWidgets('ended from another, this phone erases what it kept', (
      tester,
    ) async {
      final app = settingsApp();
      await app.pump(tester);
      final before = app.disk.keys.key;
      app.api.answers[homePath] = (401, refusal('session_ended'));
      app.container.read(accountProvider.notifier).refresh().ignore();
      app.api.answers[sessionPath] = (401, refusal('session_ended'));
      await line(tester, app, on: false);
      await line(tester, app, on: true);
      expect(find.text('خرج هذا الهاتف من حسابك'), findsOneWidget);
      expect(app.disk.session.kept, isNull);
      expect(app.disk.keys.key, isNot(before), reason: 'a new empty store');
      expect(app.push.forgotten, 1);
    });
  });

  group('the lock', () {
    testWidgets('is taken off only by whoever opens the phone', (tester) async {
      final app = settingsApp();
      await app.pump(tester, at: Routes.lock);
      await press(tester, 'اطلب بصمتي أو قفل هاتفي');
      expect(app.container.read(fileLockSettingProvider), isTrue);
      app.lock.opens = false;
      await press(tester, 'اطلب بصمتي أو قفل هاتفي');
      expect(app.lock.asked, 2);
      expect(app.container.read(fileLockSettingProvider), isTrue);
    });

    testWidgets('needs a lock on the phone', (tester) async {
      final app = settingsApp()..lock.there = false;
      await app.pump(tester, at: Routes.lock);
      expect(find.text('هاتفك بلا قفل'), findsOneWidget);
      await press(tester, 'اطلب بصمتي أو قفل هاتفي');
      expect(app.lock.asked, 0);
    });
  });

  testWidgets('the look is kept on the phone', (tester) async {
    final app = settingsApp();
    await app.pump(tester, at: Routes.look);
    await press(tester, 'داكن');
    final theme = tester.widget<ShifaTheme>(find.byType(ShifaTheme));
    expect(theme.data.colors.bgApp, ShifaThemeData.dark().colors.bgApp);
  });

  group('another number', () {
    Future<TestApp> asking(WidgetTester tester) async {
      final app = settingsApp();
      await app.pump(tester, at: Routes.account);
      await press(tester, 'رقم هاتفي');
      await type(tester, 'الرقم الجديد', '0930000456');
      await press(tester, 'أعطني الرمز');
      return app;
    }

    testWidgets('moves the account once it is proven', (tester) async {
      final app = await asking(tester);
      expect(app.api.sent('POST', phoneChangePath), {'phone': '+963930000456'});
      expect(find.text('أثبت رقم هاتفك'), findsOneWidget);
      expect(find.text('ليس عندي واتساب'), findsNothing);
      app.api.answers['$phoneChangePath/$proofId'] = (
        200,
        phoneMove(state: 'verified', moved: true, masked: '+963 ••• 456'),
      );
      await pass(tester, const Duration(seconds: 3));
      expect(find.textContaining('صار حسابك على'), findsOneWidget);
      expect(
        await tester.runAsync(
          () => app.container.read(ownPhoneProvider.future),
        ),
        '+963930000456',
      );
    });

    testWidgets('of another account is taken only by saying so', (
      tester,
    ) async {
      final app = await asking(tester);
      app.api.answers['$phoneChangePath/$proofId'] = refused('phone_in_use');
      await pass(tester, const Duration(seconds: 3));
      expect(find.textContaining('حساب آخر'), findsWidgets);
      app.api.answers['POST $phoneChangePath/$proofId/take'] = (
        200,
        phoneMove(state: 'verified', moved: true, masked: '+963 ••• 456'),
      );
      await press(tester, 'الرقم صار لي');
      expect(find.textContaining('صار حسابك على'), findsOneWidget);
    });
  });

  testWidgets('a phone that a clinic alone confirmed is told how to go on', (
    tester,
  ) async {
    final app = settingsApp();
    app.api.answers['POST $phoneChangePath'] = refused('phone_unproven');
    await app.pump(tester, at: Routes.phone);
    await type(tester, 'الرقم الجديد', '0930000456');
    await press(tester, 'أعطني الرمز');
    // Only who has WhatsApp is sent out: the others would wait a day again.
    expect(
      find.textContaining('إن كان واتساب يعمل على رقمك فسجّل الخروج'),
      findsOneWidget,
    );
    expect(find.textContaining('وإلا فلا تسجّل الخروج'), findsOneWidget);
  });

  group('deleting the account', () {
    Future<TestApp> proven(WidgetTester tester, {int upcoming = 4}) async {
      final app = settingsApp(upcoming: upcoming);
      await app.pump(tester, at: Routes.delete);
      return app;
    }

    void prove(TestApp app) => app.api.answers['$deletionPath/proof/$proofId'] =
        (200, {'state': 'verified', 'expiresAt': '2026-12-23T08:10:00.000Z'});

    testWidgets('asks of the appointments, proves the number, then goes', (
      tester,
    ) async {
      final app = await proven(tester);
      expect(find.textContaining('14 يومًا'), findsOneWidget);
      await press(tester, 'متابعة');
      expect(find.textContaining('4 مواعيد قادمة'), findsOneWidget);
      await press(tester, 'ألغِ ما يمكن إلغاؤه');
      await press(tester, 'أكّد برمز واتساب واحذف');
      expect(find.text('أثبت رقم هاتفك'), findsOneWidget);
      expect(asked(app, 'POST', deletionPath), 0);
      prove(app);
      await pass(tester, const Duration(seconds: 3));
      expect(asked(app, 'POST', deletionPath), 0, reason: 'one last press');
      await press(tester, 'احذف حسابي الآن');
      final sent = app.api.sent('POST', deletionPath);
      expect(sent['appointments'], 'cancel');
      expect(sent['proofId'], proofId);
      expect(find.textContaining('6/1/2027'), findsOneWidget);
      expect(app.disk.session.kept, isNull);
      expect(app.tray.notices, isEmpty);
      await press(tester, 'حسنًا');
      expect(find.text('ابدأ برقم هاتفك'), findsOneWidget);
    });

    testWidgets('without appointments nothing is asked of them', (
      tester,
    ) async {
      await proven(tester, upcoming: 0);
      await press(tester, 'أكّد برمز واتساب واحذف');
      expect(find.text('أثبت رقم هاتفك'), findsOneWidget);
    });

    testWidgets('says that it counts one clinic’s appointments alone', (
      tester,
    ) async {
      final app = settingsApp(inOneClinic: true);
      await app.pump(tester, at: Routes.delete);
      await press(tester, 'متابعة');
      expect(find.textContaining('في غيرها تبقى محجوزة'), findsOneWidget);
    });

    testWidgets('a proof that is too old is made anew', (tester) async {
      final app = await proven(tester, upcoming: 0);
      await press(tester, 'أكّد برمز واتساب واحذف');
      prove(app);
      await pass(tester, const Duration(seconds: 3));
      app.api.answers['POST $deletionPath'] = refused('proof_needed');
      await press(tester, 'احذف حسابي الآن');
      expect(find.text('انتهت مدة الرمز'), findsOneWidget);
      expect(app.disk.session.kept, isNotNull);
    });
  });

  testWidgets('signing out asks first, then erases the phone', (tester) async {
    final app = settingsApp();
    app.api.answers['DELETE $sessionPath'] = (204, null);
    await app.pump(tester, at: Routes.account);
    final before = app.disk.keys.key;
    await press(tester, 'تسجيل الخروج');
    expect(find.text('تخرج من حسابك؟'), findsOneWidget);
    await press(tester, 'اخرج');
    expect(find.text('ابدأ برقم هاتفك'), findsOneWidget);
    expect(app.disk.session.kept, isNull);
    expect(app.disk.keys.key, isNot(before));
    expect(app.push.forgotten, 1);
  });
}
