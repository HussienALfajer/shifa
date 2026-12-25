// Every screen of the shell, on a small phone and at twice the text size, in
// both themes (spec A-11b, criterion 33): nothing overflows, targets are 48 dp
// and named. Contrast is checked on the colours themselves (packages/tokens):
// Flutter's guideline samples the soft edges of thin Arabic letters.
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/pictures.dart';
import 'shell_test.dart' show keepAppointment;

typedef Shot = ({String name, String at, TestApp Function() app, String? tap});

TestApp _with(Map<String, Object?> config, {FakePhone? phone}) =>
    TestApp(phone: phone)..api.answers[configPath] = (200, config);

final shots = <Shot>[
  (name: 'home', at: Routes.home, app: signedInApp, tap: null),
  (name: 'account', at: Routes.account, app: signedInApp, tap: null),
  (name: 'inbox', at: Routes.inbox, app: signedInApp, tap: null),
  (
    name: 'about',
    at: Routes.about,
    app: () => _with({'supportPhone': '000'}),
    tap: null,
  ),
  (name: 'licences', at: Routes.licences, app: signedInApp, tap: null),
  (
    name: 'update',
    at: Routes.home,
    app: () => _with({'oldest': '2.0.0'}),
    tap: null,
  ),
  (
    name: 'saved',
    at: Routes.home,
    app: () => _with({'oldest': '2.0.0'}),
    tap: 'افتح مواعيدي المحفوظة',
  ),
  (
    name: 'phone-old',
    at: Routes.home,
    app: () =>
        _with({'oldest': '2.0.0', 'minSdk': 26}, phone: FakePhone(sdk: 24)),
    tap: null,
  ),
  (
    name: 'maintenance',
    at: Routes.home,
    app: () => _with({'maintenanceUntil': '2026-12-20T09:30:00Z'}),
    tap: null,
  ),
  (
    name: 'failed',
    at: Routes.home,
    app: () => TestApp()..disk.keys.unreadable = true,
    tap: null,
  ),
  (name: 'not-found', at: '/nowhere', app: signedInApp, tap: null),
];

void main() {
  setUpAll(loadShifaFonts);

  for (final shot in shots) {
    for (final (look, size, scale, brightness) in [
      ('phone', const Size(390, 844), 1.0, Brightness.light),
      ('dark', const Size(390, 844), 1.0, Brightness.dark),
      ('small-big', const Size(320, 640), 2.0, Brightness.light),
    ]) {
      testWidgets('${shot.name} · $look', (tester) async {
        final semantics = tester.ensureSemantics();
        final app = shot.app();
        await app.pump(
          tester,
          size: size,
          textScale: scale,
          brightness: brightness,
          at: shot.at,
        );
        if (shot.tap case final words?) {
          await keepAppointment(tester, app);
          await tester.tap(find.text(words));
          await TestApp.settleScreen(tester);
        }
        await savePicture(tester, '${shot.name}-$look');
        await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
        await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
        semantics.dispose();
      });
    }
  }
}
