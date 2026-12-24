// What the patient app's components do and what TalkBack hears (A-11b-02,
// criteria 33 and 36).
import 'dart:ui' show CheckedState, SemanticsFlags, Tristate;

import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shifa_ui/shifa_ui.dart';

import 'support/fixtures.dart';
import 'support/harness.dart';
import 'support/patient_samples.dart';

SemanticsData _data(WidgetTester tester, Finder finder) =>
    tester.getSemantics(finder).getSemanticsData();

SemanticsFlags _flags(WidgetTester tester, Finder finder) =>
    _data(tester, finder).flagsCollection;

void main() {
  group('ShifaAvatar', () {
    test('initials are the web Avatar’s', () {
      for (final person in people) {
        expect(shifaInitials(person.name), person.initials);
        expect(shifaInitials('  د. ${person.name} '), person.initials);
      }
      expect(shifaInitials('rami saleh'), 'RS');
      expect(shifaInitials(''), '');
      expect(shifaInitials('د.'), '');
    });

    test('one name has one hue, the web’s FNV-1a', () {
      // Computed with hueOf() of packages/ui/src/avatar/avatar.tsx.
      expect(
        [
          for (final name in ['a', 'ab', 'شفاء', 'rami saleh'])
            shifaAvatarHue(name),
        ],
        [4, 0, 4, 1],
      );
      expect(shifaAvatarHue(' ab '), shifaAvatarHue('ab'));
    });

    testWidgets('named by the person; silent beside a written name', (
      tester,
    ) async {
      await pumpPhone(tester, ShifaAvatar(name: people[0].name));
      expect(_data(tester, find.byType(ShifaAvatar)).label, people[0].name);
      await pumpPhone(
        tester,
        ShifaAvatar(name: people[0].name, decorative: true),
      );
      expect(find.bySemanticsLabel(people[0].name), findsNothing);
    });
  });

  group('ShifaTabBar', () {
    testWidgets('five tabs, the chosen one announced, each with its place', (
      tester,
    ) async {
      final seen = <int>[];
      await pumpPhone(
        tester,
        ShifaTabBar(tabs: tabs, selected: 1, onSelected: seen.add),
      );
      for (final tab in tabs) {
        await tester.tap(find.text(tab.label));
      }
      expect(seen, [0, 1, 2, 3, 4]);
      expect(
        _flags(tester, find.bySemanticsLabel('مواعيدي')).isSelected,
        Tristate.isTrue,
      );
      expect(
        _flags(tester, find.bySemanticsLabel('بحث')).isSelected,
        Tristate.isFalse,
      );
      // The first tab is at the logical start: the right.
      expect(
        tester.getCenter(find.text('الرئيسية')).dx,
        greaterThan(tester.getCenter(find.text('حسابي')).dx),
      );
    });
  });

  group('the turn', () {
    testWidgets('a card is one button that says every figure', (tester) async {
      var opened = 0;
      await pumpPhone(
        tester,
        ShifaTurnCard(
          number: 31,
          now: 27,
          ahead: 3,
          expected: '11:50',
          status: const ShifaBadge(
            label: 'الدور يتحرك',
            tone: ShifaStatusTone.info,
          ),
          about: people[0].name,
          onPressed: () => opened++,
        ),
      );
      final data = _data(tester, find.byType(ShifaTurnCard));
      expect(data.flagsCollection.isButton, isTrue);
      for (final words in ['رقمك\n31', 'الآن\n27', 'أمامك\n3', '11:50']) {
        expect(data.label, contains(words));
      }
      await tester.tap(find.byType(ShifaTurnCard));
      expect(opened, 1);
    });

    testWidgets('my number and the called number never shrink with the text', (
      tester,
    ) async {
      const view = ShifaTurnView(
        number: 31,
        now: 28,
        ahead: 2,
        status: ShifaBadge(label: 'الدور يتحرك', tone: ShifaStatusTone.info),
      );
      await pumpPhone(tester, view);
      final normal = tester.getSize(find.text('31')).height;
      await pumpPhone(
        tester,
        const SingleChildScrollView(child: view),
        textScale: 2,
      );
      expect(tester.getSize(find.text('31')).height, normal);
      expect(normal, ShifaTokens.textStyleTurnNumberSize);
    });

    testWidgets('the call is announced at once', (tester) async {
      await pumpPhone(
        tester,
        samples['call_view']!['called']!,
        reduceMotion: true,
      );
      final node = tester.getSemantics(
        find.bySemanticsLabel(RegExp('تفضّل إلى العيادة 2')),
      );
      final data = node.getSemanticsData();
      expect(data.flagsCollection.isLiveRegion, isTrue);
      expect(data.label, contains('31'));
    });
  });

  group('signature animations', () {
    for (final (name, widget) in [
      ('the call ring', const ShifaCallRing(number: 31)),
      ('the booked mark', const ShifaBookedMark()),
    ]) {
      testWidgets('$name plays once and rests', (tester) async {
        await pumpPhone(tester, Center(child: widget));
        expect(tester.hasRunningAnimations, isTrue);
        final frames = await tester.pumpAndSettle();
        expect(frames, greaterThan(5));
        expect(tester.hasRunningAnimations, isFalse);
      });

      testWidgets('$name is a still picture under reduced motion', (
        tester,
      ) async {
        await pumpPhone(tester, Center(child: widget), reduceMotion: true);
        expect(tester.hasRunningAnimations, isFalse);
        expect(find.byWidget(widget), findsOneWidget);
      });
    }

    testWidgets('a loading card breathes, and is still under reduced motion', (
      tester,
    ) async {
      await pumpPhone(tester, const ShifaSkeletonCard());
      expect(tester.hasRunningAnimations, isTrue);
      expect(
        _data(tester, find.bySemanticsLabel('جارٍ التحميل')).label,
        'جارٍ التحميل',
      );
      await pumpPhone(tester, const ShifaSkeletonCard(), reduceMotion: true);
      expect(tester.hasRunningAnimations, isFalse);
    });
  });

  group('ShifaDoctorCard', () {
    testWidgets('the heart and the card are two buttons', (tester) async {
      final kept = <bool>[];
      var opened = 0;
      await pumpPhone(
        tester,
        ShifaDoctorCard(
          name: 'د. ${people[1].name}',
          specialty: 'طب عام',
          place: 'حلب',
          next: 'الحجز بالهاتف فقط',
          favourite: true,
          onFavourite: kept.add,
          onPressed: () => opened++,
        ),
      );
      await tester.tap(find.bySemanticsLabel('أزل من المفضلة'));
      expect(kept, [false]);
      expect(opened, 0);
      await tester.tap(find.text('طب عام'));
      expect(kept, [false]);
      expect(opened, 1);
    });
  });

  group('choices', () {
    testWidgets('a person is read by the full name', (tester) async {
      final seen = <int>[];
      await pumpPhone(
        tester,
        ShifaChoiceBar(
          choices: family,
          selected: 0,
          onSelected: seen.add,
          label: 'الأشخاص',
        ),
      );
      final first = find.bySemanticsLabel(people[0].name);
      expect(_flags(tester, first).isSelected, Tristate.isFalse);
      await tester.tap(first);
      expect(seen, [1]);
    });

    testWidgets('an option is a radio', (tester) async {
      var chosen = 0;
      await pumpPhone(
        tester,
        ShifaOption(
          title: '3 مرضى',
          selected: true,
          onSelected: () => chosen++,
        ),
      );
      final flags = _flags(tester, find.byType(ShifaOption));
      expect(flags.isChecked, CheckedState.isTrue);
      expect(flags.isInMutuallyExclusiveGroup, isTrue);
      await tester.tap(find.byType(ShifaOption));
      expect(chosen, 1);
    });

    testWidgets('a closed day and a taken time are not pressed', (
      tester,
    ) async {
      final seen = <Object>[];
      await pumpPhone(
        tester,
        Column(
          children: [
            ShifaDayBar(days: days, selected: null, onSelected: seen.add),
            ShifaTimeGrid(
              title: 'صباحًا',
              times: times,
              selected: null,
              onSelected: seen.add,
            ),
          ],
        ),
      );
      await tester.tap(find.text('عطلة'), warnIfMissed: false);
      await tester.tap(find.text('10:45'), warnIfMissed: false);
      expect(seen, isEmpty);
      expect(_data(tester, find.bySemanticsLabel('10:45')).hint, 'محجوز');
      await tester.tap(find.text('الخميس'));
      await tester.tap(find.text('10:15'));
      expect(seen, [1, '10:15']);
    });

    testWidgets('a switch and a checkbox say what they are', (tester) async {
      final seen = <bool>[];
      await pumpPhone(
        tester,
        ShifaSwitch(label: 'تنبيه', value: true, onChanged: seen.add),
      );
      var flags = _flags(tester, find.byType(ShifaSwitch));
      expect((flags.isToggled, flags.isButton), (Tristate.isTrue, false));
      await tester.tap(find.byType(ShifaSwitch));
      await pumpPhone(
        tester,
        ShifaCheckbox(label: 'رقم 14', value: false, onChanged: seen.add),
      );
      flags = _flags(tester, find.byType(ShifaCheckbox));
      expect((flags.isChecked, flags.isButton), (CheckedState.isFalse, false));
      await tester.tap(find.byType(ShifaCheckbox));
      expect(seen, [false, true]);
    });
  });

  group('codes', () {
    testWidgets('cells read left to right and character by character', (
      tester,
    ) async {
      await pumpPhone(tester, const ShifaCodeCells(code: 'K7M4PX'));
      expect(
        tester.getCenter(find.text('K')).dx,
        lessThan(tester.getCenter(find.text('X')).dx),
      );
      final data = _data(tester, find.byType(ShifaCodeCells));
      expect((data.label, data.value), ('الرمز', 'K 7 M 4 P X'));
    });

    testWidgets('typing: Arabic digits turn Western, six complete it', (
      tester,
    ) async {
      final codes = <String>[];
      await pumpPhone(tester, ShifaCodeField(onCompleted: codes.add));
      await tester.tap(find.byType(ShifaCodeField));
      await tester.pump();
      await tester.enterText(find.byType(EditableText), '٧٣٠٥');
      await tester.pump();
      expect(find.text('7'), findsOneWidget);
      expect(codes, isEmpty);
      await tester.enterText(find.byType(EditableText), '73051299');
      expect(codes, ['730512']);
    });

    testWidgets('a wrong code says why', (tester) async {
      await pumpPhone(
        tester,
        ShifaCodeField(onCompleted: (_) {}, error: 'الرمز غير صحيح'),
      );
      expect(find.text('الرمز غير صحيح'), findsOneWidget);
      expect(
        _data(tester, find.bySemanticsLabel('رمز التحقق')).hint,
        'الرمز غير صحيح',
      );
    });
  });

  testWidgets('a warning and the offline band are announced', (tester) async {
    await pumpPhone(
      tester,
      const Column(
        children: [
          ShifaNotice(tone: ShifaStatusTone.warning, title: 'تأخر الطبيب'),
          ShifaOfflineBand(text: 'لا اتصال'),
          ShifaNotice(tone: ShifaStatusTone.info, title: 'معلومة'),
        ],
      ),
    );
    bool live(String words) =>
        _flags(tester, find.bySemanticsLabel(words)).isLiveRegion;
    expect(
      (live('تأخر الطبيب'), live('لا اتصال'), live('معلومة')),
      (true, true, false),
    );
  });
}
