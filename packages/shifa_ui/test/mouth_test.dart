// The still mouth (OD-335, slice B-01-08): its files hold what any mouth may
// need, a press finds its tooth, and the badges follow the approved drawing.
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shifa_ui/shifa_ui.dart';
import 'package:shifa_ui/src/widgets/mouth/still_jaw.dart';

import 'support/harness.dart';
import 'support/mouth_samples.dart';

/// Lets the pictures of the mouth be read and drawn.
Future<void> drawn(WidgetTester tester) async {
  for (var i = 0; i < 40; i++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    await tester.pump();
    final images = find.descendant(
      of: find.byType(ShifaMouth),
      matching: find.byType(RawImage),
    );
    if (images.evaluate().length ==
        2 * find.byType(ShifaMouth).evaluate().length) {
      return;
    }
  }
  fail('the mouth was not drawn');
}

StillJaw _jaw(String name) => StillJaw.read(
  ByteData.sublistView(File('assets/mouth/$name.bin').readAsBytesSync()),
);

void main() {
  const sides = ['M', 'O', 'D', 'B', 'L', 'V'];
  for (final (layout, mouth, others) in [
    ('permanent', adult, [55, 53, 63, 65, 75, 73, 83, 85]),
    ('mixed', child, [54, 15, 13, 52, 51, 23, 25, 45, 43, 82, 33, 35]),
    ('primary', small, <int>[]),
  ]) {
    test('$layout: every tooth has every picture', () {
      for (final (isUpper, name) in [(true, 'upper'), (false, 'lower')]) {
        final jaw = _jaw('$layout-$name');
        expect(jaw.high, isUpper ? 226 : 246);
        final numbers = [
          ...mouth.keys,
          ...others,
        ].where((n) => const {1, 2, 5, 6}.contains(n ~/ 10) == isUpper);
        for (final number in numbers) {
          final tooth = jaw[number]!;
          expect(tooth.cell.length, greaterThan(8));
          expect(tooth.edge.length, greaterThan(5));
          final around = Path()..addPolygon(tooth.cell, true);
          expect(around.contains(tooth.middle), isTrue, reason: '$number');
          for (final part in [
            'crown',
            'out',
            for (final side in sides) ...['fill$side', 'decay$side'],
          ]) {
            // What the front of a tooth hides from above has no picture.
            if (part.endsWith('V')) continue;
            expect(tooth.parts, contains(part), reason: '$number');
          }
          if (tooth.instead == null) continue;
          expect(
            tooth.parts.keys.where((p) => p.startsWith('instead')),
            // The first molar beside the last milk tooth has no other.
            hasLength(number % 10 == 5 ? 2 : 4),
            reason: '$number',
          );
        }
        for (final number in numbers.where((n) => jaw[n]!.instead == null)) {
          final parts = jaw[number]!.parts.keys;
          expect(parts, containsAll(['place', 'implant']), reason: '$number');
          expect(
            parts.where((p) => p.startsWith('gone')),
            // The last of a row has one neighbour only.
            hasLength(anyOf(2, 4)),
            reason: '$number',
          );
        }
      }
    });
  }

  group('badges', () {
    final tooth = _jaw('permanent-lower')[46]!;
    List<ShifaToothKind> kinds(ShifaToothMarks marks) => [
      for (final badge in tooth.badges(marks)) badge.kind,
    ];
    test('say what the paint does not', () {
      expect(kinds(const ShifaToothMarks()), isEmpty);
      expect(kinds(const ShifaToothMarks(isTreated: true)), [
        ShifaToothKind.has,
      ]);
      expect(
        kinds(const ShifaToothMarks(isTreated: true, isCrowned: true)),
        isEmpty,
      );
      expect(
        kinds(const ShifaToothMarks(decay: {ShifaToothSide.top})),
        isEmpty,
      );
      expect(kinds(const ShifaToothMarks(decay: {ShifaToothSide.neck})), [
        ShifaToothKind.found,
      ]);
      expect(kinds(const ShifaToothMarks(isMissing: true, isPlanned: true)), [
        ShifaToothKind.gone,
        ShifaToothKind.plan,
      ]);
      expect(
        kinds(const ShifaToothMarks(isImplant: true, isTreated: true)),
        isEmpty,
      );
    });

    test('of one tooth never lie on each other', () {
      for (final marks in const [
        ShifaToothMarks(isPlanned: true, dot: ShifaToothKind.found),
        ShifaToothMarks(isPlanned: true, decay: {ShifaToothSide.mesial}),
        ShifaToothMarks(
          isPlanned: true,
          isOut: true,
          dot: ShifaToothKind.watch,
        ),
      ]) {
        final [a, b] = tooth.badges(marks);
        expect((a.at - b.at).distance, greaterThan((a.size + b.size) / 2));
      }
    });
  });

  testWidgets('a press on a tooth, or on its mark, is that tooth', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final pressed = <int>[];
    await tester.pumpWidget(
      harness(
        SingleChildScrollView(child: mouthOf(adult, onTooth: pressed.add)),
      ),
    );
    await drawn(tester);
    final jaws = find.descendant(
      of: find.byType(ShifaMouth),
      matching: find.byType(AspectRatio),
    );
    for (final (i, name) in ['upper', 'lower'].indexed) {
      final jaw = _jaw('permanent-$name');
      final box = tester.getRect(jaws.at(i));
      final numbers = adult.keys.where((n) => (n < 30) == (i == 0)).toList();
      for (final number in numbers) {
        final tooth = jaw[number]!;
        for (final at in [
          tooth.middle,
          for (final badge in tooth.badges(adult[number]!)) badge.at,
        ]) {
          pressed.clear();
          await tester.tapAt(box.topLeft + at * (box.width / StillJaw.wide));
          expect(pressed, [number], reason: '$number at $at');
        }
      }
    }
  });

  testWidgets('a screen reader hears the legend and not the picture', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(
      harness(SingleChildScrollView(child: mouthOf(adult))),
    );
    await drawn(tester);
    expect(find.semantics.byLabel('يمينك'), findsNothing);
    expect(find.semantics.byLabel(RegExp('نراقبه')), findsAny);
    handle.dispose();
  });
}
