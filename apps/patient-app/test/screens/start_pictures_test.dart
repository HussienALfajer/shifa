// Every state of the boards `A11bStart` and `A11bFamily` (spec A-11b,
// criteria 1 to 11, 33, 37 to 39, 44, 52, 66).
@Tags(['pictures'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/sign_in.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/shots.dart';

const readPath = '$signInPath/$proofId';

Future<void> toPhone(WidgetTester tester, TestApp app) async {
  await press(tester, 'أوافق وأتابع');
}

Future<void> toCode(WidgetTester tester, TestApp app) async {
  await toPhone(tester, app);
  await type(tester, 'رقم الهاتف', '0930000123');
  await press(tester, 'أعطني الرمز');
}

/// Lets the screen ask the server once.
Future<void> poll(WidgetTester tester) async {
  await tester.pump(const Duration(seconds: 3));
  await TestApp.settleScreen(tester);
}

TestApp proving({Object? read, (int, Object?)? start}) => guestApp()
  ..api.answers[signInPath] = start ?? (201, phoneProof())
  ..api.answers[readPath] = (200, read ?? signInRead())
  ..api.answers['$readPath/claim'] = (201, receptionCode())
  ..api.answers['$readPath/identity-claim'] = (201, receptionCode('4N8T2C'));

TestApp asking({int left = 3, String? identity}) => proving(
  read: signInRead(
    state: 'verified',
    next: 'birth_year',
    attemptsLeft: left,
    identity: identity,
  ),
);

final Map<String, Object?> dayAfter = signInRead(
  state: 'verified',
  next: 'waiting',
  opensAt: '2026-12-21T08:00:00.000Z',
);

/// Reception confirmed a number whose account is there.
TestApp atReception() => proving(
  start: (201, phoneProof(code: '')),
  read: signInRead(state: 'verified', next: 'birth_year', attemptsLeft: 3),
)..api.answers['$readPath/birth-year'] = (200, dayAfter);

/// The right year is said, and the day begins.
Future<void> toWait(WidgetTester tester, TestApp app) async {
  await toPhone(tester, app);
  await type(tester, 'رقم الهاتف', '0930000123');
  await press(tester, 'ليس عندي واتساب');
  await poll(tester);
  app.api.answers[readPath] = (200, dayAfter);
  await type(tester, 'سنة الميلاد', '1984');
  await press(tester, 'متابعة');
}

Future<void> toStage(WidgetTester tester, TestApp app) async {
  await toCode(tester, app);
  await poll(tester);
}

TestApp newAccount() => signedInApp(family: familyList(const []))
  ..api.answers[foundPath] = (
    200,
    {
      'items': [
        foundChart('ريم'),
        foundChart('سلمى', id: 'e0000000-0000-4000-8000-000000000002'),
      ],
      'unavailable': const <String>[],
    },
  );

const recoveryPath = '/patient/account/recovery';
const recoveryId = 'c0000000-0000-4000-8000-000000000009';

Map<String, Object?> recoveryRead(
  String state, {
  String? opensAt,
  String? token,
}) => {
  'state': state,
  'expiresAt': '2026-12-22T08:00:00.000Z',
  'opensAt': opensAt,
  'token': token,
};

TestApp recovering(Object? read) => newAccount()
  ..api.answers[recoveryPath] = (201, {...receptionCode(), 'id': recoveryId})
  ..api.answers['$recoveryPath/$recoveryId'] = (200, read);

Future<void> toRecovery(WidgetTester tester, TestApp app) async {
  await type(tester, 'رقمك القديم', '0930000456');
  await press(tester, 'أظهر رمز الاستقبال');
  await poll(tester);
}

TestApp withCharts(List<Object?> charts) => signedInApp()
  ..api.answers[foundPath] = (
    200,
    {'items': charts, 'unavailable': const <String>[]},
  );

const chartId = 'e0000000-0000-4000-8000-000000000001';

Future<void> tryYear(WidgetTester tester, TestApp app) async {
  await type(tester, 'سنة ميلاد سلمى', '2017');
  await press(tester, 'اربط الملف');
}

TestApp linking((int, Object?) answer) =>
    withCharts([foundChart('سلمى')])
      ..api.answers['$foundPath/$chartId/link'] = answer;

final Map<String, Object?> adult = person(
  ahmad,
  given: 'هبة',
  father: 'خالد',
  family: 'العمر',
  birthDate: '2009-01-20',
  minor: true,
  turns18On: '2027-01-20',
  links: [chartLink()],
);

final start = <Shot>[
  const Shot('start-welcome', Routes.home, guestApp),
  const Shot('start-privacy', Routes.startPrivacy, guestApp),
  const Shot('start-full', Routes.privacyText, guestApp),
  Shot(
    'start-reconsent',
    Routes.reconsent,
    () =>
        signedInApp(session: accountSession(current: 2))
          ..api.answers[privacyPath] = (200, privacyText(version: 2)),
  ),
  const Shot('start-phone', Routes.startPrivacy, guestApp, toPhone),
  Shot('start-phoneBad', Routes.startPrivacy, guestApp, (tester, app) async {
    await toPhone(tester, app);
    await type(tester, 'رقم الهاتف', '0930 012');
    await press(tester, 'أعطني الرمز');
  }),
  const Shot('start-code', Routes.startPrivacy, proving, toCode),
  Shot('start-codeLate', Routes.startPrivacy, proving, (tester, app) async {
    await toCode(tester, app);
    await press(tester, 'افتح واتساب وأرسل');
    app.disk.clock.advanceBy(SignIn.lateAfter);
    await tester.pump(const Duration(seconds: 5));
    await TestApp.settleScreen(tester);
  }),
  Shot(
    'start-codeOther',
    Routes.startPrivacy,
    () => proving(read: signInRead(state: 'wrong_sender')),
    toStage,
  ),
  Shot(
    'start-codeHidden',
    Routes.startPrivacy,
    () => proving(read: signInRead(state: 'hidden_number')),
    toStage,
  ),
  Shot(
    'start-codeExpired',
    Routes.startPrivacy,
    () => proving(read: signInRead(state: 'expired')),
    toStage,
  ),
  Shot(
    'start-codeStop',
    Routes.startPrivacy,
    () => proving(
      start: (
        429,
        refusal('too_many_requests', {'until': '2026-12-20T08:25:00.000Z'}),
      ),
    ),
    toCode,
  ),
  Shot(
    'start-codeDown',
    Routes.startPrivacy,
    () => proving(start: (503, refusal('verification_down'))),
    toCode,
  ),
  Shot('start-claim', Routes.startPrivacy, proving, (tester, app) async {
    await toCode(tester, app);
    await press(tester, 'ليس عندي واتساب');
  }),
  Shot('start-claimed', Routes.startPrivacy, proving, (tester, app) async {
    await toCode(tester, app);
    await press(tester, 'ليس عندي واتساب');
    app.api.answers[readPath] = (
      200,
      signInRead(state: 'verified', next: 'open', token: testToken),
    );
    await poll(tester);
  }),
  const Shot('start-birth', Routes.startPrivacy, asking, toStage),
  Shot('start-birthWrong', Routes.startPrivacy, asking, (tester, app) async {
    await toStage(tester, app);
    app.api.answers['$readPath/birth-year'] = (
      409,
      refusal('year_wrong', {'attemptsLeft': 1}),
    );
    await type(tester, 'سنة الميلاد', '1979');
    await press(tester, 'متابعة');
  }),
  Shot('start-reception', Routes.startPrivacy, () => asking(left: 0), toStage),
  Shot('start-claimId', Routes.startPrivacy, () => asking(left: 0), (
    tester,
    app,
  ) async {
    await toStage(tester, app);
    await press(tester, 'أظهر رمز الاستقبال');
  }),
  Shot('start-newNumber', Routes.startPrivacy, asking, (tester, app) async {
    await toStage(tester, app);
    await press(tester, 'هذا الرقم جديد لي');
  }),
  const Shot('start-opens', Routes.startPrivacy, atReception, toWait),
  Shot('start-opensUsed', Routes.startPrivacy, atReception, (
    tester,
    app,
  ) async {
    await toWait(tester, app);
    app.api.answers[readPath] = (
      200,
      signInRead(state: 'verified', next: 'stopped'),
    );
    app.disk.clock.advanceBy(const Duration(minutes: 1));
    await poll(tester);
  }),
  Shot('start-restore', Routes.home, () {
    return signedInApp(
      session: accountSession(deletesOn: '2026-12-29T08:00:00.000Z'),
    )..api.answers[personsPath] = (403, refusal('being_deleted'));
  }),
  const Shot('start-me', Routes.home, newAccount),
  Shot('start-meWrong', Routes.home, newAccount, (tester, app) async {
    await press(tester, 'متابعة');
  }),
  const Shot('start-recover', Routes.recover, newAccount),
  Shot(
    'start-recoverOpens',
    Routes.recover,
    () => recovering(
      recoveryRead('waiting', opensAt: '2026-12-21T08:00:00.000Z'),
    ),
    toRecovery,
  ),
  Shot(
    'start-recoverUsed',
    Routes.recover,
    () {
      return recovering(
        recoveryRead('waiting', opensAt: '2026-12-21T08:00:00.000Z'),
      );
    },
    (tester, app) async {
      await toRecovery(tester, app);
      app.api.answers['$recoveryPath/$recoveryId'] = (
        200,
        recoveryRead('stopped'),
      );
      app.disk.clock.advanceBy(const Duration(minutes: 1));
      await poll(tester);
    },
  ),
  Shot('start-found', Routes.found, () {
    return newAccount()..api.answers[personsPath] = (200, familyList());
  }),
  Shot('start-offline', Routes.startPrivacy, guestApp, (tester, app) async {
    await toPhone(tester, app);
    app.api.offline = true;
    app.network.joined(false);
    await tester.pump();
    await tester.pump();
  }),
];

final family = <Shot>[
  const Shot('family-list', Routes.family, signedInApp),
  const Shot('family-add', Routes.familyAdd, signedInApp),
  Shot('family-addErr', Routes.familyAdd, signedInApp, (tester, app) async {
    await type(tester, 'الاسم الكامل', 'كريم');
    await type(tester, 'تاريخ الميلاد', '31/02/2021');
    await press(tester, 'أضف');
  }),
  Shot(
    'family-limit',
    Routes.family,
    () => signedInApp(family: {...familyList(), 'limit': 3}),
  ),
  Shot(
    'family-empty',
    Routes.family,
    () => signedInApp(family: familyList([reemPerson])),
  ),
  Shot(
    'family-charts',
    Routes.charts,
    () => withCharts([
      foundChart(
        'ريم',
        id: 'e0000000-0000-4000-8000-000000000002',
        state: 'linked',
      ),
      foundChart('سلمى'),
    ]),
  ),
  Shot('family-noCharts', Routes.charts, () => withCharts(const [])),
  Shot(
    'family-chartsHere',
    Routes.charts,
    () =>
        withCharts([foundChart('سلمى')])
          ..api.answers[sessionPath] = (200, accountSession(inOneClinic: true)),
  ),
  Shot(
    'family-noChartsHere',
    Routes.charts,
    () =>
        withCharts(const [])
          ..api.answers[sessionPath] = (200, accountSession(inOneClinic: true)),
  ),
  Shot(
    'family-match',
    Routes.chart(chartId),
    () => withCharts([foundChart('سلمى')]),
  ),
  Shot(
    'family-noMatch',
    Routes.chart(chartId),
    () => linking((409, refusal('no_match', {'attemptsLeft': 2}))),
    tryYear,
  ),
  Shot(
    'family-receptionNeeded',
    Routes.chart(chartId),
    () => linking((
      409,
      refusal('reception_needed', {'clinicPhone': '+963212123456'}),
    )),
    tryYear,
  ),
  Shot(
    'family-matched',
    Routes.chart(chartId),
    () => linking((201, chartLink())),
    tryYear,
  ),
  Shot('family-person', Routes.person(salma), signedInApp),
  Shot('family-personNone', Routes.person(karim), signedInApp),
  Shot('family-self', Routes.person(reem), signedInApp),
  Shot('family-unlink', Routes.person(salma), signedInApp, (tester, _) async {
    await press(tester, 'إزالة');
  }),
  Shot('family-remove', Routes.person(salma), signedInApp, (tester, _) async {
    await press(tester, 'أزلها من عائلتي');
  }),
  Shot('family-adult', Routes.person(ahmad), signedInApp),
  Shot('family-askConsent', Routes.consent(ahmad), signedInApp),
  Shot('family-waitReception', Routes.consentAtClinic(ahmad), signedInApp),
  Shot('family-typeCode', Routes.consentCode(ahmad), signedInApp),
  Shot('family-codeOld', Routes.consentCode(ahmad), signedInApp, (
    tester,
    app,
  ) async {
    app.api.answers['$personsPath/$ahmad/consent'] = (
      409,
      refusal('code_invalid'),
    );
    await type(tester, 'الرمز', '730518');
    await press(tester, 'افتح الملف');
  }),
  Shot('family-opened', Routes.consentCode(ahmad), signedInApp, (
    tester,
    app,
  ) async {
    app.api.answers['$personsPath/$ahmad/consent'] = (201, ahmadPerson);
    await type(tester, 'الرمز', '730518');
    await press(tester, 'افتح الملف');
  }),
  Shot(
    'family-soon18',
    Routes.person(ahmad),
    () => signedInApp(family: familyList([reemPerson, adult])),
  ),
  Shot('family-iList', Routes.viewers, () {
    return signedInApp()
      ..api.answers[viewersPath] = (
        200,
        {
          'items': [fileViewer()],
          'unavailable': const <String>[],
        },
      );
  }),
  Shot('family-iNone', Routes.viewers, () {
    return signedInApp()
      ..api.answers[viewersPath] = (
        200,
        {'items': const <Object>[], 'unavailable': const <String>[]},
      );
  }),
  const Shot('family-iAsk', Routes.viewersGive, signedInApp),
  Shot('family-iCode', Routes.viewersGive, signedInApp, (tester, app) async {
    app.api.answers['$viewersPath/codes'] = (
      201,
      {'code': '730518', 'expiresAt': '2026-12-20T08:10:00.000Z'},
    );
    await press(tester, 'أوافق، أظهر الرمز');
  }),
];

void main() => takeShots([...start, ...family]);
