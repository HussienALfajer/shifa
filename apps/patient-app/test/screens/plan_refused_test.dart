// The lock before an answer to the plan, and what the server refuses (spec
// B-02a, criteria 17 to 21).

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/file_lock.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/screens/file/plan/plan_page.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/plan_answers.dart';
import '../support/plan_screen.dart';
import '../support/shots.dart';
import 'file_pictures_test.dart' show lock;
import 'mouth_test.dart' show kept;
import 'plan_pictures_test.dart';

void main() {
  group('the lock', () {
    Future<TestApp> locked(WidgetTester tester) async {
      final app = await openPlan(tester);
      app.api.answers['POST $answerPath'] = (200, answered(acceptedCopy));
      await lock(tester, app);
      await press(tester, 'افتح ببصمتك أو قفل هاتفك');
      app.lock.asked = 0;
      await toLast(tester);
      return app;
    }

    testWidgets('is passed before anything is sent', (tester) async {
      final app = await locked(tester);
      app.lock.opens = false;
      await press(tester, 'أؤكد ردي');
      expect(find.text('نتأكد أنك أنت'), findsOneWidget);
      expect(app.lock.asked, 0);
      await press(tester, 'أكّد ببصمتك أو قفل هاتفك');
      expect(find.textContaining('لم يُفتح القفل'), findsOneWidget);
      expect(sentTimes(app), 0);
      app.lock.opens = true;
      await press(tester, 'أؤكد ردي');
      await press(tester, 'أكّد ببصمتك أو قفل هاتفك');
      expect(app.api.sent('POST', answerPath)['lockProven'], isTrue);
      expect(answersSent(app), containsPair(root, 'yes'));
      expect(find.text('وصل ردك إلى العيادة'), findsOneWidget);
    });

    testWidgets('is not asked for again when the same is sent again', (
      tester,
    ) async {
      final app = await locked(tester);
      app.api.lost.add('POST $answerPath');
      await press(tester, 'أؤكد ردي');
      await press(tester, 'أكّد ببصمتك أو قفل هاتفك');
      final first = app.api.sent('POST', answerPath);
      app.api.lost.clear();
      await press(tester, 'أعد الإرسال');
      expect(app.lock.asked, 1);
      expect(app.api.sent('POST', answerPath), first);
    });

    testWidgets('a phone that has none any more is not asked', (tester) async {
      final app = await locked(tester);
      app.lock.there = false;
      await press(tester, 'أؤكد ردي');
      expect(app.api.sent('POST', answerPath)['lockProven'], isNull);
      expect(find.text('وصل ردك إلى العيادة'), findsOneWidget);
    });

    testWidgets('over the file loses no answer', (tester) async {
      final app = await locked(tester);
      app.container.invalidate(fileLockProvider);
      await TestApp.settleScreen(tester);
      expect(find.byType(PlanPage), findsNothing);
      await press(tester, 'افتح ببصمتك أو قفل هاتفك');
      expect(find.text('تقبل'), findsOneWidget);
      await press(tester, 'ارجع وعدّل');
      expect(find.textContaining('رددت على'), findsOneWidget);
    });
  });

  group('refused', () {
    testWidgets('by a newer offer, it asks again only about what changed', (
      tester,
    ) async {
      final app = await openPlan(tester);
      final newer = {...againCopy, 'answersVersion': 0};
      (newer['items']! as List).cast<Json>();
      newer['items'] = changed({
        clean: {'net': money(500, 'TRY')},
      });
      await sendInto(tester, app, (
        409,
        refusal('offer_changed', {'planCopy': newer}),
      ));
      expect(find.text('لم يُرسل ردك'), findsOneWidget);
      expect(find.textContaining('أرسل طبيبك عرضًا أحدث'), findsOneWidget);
      await press(tester, 'اعرض الأحدث');
      expect(
        find.text('رددت على \u20663\u2069 من \u20665\u2069، ولم تُرسل بعد'),
        findsOneWidget,
      );
      app.api.answers['POST $answerPath'] = (200, answered(acceptedCopy));
      await press(tester, 'راجع ردك وأرسله');
      await press(tester, 'أؤكد ردي');
      expect(answersSent(app), containsPair(clean, 'open'));
      expect(answersSent(app), containsPair(root, 'yes'));
      expect(app.api.sent('POST', answerPath)['offerNumber'], '2026-000131');
    });

    for (final (code, words, button) in [
      ('stale', 'سُجّل رد آخر', 'اعرض الأحدث'),
      ('item_done', 'أُنجز علاج مما رددت عليه', 'اعرض الأحدث'),
      ('item_charged', 'حُسب علاج', 'اعرض الأحدث'),
      ('newer_not_sent', 'غيّرت العيادة هذا العرض', 'اعرض الخطة'),
      ('plan_stopped', 'أوقفت العيادة هذه الخطة', 'اعرض الخطة'),
      ('record_held', 'لا تستطيع العيادة أن تأخذ ردك', 'اعرض الخطة'),
      ('currency_off', 'لا تستطيع العيادة أن تأخذ ردك', 'اعرض الخطة'),
      ('call_clinic', 'لا تستطيع العيادة أن تأخذ ردك', 'اعرض الخطة'),
    ]) {
      testWidgets('for $code it says why', (tester) async {
        final app = await openPlan(tester);
        await sendInto(tester, app, (409, refusal(code)));
        expect(find.textContaining(words), findsOneWidget);
        await press(tester, button);
        expect(find.byType(PlanPage), findsOneWidget);
        expect(find.byType(ShifaTreatment), findsNWidgets(6));
      });
    }

    testWidgets('by the clinic, the plan says to call and not to send', (
      tester,
    ) async {
      final app = await openPlan(tester);
      await sendInto(tester, app, (409, refusal('record_held')));
      await press(tester, 'اتصل بالعيادة');
      expect(app.phone.opened.single, startsWith('tel:'));
      await press(tester, 'اعرض الخطة');
      expect(find.textContaining('لا يصل الرد إلى العيادة'), findsOneWidget);
      expect(find.text('راجع ردك وأرسله'), findsNothing);
      expect(find.textContaining('أحدث'), findsNothing);
      expect(find.text('اخترت: أقبل'), findsNWidgets(3));
    });

    testWidgets('to this reader, the plan says why', (tester) async {
      final app = await openPlan(tester);
      app.api.answers[planPath] = (
        200,
        planDetail(planRow(mark: null), readOnly('guardian_needed')),
      );
      await sendInto(tester, app, (403, refusal('guardian_needed')));
      await press(tester, 'اعرض الخطة');
      expect(find.textContaining('لولي أمرك'), findsOneWidget);
      expect(find.byType(ShifaAnswerButton), findsNothing);
    });

    testWidgets('because it was taken back, it leaves the phone', (
      tester,
    ) async {
      final app = await openPlan(tester);
      // Known from the refusal itself: nothing is asked for again.
      app.api.lost.add('GET $planPath');
      await sendInto(tester, app, (410, refusal('withdrawn')));
      expect(find.text('لم تعد هذه الخطة متاحة'), findsOneWidget);
      expect(await kept(tester, app), isEmpty);
    });
  });
}
