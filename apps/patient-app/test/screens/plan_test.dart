// «خطة العلاج» as a patient reads and answers it (spec B-02a, criteria 16 to
// 21): what is sent is what the last page says, once; what is refused keeps
// the answers to what did not change; and nothing is answered where it may
// not be.
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/file/plan/plan_page.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/app.dart';
import '../support/file_answers.dart';
import '../support/plan_answers.dart';
import '../support/plan_screen.dart';
import '../support/settings_answers.dart';
import '../support/shots.dart';
import '../support/visit_steps.dart';
import 'file_pictures_test.dart' show goOffline;
import 'mouth_test.dart' show kept;
import 'plan_pictures_test.dart';

const _crown = 'تاج أبيض يغطي السن';

void main() {
  group('its row', () {
    testWidgets('says that it waits, and has a filter of its own', (
      tester,
    ) async {
      final app = planApp();
      await app.pump(tester, at: Routes.file);
      expect(find.text('تنتظر ردك'), findsOneWidget);
      await press(tester, 'خطط العلاج');
      expect(find.byType(ShifaPaperRow), findsOneWidget);
    });

    testWidgets('has no filter where there is no plan', (tester) async {
      await fileApp().pump(tester, at: Routes.file);
      expect(find.text('خطط العلاج'), findsNothing);
      expect(find.text('موافقات'), findsNothing);
    });

    testWidgets('that the reader cannot answer is only new', (tester) async {
      final app = planApp(row: planRow(mark: 'new'));
      await app.pump(tester, at: Routes.file);
      expect(find.text('تنتظر ردك'), findsNothing);
      expect(find.text('جديد'), findsNWidgets(2));
    });
  });

  testWidgets('reads treatments, prices and sums as they were sent', (
    tester,
  ) async {
    await openPlan(tester);
    expect(find.text('المرحلة الأولى: العاجل'), findsOneWidget);
    expect(find.text('\u206660\u2069 دولار'), findsOneWidget);
    expect(find.text('قبل الحسم \u2066120\u2069 دولار'), findsOneWidget);
    final sum = tester.widget<ShifaPlanSum>(find.byType(ShifaPlanSum));
    expect(sum.label, 'مجموع الخطة');
    expect(sum.amounts, ['\u20661,600\u2069 ل.ت', '\u2066618\u2069 دولار']);
    expect(sum.note, 'محسوب فيه الحل الذي يقترحه الطبيب.');
  });

  testWidgets('says what the last page said, and that alone', (tester) async {
    final app = await openPlan(tester);
    app.api.answers['POST $answerPath'] = (200, answered(acceptedCopy));
    await toLast(tester);
    expect(find.text('لم تقرر بعد'), findsOneWidget);
    // The bridge is no answer of its own beside the chosen implant.
    expect(find.textContaining('جسر يستند'), findsNothing);
    expect(sentTimes(app), 0);
    await press(tester, 'أؤكد ردي');
    expect(find.text('وصل ردك إلى العيادة'), findsOneWidget);
    expect(answersSent(app), {
      root: 'yes',
      fill: 'yes',
      clean: 'no',
      crown: 'open',
      implant: 'yes',
      bridge: 'no',
    });
    final sent = app.api.sent('POST', answerPath);
    expect(sent['offerNumber'], '2026-000117');
    expect(sent['answersVersion'], 0);
    expect(sent['lockProven'], isNull);
    await press(tester, 'اعرض الخطة');
    expect(find.textContaining('يمكنك تغييره ما دام'), findsOneWidget);
    expect(find.text('راجع ردك وأرسله'), findsNothing);
  });

  testWidgets('is not answered twice by two quick presses', (tester) async {
    final app = await openPlan(tester);
    app.api.answers['POST $answerPath'] = (200, answered(acceptedCopy));
    await toLast(tester);
    final hold = app.api.hold = Completer<void>();
    await tester.tap(find.text('أؤكد ردي'));
    await tester.pump();
    await tester.tap(find.text('أؤكد ردي'));
    await tester.pump();
    // Nor left while nobody knows.
    await tester.binding.handlePopRoute();
    await tester.pump();
    expect(find.text('راجع ردك'), findsOneWidget);
    hold.complete();
    app.api.hold = null;
    await TestApp.settleScreen(tester);
    expect(sentTimes(app), 1);
    expect(find.text('وصل ردك إلى العيادة'), findsOneWidget);
  });

  testWidgets('changed while a lost answer was on its way, it is read anew', (
    tester,
  ) async {
    final app = await openPlan(tester);
    await toLast(tester);
    app.api.lost.add('POST $answerPath');
    final hold = app.api.hold = Completer<void>();
    await tester.tap(find.text('أؤكد ردي'));
    await tester.pump();
    app.api.hold = null;
    serve(app, {
      ...againCopy,
      'items': changed({
        root: {'net': money(40)},
      }),
    }, planRow(editedAt: '2026-12-30T09:00:00.000Z'));
    await comeBack(tester, app);
    hold.complete();
    await TestApp.settleScreen(tester);
    expect(find.text('أعد الإرسال'), findsNothing);
    expect(find.textContaining('راجع ما تغيّر ثم أرسلها'), findsOneWidget);
    expect(find.text('\u206640\u2069 دولار'), findsOneWidget);
  });

  testWidgets('sends the same command after a lost answer', (tester) async {
    final app = await openPlan(tester);
    app.api.lost.add('POST $answerPath');
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
    expect(find.textContaining('لم نتأكد أن ردك وصل'), findsOneWidget);
    final first = app.api.sent('POST', answerPath);
    // Still offline: the first one may be there all the same.
    await press(tester, 'أعد الإرسال');
    expect(find.textContaining('لم نتأكد أن ردك وصل'), findsOneWidget);
    // Looked at again, and nothing changed.
    await press(tester, 'ارجع وعدّل');
    expect(find.textContaining('لم نتأكد أن ردك وصل'), findsOneWidget);
    expect(find.textContaining('ولم تُرسل'), findsNothing);
    expect(find.text('اخترت: لا أريده'), findsOneWidget);
    app.api.lost.clear();
    app.network.joined(true);
    app.api.answers['POST $answerPath'] = (200, answered(acceptedCopy));
    await comeBack(tester, app);
    await press(tester, 'راجع ردك وأرسله');
    await press(tester, 'أؤكد ردي');
    expect(app.api.sent('POST', answerPath), first);
    expect(find.text('وصل ردك إلى العيادة'), findsOneWidget);
  });

  testWidgets('a lost answer that did arrive says so', (tester) async {
    final app = await openPlan(tester);
    app.api.lost.add('POST $answerPath');
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
    app.api.lost.clear();
    app.network.joined(true);
    serve(app, {
      ...acceptedCopy,
      'items': changed({
        root: {'state': 'accepted'},
        fill: {'state': 'accepted'},
        clean: {'state': 'declined'},
        implant: {'state': 'accepted'},
        bridge: {'state': 'declined'},
      }),
    }, planRow(editedAt: '2026-12-30T09:00:00.000Z', isNew: false));
    await comeBack(tester, app);
    expect(find.text('وصل ردك إلى العيادة'), findsOneWidget);
    await press(tester, 'اعرض الخطة');
    expect(find.textContaining('أحدث'), findsNothing);
    expect(find.text('قبلته'), findsNWidgets(3));
  });

  testWidgets('another answer is another command', (tester) async {
    final app = await openPlan(tester);
    app.api.answers['POST $answerPath'] = (500, null);
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
    expect(find.textContaining('لم يؤكد الخادم'), findsOneWidget);
    final first = app.api.sent('POST', answerPath);
    await press(tester, 'ارجع وعدّل');
    await pressOf(tester, _crown, 'أقبل');
    await press(tester, 'راجع ردك وأرسله');
    await press(tester, 'أؤكد ردي');
    final second = app.api.sent('POST', answerPath);
    expect(second['commandId'], isNot(first['commandId']));
    expect(answersSent(app), containsPair(crown, 'yes'));
  });

  testWidgets('never changes under the finger that confirms it', (
    tester,
  ) async {
    final app = await openPlan(tester);
    await toLast(tester);
    serve(app, againCopy, planRow(editedAt: '2026-12-30T09:00:00.000Z'));
    await comeBack(tester, app);
    expect(find.text('راجع ردك'), findsNothing);
    expect(find.textContaining('هذا أحدث ما في خطتك'), findsOneWidget);
    expect(
      tester
          .widget<ShifaAnswerButton>(
            find.descendant(
              of: find.ancestor(
                of: find.text('سن مزروع في العظم وفوقه تاج'),
                matching: find.byType(ShifaTreatment),
              ),
              matching: find.byType(ShifaAnswerButton),
            ),
          )
          .selected,
      isTrue,
    );
  });

  testWidgets('an answer that was sent is changed, or left as it was', (
    tester,
  ) async {
    final app = await openPlan(tester, planApp(copy: partCopy));
    await pressOf(tester, _crown, 'غيّر ردي');
    expect(find.textContaining('لا يتغير شيء قبل أن ترسل'), findsOneWidget);
    await press(tester, 'اترك ردي كما كان');
    expect(find.text('غيّر ردي'), findsNWidgets(2));
    await pressOf(tester, _crown, 'غيّر ردي');
    await pressOf(tester, _crown, 'لا أريده');
    await press(tester, 'راجع ردك وأرسله');
    expect(find.textContaining('يبقى محجوزًا'), findsOneWidget);
    expect(find.text('لا يُحجز موعد جديد.'), findsOneWidget);
    app.api.answers['POST $answerPath'] = (
      200,
      answered(
        partCopy,
        stillBooked: [
          {
            'appointment': booking(),
            'itemIds': [crown],
          },
        ],
      ),
    );
    await press(tester, 'أؤكد ردي');
    expect(answersSent(app), {crown: 'no', implant: 'open', bridge: 'open'});
    expect(app.api.sent('POST', answerPath)['answersVersion'], 1);
    expect(find.textContaining('ما زال محجوزًا'), findsOneWidget);
  });

  testWidgets('left for another paper, the answers wait here', (tester) async {
    final app = planApp();
    await app.pump(tester, at: Routes.file, size: planScreen);
    await press(tester, 'خطة العلاج');
    await pressOf(tester, 'سحب عصب', 'أقبل');
    await androidBack(tester);
    expect(find.byType(PlanPage), findsNothing);
    // It was read anew: what changed meanwhile is asked again.
    serve(
      app,
      planCopy(
        items: changed({
          root: {'net': money(40)},
        }),
      ),
    );
    await press(tester, 'خطة العلاج');
    expect(find.text('\u206640\u2069 دولار'), findsOneWidget);
    expect(find.textContaining('رد على ما تريد'), findsOneWidget);
  });

  testWidgets('an answer that was sent goes back to undecided alone', (
    tester,
  ) async {
    final app = await openPlan(tester, planApp(copy: partCopy));
    app.api.answers['POST $answerPath'] = (200, answered(partCopy));
    await pressOf(tester, _crown, 'غيّر ردي');
    await pressOf(tester, _crown, 'أقبل');
    await press(tester, 'راجع ردك وأرسله');
    await press(tester, 'أؤكد ردي');
    expect(answersSent(app), containsPair(crown, 'open'));
  });

  testWidgets('with choices that were not sent, what was erased is not shown', (
    tester,
  ) async {
    final app = planApp();
    await app.pump(tester, at: Routes.file, size: planScreen);
    await press(tester, 'خطة العلاج');
    await pressOf(tester, 'سحب عصب', 'أقبل');
    await androidBack(tester);
    serve(app, againCopy, planRow(editedAt: '2026-12-30T09:00:00.000Z'));
    await comeBack(tester, app);
    expect(await kept(tester, app), isEmpty);
    await goOffline(tester, app);
    await press(tester, 'خطة العلاج');
    expect(find.text('تحتاج الخطة اتصالًا'), findsOneWidget);
    expect(find.byType(ShifaTreatment), findsNothing);
  });

  group('without a connection', () {
    testWidgets('it is read, with its time, and not answered', (tester) async {
      final app = planApp();
      await app.pump(tester, at: Routes.file, size: planScreen);
      await press(tester, 'خطة العلاج');
      await androidBack(tester);
      await goOffline(tester, app);
      await press(tester, 'خطة العلاج');
      expect(find.textContaining('الرد يحتاج اتصالًا'), findsOneWidget);
      expect(find.byType(ShifaTreatment), findsNWidgets(6));
      expect(find.byType(ShifaAnswerButton), findsNothing);
      expect(find.text('راجع ردك وأرسله'), findsNothing);
    });

    testWidgets('sent again after that, the older offer leaves the phone', (
      tester,
    ) async {
      final app = planApp();
      await app.pump(tester, at: Routes.file);
      await press(tester, 'خطة العلاج');
      await androidBack(tester);
      expect(await kept(tester, app), [planId]);
      serve(
        app,
        againCopy,
        planRow(editedAt: '2026-12-30T09:00:00.000Z', isNew: false),
      );
      await comeBack(tester, app);
      expect(await kept(tester, app), isEmpty);
      await goOffline(tester, app);
      await press(tester, 'خطة العلاج');
      expect(find.text('تحتاج الخطة اتصالًا'), findsOneWidget);
    });
  });

  group('is only read', () {
    testWidgets('of an adult of the family', (tester) async {
      final app = adultPlanApp();
      await app.pump(tester, at: Routes.paper(ahmadPlan), size: planScreen);
      expect(find.text('خطة علاج أحمد'), findsOneWidget);
      expect(find.textContaining('له وحده من هاتفه'), findsOneWidget);
      expect(find.byType(ShifaAnswerButton), findsNothing);
    });

    testWidgets('while the clinic takes no answers: it is called', (
      tester,
    ) async {
      final app = await openPlan(
        tester,
        planApp(copy: readOnly('call_clinic')),
      );
      expect(find.byType(ShifaAnswerButton), findsNothing);
      await press(tester, 'اتصل بالعيادة');
      expect(app.phone.opened.single, startsWith('tel:'));
    });

    testWidgets('until the number is proven', (tester) async {
      final app = unproven(planApp(copy: readOnly('phone_unproven')));
      await openPlan(tester, app);
      expect(find.byType(ShifaAnswerButton), findsNothing);
      await press(tester, 'أثبت رقمي');
      expect(find.byType(PlanPage), findsNothing);
      await press(tester, 'أعطني الرمز');
      // The plan is there again, and now it is answered.
      proveNumber(app);
      app.api.answers[planPath] = planApp().api.answers[planPath]!;
      await pass(tester, const Duration(seconds: 3));
      expect(find.textContaining('تأكدنا أن الرقم معك'), findsOneWidget);
      expect(find.byType(PlanPage), findsOneWidget);
      expect(find.byType(ShifaAnswerButton), findsWidgets);
    });
  });

  testWidgets('of a child it speaks to the parent', (tester) async {
    await childPlanApp().pump(
      tester,
      at: Routes.paper(salmaPlan),
      size: planScreen,
    );
    expect(find.text('خطة علاج سلمى'), findsOneWidget);
    expect(find.text('المرحلة الأولى'), findsOneWidget);
    await pressOf(tester, 'حشوة بيضاء', 'أقبل');
    await press(tester, 'راجع ردك وأرسله');
    expect(find.text('ترد عن سلمى.'), findsOneWidget);
    expect(find.text('تقبل لها'), findsOneWidget);
  });

  testWidgets('is heard treatment by treatment, each answer with its name', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await openPlan(tester, planApp(copy: partCopy));
    expect(
      find.bySemanticsLabel(RegExp('سحب عصب[^]*السن[^]*أُنجز[^]*دولار')),
      findsOne,
    );
    expect(find.bySemanticsLabel('غيّر ردك على $_crown'), findsOne);
    expect(find.bySemanticsLabel(RegExp('^ردك على سن مزروع')), findsOne);
    semantics.dispose();
  });

  testWidgets('a consent is a paper with its file', (tester) async {
    final row = paperRow(planId, kind: 'consent');
    final app = fileApp(papers: paperList([row, rxRow]))
      ..api.answers[planPath] = (200, paperDetail(row, file: fileOf(pdfBytes)))
      ..api.answers['$planPath/file'] = (200, pdfBytes);
    await app.pump(tester, at: Routes.file);
    await press(tester, 'موافقات');
    await press(tester, 'موافقة على علاج');
    expect(find.text('موافقة على علاج'), findsWidgets);
    expect(find.bySemanticsLabel('مشاركة'), findsOne);
    expect(await kept(tester, app), [planId]);
  });
}
