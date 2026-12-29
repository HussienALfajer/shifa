// Every state of «مخطط أسناني» (spec B-01b, criteria 12 to 14; drawings
// design/screens/dental-chart/app-*).
@Tags(['pictures'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/file_answers.dart';
import '../support/mouth_answers.dart';
import '../support/shots.dart';
import 'file_pictures_test.dart' show decoded, first, goOffline;

/// Opens it, goes back, and finds [then] at the next look.
Future<void> seenBefore(
  WidgetTester tester,
  TestApp app,
  Future<void> Function() then,
) async {
  await press(tester, 'مخطط أسناني');
  await decoded(tester, app);
  await androidBack(tester);
  await then();
  await press(tester, 'مخطط أسناني');
  await decoded(tester, app);
}

/// A later copy of the same mouth is on the server.
void sendNewer(TestApp app) {
  final row = {...teethRow, 'editedAt': '2026-12-18T09:00:00.000Z'};
  app.api.answers[papersPath] = (200, paperList([row, rxRow]));
  app.api.answers['$papersPath/$teeth'] = (
    200,
    mouthDetail(row, {...calmMouth, 'takenOn': '2026-12-18'}),
  );
}

void main() => takeShots([
  const Shot('mouth-row', Routes.file, mouthApp),
  Shot('mouth-adult', Routes.paper(teeth), mouthApp, decoded),
  Shot('mouth-told', Routes.paper(teeth), mouthApp, (tester, app) async {
    await decoded(tester, app);
    tester.widget<ShifaMouth>(find.byType(ShifaMouth)).onTooth(46);
    await tester.pumpAndSettle();
  }),
  Shot('mouth-child', Routes.paper(salmaTeeth), mouthApp, decoded),
  Shot('mouth-calm', Routes.paper(teeth), () => mouthApp(calmMouth), decoded),
  Shot(
    'mouth-empty',
    Routes.paper(teeth),
    () => mouthApp(mouth(const [])),
    decoded,
  ),
  Shot('mouth-newer', Routes.file, mouthApp, (tester, app) async {
    await seenBefore(tester, app, () async => sendNewer(app));
  }),
  Shot('mouth-newer-offline', Routes.file, mouthApp, (tester, app) async {
    await seenBefore(tester, app, () async {
      sendNewer(app);
      app.container.read(resumedProvider.notifier).returned();
      await TestApp.settleScreen(tester);
      await goOffline(tester, app);
    });
  }),
  Shot('mouth-offline', Routes.file, mouthApp, (tester, app) async {
    await goOffline(tester, app);
    await press(tester, 'مخطط أسناني');
  }),
  Shot(
    'mouth-withdrawn',
    Routes.paper(teeth),
    () =>
        mouthApp()
          ..api.answers['$papersPath/$teeth'] = (410, refusal('withdrawn')),
  ),
  Shot(
    'mouth-failed',
    Routes.paper(teeth),
    () => mouthApp()..api.answers['$papersPath/$teeth'] = (500, const {}),
  ),
  const Shot('paper-newer-kind', Routes.file, _newerKind),
  Shot('paper-newer-kind-open', Routes.file, _newerKind, (tester, app) async {
    await first(tester, 'حدّث التطبيق لترى هذه الورقة');
  }),
]);

TestApp _newerKind() => fileApp(
  papers: paperList([paperRow(teeth, kind: 'gum_chart', isNew: true), rxRow]),
);
