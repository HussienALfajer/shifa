// «خطة العلاج» once an answer was sent, or work was done (the audit of B-02):
// what arrived is not told as somebody else's, what was done is not told as
// accepted, and after the last day the clinic is called.
import 'package:flutter_test/flutter_test.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/plan_answers.dart';
import '../support/plan_screen.dart';
import '../support/shots.dart';
import 'plan_pictures_test.dart';

const _crown = 'تاج أبيض يغطي السن';

void main() {
  testWidgets('a lost answer that arrived is not told as somebody else’s', (
    tester,
  ) async {
    final app = await openPlan(tester);
    app.api.lost.add('POST $answerPath');
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
    app.api.lost.clear();
    app.network.joined(true);
    // Changed before the plan was read again: the first one had arrived.
    await press(tester, 'ارجع وعدّل');
    await pressOf(tester, _crown, 'أقبل');
    await press(tester, 'راجع ردك وأرسله');
    final arrived = {
      ...acceptedCopy,
      'items': changed({
        root: {'state': 'accepted'},
        fill: {'state': 'accepted'},
        clean: {'state': 'declined'},
        implant: {'state': 'accepted'},
        bridge: {'state': 'declined'},
      }),
    };
    app.api.answers['POST $answerPath'] = (
      409,
      refusal('stale', {'planCopy': arrived}),
    );
    await press(tester, 'أؤكد ردي');
    expect(find.text('وصل ردك الأول دون تعديلك'), findsOneWidget);
    expect(find.text('لم يُرسل ردك'), findsNothing);
    expect(find.textContaining('سُجّل رد آخر'), findsNothing);
    await press(tester, 'راجع ما غيّرته');
    app.api.answers['POST $answerPath'] = (200, answered(acceptedCopy));
    await press(tester, 'راجع ردك وأرسله');
    await press(tester, 'أؤكد ردي');
    expect(answersSent(app), containsPair(crown, 'yes'));
    expect(app.api.sent('POST', answerPath)['answersVersion'], 1);
  });

  testWidgets('and it says to call, once nothing can be changed any more', (
    tester,
  ) async {
    final app = await openPlan(tester);
    app.api.lost.add('POST $answerPath');
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
    app.api.lost.clear();
    app.network.joined(true);
    await press(tester, 'ارجع وعدّل');
    await pressOf(tester, _crown, 'أقبل');
    await press(tester, 'راجع ردك وأرسله');
    app.api.answers['POST $answerPath'] = (
      409,
      refusal('stale', {
        'planCopy': {
          ...readOnly(
            'expired',
            items: changed({
              root: {'state': 'accepted'},
              fill: {'state': 'accepted'},
              clean: {'state': 'declined'},
              implant: {'state': 'accepted'},
              bridge: {'state': 'declined'},
            }, all('offered')),
            state: 'answered',
          ),
          'answersVersion': 1,
        },
      }),
    );
    await press(tester, 'أؤكد ردي');
    expect(find.text('وصل ردك الأول دون تعديلك'), findsOneWidget);
    expect(find.textContaining('لم يعد تغييره ممكنًا من هنا'), findsOneWidget);
    await press(tester, 'اتصل بالعيادة');
    expect(app.phone.opened.single, startsWith('tel:'));
  });

  group('with work that was done', () {
    final done = {'state': 'done', 'mayAnswer': false};

    testWidgets('it is not told as accepted: it may have been refused', (
      tester,
    ) async {
      await openPlan(
        tester,
        planApp(
          copy: planCopy(items: all('done'), state: 'completed', version: 1),
        ),
      );
      expect(find.text('انتهى العمل في هذه الخطة.'), findsOneWidget);
      final sum = tester.widget<ShifaPlanSum>(find.byType(ShifaPlanSum));
      expect(sum.label, 'مجموع ما أُنجز');
      expect(find.text('ما قبلته'), findsNothing);
    });

    testWidgets('beside what was accepted and still waits, neither is it', (
      tester,
    ) async {
      final items = changed({root: done}, all('accepted'));
      await openPlan(
        tester,
        planApp(
          copy: planCopy(items: items, state: 'answered', version: 1),
        ),
      );
      final sum = tester.widget<ShifaPlanSum>(find.byType(ShifaPlanSum));
      expect(sum.label, 'ما قبلته أو أُنجز');
    });

    testWidgets('a no to the rest is not «nothing was accepted»', (
      tester,
    ) async {
      final items = changed(
        {root: done, fill: done},
        [
          for (final item in sixTreatments)
            if ([root, fill, clean].contains(item['id'])) item,
        ],
      );
      final app = await openPlan(
        tester,
        planApp(copy: planCopy(items: items, version: 1)),
      );
      await pressOf(tester, 'تنظيف الأسنان', 'لا أريده');
      await press(tester, 'راجع ردك وأرسله');
      app.api.answers['POST $answerPath'] = (
        200,
        answered(
          planCopy(
            items: changed({
              clean: {'state': 'declined'},
            }, items),
            state: 'answered',
            version: 2,
          ),
        ),
      );
      await press(tester, 'أؤكد ردي');
      expect(find.textContaining('ما لم تقبله لن يبدأ'), findsOneWidget);
      expect(find.textContaining('لم تقبل أي علاج'), findsNothing);
    });
  });

  testWidgets('after its last day an answer is changed by a call', (
    tester,
  ) async {
    final app = await openPlan(
      tester,
      planApp(
        copy: readOnly('expired', items: all('accepted'), state: 'answered'),
      ),
    );
    expect(find.textContaining('لتغييره الآن اتصل بها'), findsOneWidget);
    await press(tester, 'اتصل بالعيادة');
    expect(app.phone.opened.single, startsWith('tel:'));
  });
}
