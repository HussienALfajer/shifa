import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:shifa_ui/shifa_ui.dart';

import 'app.dart';
import 'pictures.dart';

/// A state of a screen: the app that shows it, where, and how to get there.
class Shot {
  const new(this.name, this.at, this.app, [this.act]);

  /// As the drawing calls it.
  final String name;

  /// The address the app opens at.
  final String at;

  final TestApp Function() app;

  /// What is done before the screen is looked at.
  final Future<void> Function(WidgetTester tester, TestApp app)? act;
}

/// Looks at each of [shots] on a phone, in the dark, and on a small phone at
/// twice the text size (criterion 33): nothing overflows, targets are 48 dp
/// and named. Contrast is checked on the colours themselves
/// (packages/tokens): Flutter's guideline samples the soft edges of thin
/// Arabic letters.
void takeShots(List<Shot> shots) {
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
        await shot.act?.call(tester, app);
        await savePicture(tester, '${shot.name}-$look');
        await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
        await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
        semantics.dispose();
      });
    }
  }
}

/// Presses what says [text], wherever it has to be scrolled to.
Future<void> press(WidgetTester tester, String text) async {
  final found = find.text(text).hitTestable();
  final target = found.evaluate().isEmpty ? find.text(text).last : found.last;
  await tester.ensureVisible(target);
  await tester.pump();
  await tester.tap(target);
  await TestApp.settleScreen(tester);
}

/// Presses [text] on the treatment called [treatment].
Future<void> pressOf(WidgetTester tester, String treatment, String text) async {
  final target = find.descendant(
    of: find.ancestor(
      of: find.text(treatment),
      matching: find.byType(ShifaTreatment),
    ),
    matching: find.text(text),
  );
  await tester.ensureVisible(target);
  await tester.pump();
  await tester.tap(target);
  await TestApp.settleScreen(tester);
}

/// Types [text] into the field called [label].
Future<void> type(WidgetTester tester, String label, String text) async {
  final field = find.bySemanticsLabel(RegExp('^${RegExp.escape(label)}'));
  await tester.ensureVisible(field.first);
  await tester.tap(field.first);
  await tester.pump();
  tester.testTextInput.enterText(text);
  await tester.pump();
}

/// Leads to [route] as a button of the app would.
void goTo(WidgetTester tester, String route) {
  final app = tester.widget<WidgetsApp>(find.byType(WidgetsApp));
  (app.routerConfig! as GoRouter).go(route);
}

/// The phone's own back.
Future<void> androidBack(WidgetTester tester) async {
  await tester.binding.handlePopRoute();
  await TestApp.settleScreen(tester);
}
