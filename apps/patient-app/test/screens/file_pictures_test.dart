// Every state of the boards `A11bFile` and `A11bHealth` (spec A-11b, criteria
// 5, 21 to 27, 33, 41, 42, 48 to 50, 61).
@Tags(['pictures'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/routes.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/file_answers.dart';
import '../support/shots.dart';

Future<void> lock(WidgetTester tester, TestApp app) async {
  await tester.runAsync(
    () => app.container.read(fileLockSettingProvider.notifier).turn(on: true),
  );
  await TestApp.settleScreen(tester);
}

Future<void> goOffline(WidgetTester tester, TestApp app) async {
  app.api.offline = true;
  app.network.joined(false);
  await TestApp.settleScreen(tester);
}

/// Presses the first of several that say [text]: the people stand above the
/// kinds, and the newest paper above the older ones.
Future<void> first(WidgetTester tester, String text) async {
  await tester.tap(find.text(text).first);
  await TestApp.settleScreen(tester);
}

/// Lets a picture be decoded, which takes the phone a real moment.
Future<void> decoded(WidgetTester tester, TestApp app) async {
  await tester.runAsync(
    () => Future<void>.delayed(const Duration(milliseconds: 200)),
  );
  await tester.pumpAndSettle();
}

/// A paper that answers [read], and [file] for its bytes.
TestApp rxApp({(int, Object?)? read, (int, Object?)? file}) {
  final app = fileApp();
  if (read != null) app.api.answers['$papersPath/$rx'] = read;
  if (file != null) app.api.answers['$papersPath/$rx/file'] = file;
  return app;
}

void main() => takeShots([
  const Shot('file-list', Routes.file, fileApp),
  Shot(
    'file-all',
    Routes.file,
    fileApp,
    (tester, app) => first(tester, 'الكل'),
  ),
  Shot(
    'file-empty-kind',
    Routes.file,
    fileApp,
    (tester, app) => press(tester, 'إجازات'),
  ),
  Shot('file-empty', Routes.file, () => fileApp(papers: paperList(const []))),
  Shot('file-closed', Routes.file, fileApp, (tester, app) async {
    await press(tester, 'أحمد');
  }),
  Shot(
    'file-no-link',
    Routes.file,
    fileApp,
    (tester, app) => press(tester, 'كريم'),
  ),
  Shot('file-offline', Routes.file, fileApp, (tester, app) async {
    // One was opened before, and still opens.
    await first(tester, 'وصفة طبية');
    await androidBack(tester);
    await goOffline(tester, app);
  }),
  Shot(
    'file-missing',
    Routes.file,
    () => fileApp(papers: paperList([rxRow], unavailable: ['مركز النور'])),
  ),
  const Shot('file-locked', Routes.file, fileApp, lock),
  Shot('file-lock-failed', Routes.file, fileApp, (tester, app) async {
    app.device.passes = false;
    await lock(tester, app);
    await press(tester, 'افتح ببصمتك أو قفل هاتفك');
  }),
  Shot('paper-rx', Routes.paper(rx), fileApp),
  Shot('paper-share', Routes.paper(rx), fileApp, (tester, app) async {
    await tester.tap(find.bySemanticsLabel('مشاركة'));
    await TestApp.settleScreen(tester);
  }),
  Shot('paper-pharmacy', Routes.pharmacy(rx), fileApp),
  Shot('paper-summary', Routes.paper(visit), fileApp),
  Shot(
    'paper-edited',
    Routes.paper(visit),
    () => fileApp()
      ..api.answers['$papersPath/$visit'] = (
        200,
        paperDetail(
          {...visitRow, 'editedAt': '2026-12-18T09:00:00.000Z'},
          summary: summaryWords(
            changed: [
              {
                'field': 'follow_up',
                'before': 'بعد 10 أيام.',
                'after': 'بعد 7 أيام.',
              },
            ],
          ),
        ),
      ),
  ),
  Shot('paper-attachment', Routes.paper(scan), fileApp, decoded),
  Shot('paper-cancelled', Routes.paper(oldRx), fileApp),
  Shot(
    'paper-withdrawn',
    Routes.paper(rx),
    () => rxApp(read: (410, refusal('withdrawn'))),
  ),
  Shot('paper-broken', Routes.paper(rx), () => rxApp(file: (200, pngBytes))),
  Shot('paper-offline', Routes.paper(rx), () => rxApp()..api.offline = true),
  Shot('health-mine', Routes.health(reem), healthApp),
  Shot('health-blank', Routes.health(reem), () => healthApp(health())),
  Shot(
    'health-read-only',
    Routes.health(reem),
    () => healthApp({...reemHealth, 'readOnly': true}),
  ),
  Shot('health-allergies', Routes.healthTopic(reem, 'allergies'), healthApp),
  Shot('health-medicines', Routes.healthTopic(reem, 'medicines'), healthApp),
  Shot('health-blood', Routes.healthTopic(reem, 'blood'), healthApp),
  Shot('health-sharing', Routes.healthSharing(reem), healthApp),
  Shot(
    'health-stop',
    Routes.healthSharing(reem),
    healthApp,
    (tester, app) => press(tester, 'مجمع النجار الطبي'),
  ),
  Shot('health-waiting', Routes.healthTopic(reem, 'medicines'), healthApp, (
    tester,
    app,
  ) async {
    await goOffline(tester, app);
    await press(tester, 'لا أعرف');
    await press(tester, 'احفظ');
  }),
  Shot(
    'openings',
    Routes.openings(reem),
    () => signedInApp()..api.answers[openingsPath] = (200, reemOpenings),
  ),
  Shot(
    'openings-empty',
    Routes.openings(reem),
    () =>
        signedInApp()..api.answers[openingsPath] = (200, openingList(const [])),
  ),
]);
