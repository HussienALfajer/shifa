// The frame of the app (spec A-11b, criteria 33, 34, 36, 57): five tabs, the
// inbox under the bell, and the screens in front of the app.
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/file_lock.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/appointments/saved_appointment.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/shots.dart';
import '../support/store.dart';

const tabs = ['الرئيسية', 'مواعيدي', 'بحث', 'ملفي', 'حسابي'];

Finder title(String text) =>
    find.descendant(of: find.byType(ShifaAppBar), matching: find.text(text));

/// The word of a tab in the bar.
Finder tab(String text) =>
    find.descendant(of: find.byType(ShifaTabBar), matching: find.text(text));

/// Keeps one appointment for tomorrow; its people are not real.
Future<void> keepAppointment(WidgetTester tester, TestApp app) =>
    tester.runAsync(
      () => app.container
          .read(storeProvider)
          .putDoc(
            linkA1,
            SavedAppointment.kind,
            'a1',
            SavedAppointment(
              id: 'a1',
              startsAt: DateTime.utc(2026, 12, 21, 7, 15),
              person: 'صاحب الموعد',
              doctor: 'الطبيب · طب عام',
              place: 'العيادة · الفرع',
              status: SavedAppointmentStatus.toConfirm,
            ).toJson(),
          ),
    );

void main() {
  group('the tabs', () {
    testWidgets('are five, in order, right to left, the first one open', (
      tester,
    ) async {
      await signedInApp().pump(tester);
      expect(title('مرحبًا ريم'), findsOneWidget);
      var before = double.infinity;
      for (final name in tabs) {
        final x = tester.getCenter(tab(name)).dx;
        expect(x, lessThan(before), reason: name);
        before = x;
      }
    });

    testWidgets('each opens under its name, the home with a greeting', (
      tester,
    ) async {
      await signedInApp().pump(tester);
      for (final name in tabs) {
        await tester.tap(tab(name));
        await tester.pumpAndSettle();
        final called = switch (name) {
          'الرئيسية' => 'مرحبًا ريم',
          'ملفي' => 'ملفي الطبي',
          _ => name,
        };
        expect(title(called), findsOneWidget);
      }
    });

    testWidgets('keep their place; pressing the open one goes to its start', (
      tester,
    ) async {
      await signedInApp().pump(tester);
      await tester.tap(tab('حسابي'));
      await tester.pumpAndSettle();
      await press(tester, 'عن التطبيق');
      await tester.tap(tab('بحث'));
      await tester.pumpAndSettle();
      await tester.tap(tab('حسابي'));
      await tester.pumpAndSettle();
      expect(title('عن التطبيق'), findsOneWidget);
      await tester.tap(tab('حسابي'));
      await tester.pumpAndSettle();
      expect(title('حسابي'), findsOneWidget);
    });

    testWidgets("Android's back goes home first, then leaves", (tester) async {
      await signedInApp().pump(tester);
      await tester.tap(tab('ملفي'));
      await tester.pumpAndSettle();
      expect(await tester.binding.handlePopRoute(), isTrue);
      await tester.pumpAndSettle();
      expect(title('مرحبًا ريم'), findsOneWidget);
    });

    testWidgets('the inbox is under the bell', (tester) async {
      await signedInApp().pump(tester);
      await tester.tap(find.bySemanticsLabel('افتح الإشعارات'));
      await tester.pumpAndSettle();
      expect(title('الإشعارات'), findsOneWidget);
      await tester.tap(find.bySemanticsLabel('رجوع'));
      await tester.pumpAndSettle();
      expect(title('مرحبًا ريم'), findsOneWidget);
    });

    testWidgets('the band of no connection comes and goes', (tester) async {
      final app = signedInApp();
      await app.pump(tester);
      expect(find.byType(ShifaOfflineBand), findsNothing);
      app.network.joined(false);
      await tester.pump();
      await tester.pump();
      expect(find.byType(ShifaOfflineBand), findsOneWidget);
      app.network.joined(true);
      await TestApp.settleScreen(tester);
      expect(find.byType(ShifaOfflineBand), findsNothing);
      expect(app.container.read(onlineProvider), isTrue);
    });
  });

  group('too old', () {
    TestApp old({FakePhone? phone, int? minSdk}) => TestApp(phone: phone)
      ..api.answers[configPath] = (200, {'oldest': '2.0.0', 'minSdk': ?minSdk});

    testWidgets('it says so and still shows the kept appointments', (
      tester,
    ) async {
      final app = old();
      await app.pump(tester, at: Routes.file);
      expect(find.text('حدّث التطبيق'), findsOneWidget);
      expect(find.byType(ShifaTabBar), findsNothing);
      await keepAppointment(tester, app);

      await tester.tap(find.text('افتح مواعيدي المحفوظة'));
      await TestApp.settleScreen(tester);
      expect(title('مواعيدي المحفوظة'), findsOneWidget);
      expect(find.byType(ShifaAppointmentCard), findsOneWidget);
      expect(find.text('صاحب الموعد'), findsOneWidget);
      // Nothing can be confirmed from here.
      expect(find.text('أكّد حضورك'), findsNothing);
      expect(find.textContaining('كما كانت يوم'), findsOneWidget);
      expect(find.textContaining('20/12/2026'), findsOneWidget);

      await tester.tap(find.bySemanticsLabel('رجوع'));
      await tester.pumpAndSettle();
      expect(find.text('حدّث الآن'), findsOneWidget);
    });

    testWidgets('with nothing kept, the list says so', (tester) async {
      await old().pump(tester);
      await tester.tap(find.text('افتح مواعيدي المحفوظة'));
      await TestApp.settleScreen(tester);
      expect(find.text('لا مواعيد محفوظة'), findsOneWidget);
    });

    testWidgets('it opens the app store, or our site without one', (
      tester,
    ) async {
      final app = old();
      await app.pump(tester);
      await tester.tap(find.text('حدّث الآن'));
      app.phone.hasStore = false;
      await tester.pump();
      await tester.tap(find.text('حدّث الآن'));
      await tester.pump();
      expect(app.phone.opened, ['store', 'https://site.example.invalid/app']);
    });

    testWidgets('a phone that cannot run the new one goes to the site', (
      tester,
    ) async {
      final app = old(phone: FakePhone(sdk: 24), minSdk: 26);
      await app.pump(tester);
      expect(find.text('هاتفك لا يشغّل هذه النسخة'), findsOneWidget);
      await tester.tap(find.text('افتح الموقع'));
      await tester.pump();
      expect(app.phone.opened, ['https://site.example.invalid/app']);
    });
  });

  testWidgets('maintenance says until when, and opens when it is over', (
    tester,
  ) async {
    final app = signedInApp()
      ..api.answers[configPath] = (
        200,
        {'maintenanceUntil': '2026-12-20T09:30:00Z'},
      );
    await app.pump(tester, at: Routes.search);
    expect(find.text('نعود بعد قليل'), findsOneWidget);
    expect(find.textContaining('12:30'), findsOneWidget);
    app.api.answers[configPath] = (200, const <String, Object?>{});
    await tester.tap(find.text('أعد المحاولة'));
    await TestApp.settleScreen(tester);
    expect(title('بحث'), findsOneWidget, reason: 'where the patient was going');
  });

  testWidgets('a session that is over leads to the home, signed out', (
    tester,
  ) async {
    final app = signedInApp();
    await app.pump(tester, at: Routes.file);
    app.api.answers[sessionPath] = (401, refusal('session_expired'));
    app.container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
    expect(find.text('ادخل من جديد'), findsOneWidget);
    expect(find.textContaining('90'), findsOneWidget);
    app.api.answers.clear();
    await tester.tap(find.text('ادخل برقم هاتفك'));
    await TestApp.settleScreen(tester);
    expect(find.text('ابدأ برقم هاتفك'), findsOneWidget);
    expect(find.byType(ShifaTabBar), findsNothing);
  });

  testWidgets('a store that does not open can be tried again', (tester) async {
    final app = signedInApp();
    app.disk.keys.unreadable = true;
    await app.pump(tester);
    expect(find.text('حدث خطأ'), findsOneWidget);
    app.disk.keys.unreadable = false;
    await tester.tap(find.text('أعد المحاولة'));
    await TestApp.settleScreen(tester);
    expect(title('مرحبًا ريم'), findsOneWidget);
  });

  testWidgets('an address nobody knows leads home', (tester) async {
    await signedInApp().pump(tester, at: '/from-a-newer-app');
    expect(find.text('لم نجد هذه الصفحة'), findsOneWidget);
    await tester.tap(find.text('إلى الرئيسية'));
    await tester.pumpAndSettle();
    expect(title('مرحبًا ريم'), findsOneWidget);
  });

  testWidgets('five minutes behind another app lock the file', (tester) async {
    final app = signedInApp();
    await app.pump(tester);
    app.container.read(fileLockProvider.notifier).unlock();
    void go(AppLifecycleState state) =>
        tester.binding.handleAppLifecycleStateChanged(state);
    go(AppLifecycleState.inactive);
    go(AppLifecycleState.hidden);
    go(AppLifecycleState.paused);
    app.disk.clock.advanceBy(const Duration(minutes: 5));
    go(AppLifecycleState.hidden);
    go(AppLifecycleState.inactive);
    go(AppLifecycleState.resumed);
    expect(app.container.read(fileLockProvider), isTrue);
    await TestApp.settleScreen(tester);
  });

  group('about', () {
    testWidgets('names the version and whom to call', (tester) async {
      final app = signedInApp()
        ..api.answers[configPath] = (200, {'supportPhone': '000'});
      await app.pump(tester, at: Routes.about);
      expect(find.textContaining('1.0.0'), findsOneWidget);
      await tester.tap(find.text('اتصل بنا'));
      expect(app.phone.opened, ['tel:000']);
    });

    testWidgets('the licences credit the Solar icons and open', (tester) async {
      LicenseRegistry.reset();
      registerShifaLicences();
      await signedInApp().pump(tester, at: Routes.licences);
      expect(find.text('Solar Icons'), findsOneWidget);
      expect(find.textContaining('CC BY 4.0'), findsOneWidget);
      await tester.tap(find.text('Solar Icons'));
      await TestApp.settleScreen(tester);
      expect(title('Solar icons'), findsOneWidget);
      expect(find.textContaining('creativecommons.org'), findsOneWidget);
    });
  });
}
