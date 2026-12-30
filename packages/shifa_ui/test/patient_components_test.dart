// The rules every component of the patient app keeps (A-11b-02, criterion
// 33): 48 dp for whatever is pressed, a name for TalkBack, and no overflow
// on a small phone at twice the text size, light and dark.
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shifa_ui/shifa_ui.dart';

import 'support/account_samples.dart';
import 'support/harness.dart';
import 'support/mouth_samples.dart';
import 'support/patient_samples.dart';
import 'support/plan_samples.dart';

/// The two phones of the drawings.
const _phones = [Size(390, 844), Size(320, 640)];

Future<void> _pump(
  WidgetTester tester,
  Widget child, {
  required Size size,
  double textScale = 1,
  ShifaThemeData? theme,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    harness(
      SingleChildScrollView(child: child),
      size: size,
      textScale: textScale,
      theme: theme,
      reduceMotion: true,
    ),
  );
}

void main() {
  for (final MapEntry(key: name, value: states) in {
    ...samples,
    ...accountSamples,
    ...mouthSamples,
    ...planSamples,
  }.entries) {
    group(name, () {
      for (final MapEntry(key: state, value: widget) in states.entries) {
        testWidgets('$state: pressed areas are 48 dp and named', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          for (final size in _phones) {
            await _pump(tester, widget, size: size);
            await expectLater(
              tester,
              meetsGuideline(androidTapTargetGuideline),
            );
            await expectLater(
              tester,
              meetsGuideline(labeledTapTargetGuideline),
            );
          }
          handle.dispose();
        });

        testWidgets('$state: fits both phones at every text size', (
          tester,
        ) async {
          for (final size in _phones) {
            for (final scale in [1.0, 1.3, 2.0]) {
              for (final theme in [
                ShifaThemeData.light(),
                ShifaThemeData.dark(),
              ]) {
                await _pump(
                  tester,
                  widget,
                  size: size,
                  textScale: scale,
                  theme: theme,
                );
                expect(
                  tester.takeException(),
                  isNull,
                  reason: '$size ×$scale ${theme.brightness}',
                );
              }
            }
          }
        });
      }
    });
  }
}
