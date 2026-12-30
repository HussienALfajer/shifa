// Every state of «خطة العلاج» (spec B-02a, criteria 16 to 21; drawings
// design/screens/dental-plans/app-*).
@Tags(['pictures'])
library;

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/file_answers.dart';
import '../support/plan_answers.dart';
import '../support/shots.dart';
import 'file_pictures_test.dart' show goOffline, lock;

const Json _done = {'state': 'done', 'mayAnswer': false};

final Json acceptedCopy = planCopy(
  items: changed({
    bridge: {'state': 'declined'},
  }, all('accepted', mayAnswer: true)),
  version: 1,
  state: 'answered',
);

/// A part is made, a part is answered, one place still waits.
final Json partCopy = planCopy(
  items: changed({
    root: {..._done, 'doneOn': '2027-01-05'},
    fill: {..._done, 'doneOn': '2027-01-05'},
    clean: {'state': 'declined'},
    crown: {'state': 'accepted', 'appointment': booking()},
  }),
  version: 1,
);

/// A newer offer, the crown for less.
final Json againCopy = planCopy(
  items: changed({
    root: {'state': 'accepted'},
    fill: {'state': 'accepted'},
    clean: {
      'mark': {'kind': 'new', 'was': null},
    },
    crown: {
      'net': money(95),
      'mark': {'kind': 'price_changed', 'was': money(108)},
    },
  }),
  offer: '2026-000131',
  version: 1,
  again: true,
  validUntil: '2027-02-05',
);

/// Answers as in the drawing `app-choice`.
Future<void> someSaid(WidgetTester tester) async {
  await pressOf(tester, 'سحب عصب', 'أقبل');
  await pressOf(tester, 'حشوة بيضاء', 'أقبل');
  await pressOf(tester, 'تنظيف الأسنان', 'لا أريده');
  await pressOf(tester, 'سن مزروع في العظم وفوقه تاج', 'أختار هذا');
}

Future<void> toLast(WidgetTester tester) async {
  await someSaid(tester);
  await press(tester, 'راجع ردك وأرسله');
}

/// Answers, and the server says [answer] to it.
Future<void> sendInto(
  WidgetTester tester,
  TestApp app,
  (int, Object?) answer,
) async {
  app.api.answers['POST $answerPath'] = answer;
  await toLast(tester);
  await press(tester, 'أؤكد ردي');
}

void main() => takeShots([
  const Shot('plan-row', Routes.file, planApp),
  Shot(
    'plan-row-expired',
    Routes.file,
    () => planApp(row: planRow(mark: 'expired', isNew: false)),
  ),
  Shot('plan-offered', Routes.paper(planId), planApp),
  Shot(
    'plan-choice',
    Routes.paper(planId),
    planApp,
    (tester, app) => someSaid(tester),
  ),
  Shot(
    'plan-last',
    Routes.paper(planId),
    planApp,
    (tester, app) => toLast(tester),
  ),
  Shot('plan-lock', Routes.paper(planId), planApp, (tester, app) async {
    await lock(tester, app);
    await press(tester, 'افتح ببصمتك أو قفل هاتفك');
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
  }),
  Shot('plan-sent', Routes.paper(planId), planApp, (tester, app) async {
    await sendInto(tester, app, (200, answered(acceptedCopy)));
  }),
  Shot(
    'plan-accepted',
    Routes.paper(planId),
    () => planApp(copy: acceptedCopy),
  ),
  Shot('plan-change', Routes.paper(planId), () => planApp(copy: acceptedCopy), (
    tester,
    app,
  ) async {
    await pressOf(tester, 'تاج أبيض يغطي السن', 'غيّر ردي');
    // From the top: no button half under the bar.
    await tester.drag(find.byType(Scrollable).first, const Offset(0, 5000));
    await tester.pumpAndSettle();
  }),
  Shot('plan-part', Routes.paper(planId), () => planApp(copy: partCopy)),
  Shot('plan-take-back', Routes.paper(planId), () => planApp(copy: partCopy), (
    tester,
    app,
  ) async {
    await pressOf(tester, 'تاج أبيض يغطي السن', 'غيّر ردي');
    await pressOf(tester, 'تاج أبيض يغطي السن', 'لا أريده');
    await press(tester, 'راجع ردك وأرسله');
  }),
  Shot(
    'plan-completed',
    Routes.paper(planId),
    () => planApp(
      copy: planCopy(
        items: changed({
          for (final id in [root, fill, clean, crown, implant])
            id: {..._done, 'doneOn': '2027-03-14'},
          bridge: {'state': 'declined', 'mayAnswer': false},
        }),
        state: 'completed',
      ),
    ),
  ),
  Shot(
    'plan-expired',
    Routes.paper(planId),
    () => planApp(
      copy: planCopy(
        items: all('expired'),
        state: 'expired',
        whyNot: 'expired',
        validUntil: '2026-12-10',
      ),
    ),
  ),
  Shot('plan-again', Routes.paper(planId), () => planApp(copy: againCopy)),
  Shot('plan-late', Routes.paper(planId), planApp, (tester, app) async {
    await sendInto(tester, app, (
      409,
      refusal('offer_changed', {'planCopy': againCopy}),
    ));
  }),
  Shot('plan-late-kept', Routes.paper(planId), planApp, (tester, app) async {
    await sendInto(tester, app, (
      409,
      refusal('offer_changed', {'planCopy': againCopy}),
    ));
    await press(tester, 'اعرض الأحدث');
  }),
  Shot('plan-late-expired', Routes.paper(planId), planApp, (tester, app) async {
    await sendInto(tester, app, (
      409,
      refusal('offer_expired', {
        'planCopy': planCopy(
          items: all('expired'),
          state: 'expired',
          whyNot: 'expired',
        ),
      }),
    ));
  }),
  Shot(
    'plan-clinic-refuses',
    Routes.paper(planId),
    planApp,
    (tester, app) => sendInto(tester, app, (409, refusal('record_held'))),
  ),
  Shot(
    'plan-newer',
    Routes.paper(planId),
    () => planApp(copy: readOnly('newer_not_sent', state: 'newer_not_sent')),
  ),
  Shot(
    'plan-stopped',
    Routes.paper(planId),
    () => planApp(
      copy: planCopy(
        items: changed({
          root: {..._done, 'doneOn': '2027-01-05'},
        }, all('cancelled')),
        state: 'stopped',
        whyNot: 'stopped',
      ),
    ),
  ),
  Shot(
    'plan-guardian',
    Routes.paper(planId),
    () => planApp(copy: readOnly('guardian_needed')),
  ),
  Shot(
    'plan-call-clinic',
    Routes.paper(planId),
    () => planApp(copy: readOnly('call_clinic')),
  ),
  Shot(
    'plan-unproven',
    Routes.paper(planId),
    () => planApp(copy: readOnly('phone_unproven')),
  ),
  Shot('plan-other', Routes.paper(ahmadPlan), adultPlanApp),
  Shot('plan-child', Routes.paper(salmaPlan), childPlanApp),
  Shot('plan-child-last', Routes.paper(salmaPlan), childPlanApp, (
    tester,
    app,
  ) async {
    await pressOf(tester, 'علاج عصب سن لبني', 'أقبل');
    await press(tester, 'راجع ردك وأرسله');
  }),
  Shot('plan-offline', Routes.file, planApp, (tester, app) async {
    await press(tester, 'خطة العلاج');
    await androidBack(tester);
    await goOffline(tester, app);
    await press(tester, 'خطة العلاج');
  }),
  Shot('plan-offline-unopened', Routes.file, planApp, (tester, app) async {
    await goOffline(tester, app);
    await press(tester, 'خطة العلاج');
  }),
  Shot('plan-lost', Routes.paper(planId), planApp, (tester, app) async {
    app.api.lost.add('POST $answerPath');
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
  }),
  Shot(
    'plan-withdrawn',
    Routes.paper(planId),
    () => planApp()..api.answers[planPath] = (410, refusal('withdrawn')),
  ),
  Shot(
    'plan-failed',
    Routes.paper(planId),
    () => planApp()..api.answers[planPath] = (500, const {}),
  ),
  Shot(
    'plan-answered-over',
    Routes.paper(planId),
    () => planApp(
      copy: readOnly('expired', items: all('accepted'), state: 'answered'),
    ),
  ),
  Shot('plan-arrived', Routes.paper(planId), planApp, (tester, app) async {
    app.api.lost.add('POST $answerPath');
    await toLast(tester);
    await press(tester, 'أؤكد ردي');
    app.api.lost.clear();
    app.network.joined(true);
    await press(tester, 'ارجع وعدّل');
    await pressOf(tester, 'تاج أبيض يغطي السن', 'أقبل');
    await press(tester, 'راجع ردك وأرسله');
    app.api.answers['POST $answerPath'] = (
      409,
      refusal('stale', {
        'planCopy': {
          ...acceptedCopy,
          'items': changed({
            root: {'state': 'accepted'},
            fill: {'state': 'accepted'},
            clean: {'state': 'declined'},
            implant: {'state': 'accepted'},
            bridge: {'state': 'declined'},
          }),
        },
      }),
    );
    await press(tester, 'أؤكد ردي');
  }),
  Shot(
    'consent-row',
    Routes.file,
    () => fileApp(papers: paperList([paperRow(planId, kind: 'consent')])),
  ),
]);
