// The medical file as a patient meets it (spec A-11b, criteria 5, 21 to 25,
// 31, 41, 42, 61): what is not the clinic's exact file is not shown, and what
// a clinic took back is not left on the phone.
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/file_lock.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/store/patient_store.dart' show Json;
import 'package:patient_app/src/data/store/store_part.dart';
import 'package:patient_app/src/screens/file/paper_pages.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/doctor_answers.dart';
import '../support/file_answers.dart';
import '../support/shots.dart';
import '../support/store.dart';
import 'file_pictures_test.dart' show first, goOffline, lock, rxApp;

extension on TestApp {
  /// The files and opened papers on the phone.
  Future<List<String>> onPhone(WidgetTester tester) async =>
      (await tester.runAsync(() async {
        final store = container.read(storeProvider);
        final docs = await store.docs(openedPaperKind);
        final file = await store.file(linkA1, rx);
        return [for (final doc in docs) doc.id, if (file != null) 'file'];
      }))!;

  Future<void> back(WidgetTester tester) async {
    container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
  }
}

void main() {
  group('the list', () {
    testWidgets('is one person or everybody, by kind and by day', (
      tester,
    ) async {
      await fileApp().pump(
        tester,
        at: Routes.file,
        size: const Size(390, 2000),
      );
      // The holder's, without the daughter's.
      expect(find.byType(ShifaPaperRow), findsNWidgets(5));
      expect(find.text('الأربعاء \u206616/12/2026\u2069'), findsOneWidget);
      expect(find.text('ملغاة'), findsOneWidget);

      await first(tester, 'الكل');
      expect(find.byType(ShifaPaperRow), findsNWidgets(6));
      expect(find.textContaining('سلمى'), findsNWidgets(2));

      await press(tester, 'صور');
      expect(find.byType(ShifaPaperRow), findsOneWidget);
      expect(find.text('صورة أشعة'), findsOneWidget);
    });

    testWidgets('never asks for one kind in an address', (tester) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await press(tester, 'وصفات');
      for (final request in app.api.requests) {
        expect('${request.uri}', isNot(contains('prescription')));
      }
    });

    testWidgets('opens nothing of an adult who has not agreed', (tester) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await press(tester, 'أحمد');
      expect(find.byType(ShifaPaperRow), findsNothing);
      expect(find.text('من فتحه؟'), findsNothing);
      await press(tester, 'اطلب موافقته');
      expect(find.textContaining('أحمد'), findsWidgets);
    });

    testWidgets('keeps what a clinic that does not answer said before', (
      tester,
    ) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file, size: const Size(390, 2000));
      app.api.answers[papersPath] = (
        200,
        paperList([rxRow], unavailable: ['مركز النور']),
      );
      await app.back(tester);
      // Its picture stays; what the other clinic no longer names is gone.
      expect(find.byType(ShifaPaperRow), findsNWidgets(2));
      expect(find.text('صورة أشعة'), findsOneWidget);
    });
  });

  group('a paper', () {
    testWidgets('is drawn and kept, and read again without a connection', (
      tester,
    ) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await first(tester, 'وصفة طبية');
      expect(find.byType(PdfPages), findsOneWidget);
      expect(await app.onPhone(tester), [rx, 'file']);

      await androidBack(tester);
      await goOffline(tester, app);
      // The report and the summary of the same day.
      expect(find.text('تحتاج اتصالًا'), findsNWidgets(2));
      await first(tester, 'وصفة طبية');
      expect(find.byType(PdfPages), findsOneWidget);
    });

    testWidgets('whose bytes are not the clinic’s is neither shown nor kept', (
      tester,
    ) async {
      final app = rxApp(file: (200, pngBytes));
      await app.pump(tester, at: Routes.paper(rx));
      expect(find.text('لم تُفتح الورقة'), findsOneWidget);
      expect(find.byType(PdfPages), findsNothing);
      expect(find.byType(AddedPicture), findsNothing);
      expect(await app.onPhone(tester), isEmpty);

      app.api.answers['$papersPath/$rx/file'] = (200, pdfBytes);
      await press(tester, 'أعد التنزيل');
      expect(find.byType(PdfPages), findsOneWidget);
    });

    testWidgets('the phone cannot draw is said to be so', (tester) async {
      final app = fileApp();
      app.device.pages = 0;
      await app.pump(tester, at: Routes.paper(rx));
      expect(find.text('لم تُفتح الورقة'), findsOneWidget);
    });

    testWidgets('that was taken back is erased when it is opened', (
      tester,
    ) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await first(tester, 'وصفة طبية');
      expect(await app.onPhone(tester), [rx, 'file']);
      await androidBack(tester);

      app.api.answers['$papersPath/$rx'] = (410, refusal('withdrawn'));
      await first(tester, 'وصفة طبية');
      expect(find.text('لم تعد هذه الورقة ظاهرة'), findsOneWidget);
      expect(find.byType(PdfPages), findsNothing);
      expect(await app.onPhone(tester), isEmpty);
      await press(tester, 'اتصل بالعيادة');
      expect(app.phone.opened, ['tel:+963212123456']);
    });

    testWidgets('that was taken back goes at the next contact, unopened', (
      tester,
    ) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await first(tester, 'وصفة طبية');
      await androidBack(tester);
      app.api.answers[papersPath] = (200, paperList([reportRow]));
      await app.back(tester);
      expect(await app.onPhone(tester), isEmpty);
      expect(find.text('وصفة طبية'), findsNothing);
    });

    testWidgets('of a chart linked now is asked for at once', (tester) async {
      final app = fileApp(papers: paperList(const []));
      app.api.answers[personsPath] = (
        200,
        familyList([
          {...reemPerson, 'links': <Json>[]},
        ]),
      );
      await app.pump(tester, at: Routes.home);
      app.api.answers[papersPath] = (200, paperList([rxRow]));
      app.api.answers[personsPath] = (200, familyList([reemPerson]));
      // As the screens of the family do after they linked one.
      await tester.runAsync<void>(
        app.container.read(familyProvider.notifier).refresh,
      );
      await TestApp.settleScreen(tester);
      goTo(tester, Routes.file);
      await TestApp.settleScreen(tester);
      expect(find.text('وصفة طبية'), findsWidgets);
    });

    testWidgets('of a file that closed goes with its link', (tester) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await first(tester, 'وصفة طبية');
      app.api.answers[personsPath] = (
        200,
        familyList([
          {
            ...reemPerson,
            'links': [chartLink(file: 'closed')],
          },
        ]),
      );
      app.api.answers[papersPath] = (200, paperList(const []));
      await app.back(tester);
      expect(await app.onPhone(tester), isEmpty);
    });

    testWidgets('still being made is asked for again, not for ever', (
      tester,
    ) async {
      final app = rxApp(file: (409, refusal('copy_pending')));
      await app.pump(tester, at: Routes.paper(rx));
      final asked = app.api.requests
          .where((request) => request.uri.path.endsWith('/file'))
          .length;
      expect(asked, inInclusiveRange(2, 20));
      expect(find.textContaining('ما زالت العيادة تجهّزها'), findsOneWidget);
      app.api.answers['$papersPath/$rx/file'] = (200, pdfBytes);
      await press(tester, 'أعد التنزيل');
      expect(find.byType(PdfPages), findsOneWidget);
    });

    testWidgets('leaves the app only after a yes, under a neutral name', (
      tester,
    ) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.paper(rx));
      await tester.tap(find.bySemanticsLabel('مشاركة'));
      await TestApp.settleScreen(tester);
      await press(tester, 'تراجع');
      expect(app.device.shared, isEmpty);

      await tester.tap(find.bySemanticsLabel('مشاركة'));
      await TestApp.settleScreen(tester);
      await press(tester, 'اختر أين ترسلها');
      expect(app.device.shared.single.name, 'shifa-2026-000431.pdf');
      expect(app.device.shared.single.bytes, pdfBytes);
    });

    testWidgets(
      'that is void is marked, not shared, and leads to the new one',
      (tester) async {
        final app = fileApp();
        await app.pump(tester, at: Routes.paper(oldRx));
        expect(find.text('ألغت العيادة هذه الورقة'), findsOneWidget);
        expect(find.bySemanticsLabel('مشاركة'), findsNothing);
        expect(find.text('أظهرها للصيدلي'), findsNothing);
        await press(tester, 'افتح الوصفة الصالحة');
        expect(find.text('أظهرها للصيدلي'), findsOneWidget);
      },
    );

    testWidgets('leads to its doctor for the follow-up', (tester) async {
      final app = fileApp()
        ..api.answers[searchPath] = (200, found([samer]))
        ..api.answers[placesPath] = (200, places);
      await app.pump(tester, at: Routes.search);
      goTo(tester, Routes.paper(visit));
      await TestApp.settleScreen(tester);
      await press(tester, 'احجز المراجعة');
      expect(
        app.api.sent('POST', searchPath),
        containsPair('text', 'د. سامر حداد'),
      );
      expect(find.text('د. سامر حداد'), findsWidgets);
    });

    testWidgets('another clinic of the same name does not bring back', (
      tester,
    ) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      app.api.answers[papersPath] = (
        200,
        paperList(
          [paperRow(rx, state: 'cancelled')],
          unavailable: ['مجمع النجار الطبي'],
        ),
      );
      await app.back(tester);
      final kept = await tester.runAsync(
        () => app.container.read(storeProvider).docs(paperKind),
      );
      final rows = [
        for (final doc in kept!)
          if (doc.id == rx) doc.body['paper']! as Map,
      ];
      expect(rows.single['state'], 'cancelled');
    });

    testWidgets('of words is shared as words', (tester) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.paper(visit));
      await tester.tap(find.bySemanticsLabel('مشاركة'));
      await TestApp.settleScreen(tester);
      await press(tester, 'اختر أين ترسلها');
      expect(app.phone.shared.single, contains('التهاب حلق خفيف.'));
      expect(app.device.shared, isEmpty);
    });
  });

  testWidgets('the pharmacist reads it on a screen that stays lit', (
    tester,
  ) async {
    final app = fileApp();
    await app.pump(tester, at: Routes.paper(rx));
    expect(app.device.lit, isFalse);
    await press(tester, 'أظهرها للصيدلي');
    expect(app.device.lit, isTrue);
    expect(find.text('Paracetamol\n500 mg'), findsOneWidget);
    await androidBack(tester);
    expect(app.device.lit, isFalse);
  });

  group('the lock', () {
    testWidgets('stands in front of the file, a paper and the health answers', (
      tester,
    ) async {
      final app = fileApp()..api.answers[healthPath] = (200, reemHealth);
      await app.pump(tester, at: Routes.file);
      await first(tester, 'وصفة طبية');
      await lock(tester, app);
      expect(find.text('ملفك مقفل'), findsOneWidget);
      expect(find.byType(PdfPages), findsNothing);
      expect(find.text('وصفة طبية'), findsNothing);

      app.lock.opens = false;
      await press(tester, 'افتح ببصمتك أو قفل هاتفك');
      expect(find.text('ملفك مقفل'), findsOneWidget);
      app.lock.opens = true;
      await press(tester, 'افتح ببصمتك أو قفل هاتفك');
      expect(find.byType(PdfPages), findsOneWidget);
      expect(app.lock.asked, 2);
    });

    testWidgets('comes back after five minutes away', (tester) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await lock(tester, app);
      await press(tester, 'افتح ببصمتك أو قفل هاتفك');
      final lockOf = app.container.read(fileLockProvider.notifier)..left();
      app.disk.clock.advanceBy(const Duration(minutes: 5));
      lockOf.returned();
      await TestApp.settleScreen(tester);
      expect(find.text('ملفك مقفل'), findsOneWidget);
    });

    testWidgets('does not shut out a phone that has none any more', (
      tester,
    ) async {
      final app = fileApp();
      await app.pump(tester, at: Routes.file);
      await lock(tester, app);
      app.lock.there = false;
      await press(tester, 'افتح ببصمتك أو قفل هاتفك');
      expect(find.byType(ShifaPaperRow), findsWidgets);
    });
  });

  testWidgets('the app is hidden among the open ones while the file is seen', (
    tester,
  ) async {
    final app = fileApp();
    await app.pump(tester);
    expect(app.device.covered, isFalse);
    await press(tester, 'ملفي');
    expect(app.device.covered, isTrue);
    await first(tester, 'وصفة طبية');
    expect(app.device.covered, isTrue);
    await androidBack(tester);
    expect(app.device.covered, isTrue);
    await press(tester, 'حسابي');
    expect(app.device.covered, isFalse);
  });

  test('a kept paper belongs to the link it came by', () {
    expect(StorePart.tryParse('person/$reem/link/$linkOne'), isA<LinkPart>());
  });
}
