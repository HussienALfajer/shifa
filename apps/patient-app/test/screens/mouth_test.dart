// «مخطط أسناني» as a patient meets it (spec B-01b, criteria 12 to 14): all of
// it in words, the phone's copy, and what an older app does with newer papers.
import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/papers/mouth.dart';
import 'package:patient_app/src/screens/file/mouth_page.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/file_answers.dart';
import '../support/mouth_answers.dart';
import '../support/shots.dart';
import 'file_pictures_test.dart' show decoded, first, goOffline;
import 'mouth_pictures_test.dart' show sendNewer;

const _tall = Size(390, 3000);

Future<List<String>> kept(WidgetTester tester, TestApp app) async =>
    (await tester.runAsync(() async {
      final docs = await app.container
          .read(storeProvider)
          .docs(openedPaperKind);
      return [for (final doc in docs) doc.id];
    }))!;

void main() {
  testWidgets('is a paper of its own, with its kind and its owner', (
    tester,
  ) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file, size: const Size(390, 2000));
    expect(find.text('مخطط أسناني'), findsOneWidget);
    await press(tester, 'الأسنان');
    expect(find.byType(ShifaPaperRow), findsOneWidget);
    await first(tester, 'الكل');
    expect(find.text('مخطط أسنان سلمى'), findsOneWidget);
    expect(find.text('مخطط أسناني'), findsOneWidget);
  });

  testWidgets('says every recorded tooth in words, the picture none', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final app = mouthApp();
    await app.pump(tester, at: Routes.paper(teeth), size: _tall);
    await decoded(tester, app);
    for (final number in [18, 28, 17, 16, 14, 23, 24, 25, 26, 48, 46, 44, 36]) {
      expect(
        find.semantics.byPredicate(
          (node) =>
              node.label.contains('السن\u00A0$number') &&
              node.getSemanticsData().hasAction(SemanticsAction.tap),
        ),
        findsOne,
        reason: '$number',
      );
    }
    // The tooth and the extra one beside it.
    expect(
      find.textContaining('السن\u00A011', findRichText: true),
      findsNWidgets(2),
    );
    expect(
      find.textContaining('السن\u00A047', findRichText: true),
      findsNothing,
    );
    expect(
      find.text('مخطط له: تنظيف الأسنان من القلح وتلميعها'),
      findsOneWidget,
    );
    expect(
      find.bySemanticsLabel(RegExp('مخطط له: تنظيف الجذور وحشوها، تاج')),
      findsOne,
    );
    expect(find.semantics.byLabel('يمينك'), findsNothing);
    expect(find.bySemanticsLabel('مشاركة'), findsNothing);
    semantics.dispose();
  });

  testWidgets('tells the pressed tooth, from the picture and from the list', (
    tester,
  ) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.paper(teeth), size: _tall);
    await decoded(tester, app);
    expect(find.textContaining('اضغط أي سن'), findsOneWidget);

    // The upper jaw's middle is the line between the two front teeth.
    final jaw = tester.getRect(
      find
          .descendant(
            of: find.byType(ShifaMouth),
            matching: find.byType(AspectRatio),
          )
          .first,
    );
    await tester.tapAt(jaw.topCenter + const Offset(-14, 34));
    await tester.pumpAndSettle();
    expect(
      tester.widget<ShifaToothTold>(find.byType(ShifaToothTold)).words,
      'مغطى بتاج.',
    );
    await tester.tapAt(jaw.topCenter + const Offset(14, 34));
    await tester.pumpAndSettle();
    expect(find.text('لا شيء مسجّل على هذا السن.'), findsOneWidget);

    await tester.tap(
      find.textContaining('سن زائد قرب', findRichText: true).first,
    );
    await tester.pumpAndSettle();
    expect(
      tester.widget<ShifaToothTold>(find.byType(ShifaToothTold)).words,
      'فيه حشوة.',
    );
    expect(tester.widget<ShifaMouth>(find.byType(ShifaMouth)).chosen, isNull);
    await press(tester, 'نخر (تسوّس) على وجه المضغ');
    expect(find.textContaining('نغطي السن بتاج يحميه'), findsOneWidget);
    expect(tester.widget<ShifaMouth>(find.byType(ShifaMouth)).chosen, 46);
    await press(tester, 'نخر (تسوّس) على وجه المضغ');
    expect(find.textContaining('اضغط أي سن'), findsOneWidget);
  });

  testWidgets('keeps what it tells in sight, at any size of words', (
    tester,
  ) async {
    for (final scale in [1.0, 2.0]) {
      final app = mouthApp();
      await app.pump(tester, at: Routes.paper(teeth), textScale: scale);
      await decoded(tester, app);
      await press(tester, 'عولجت جذوره');
      final told = tester.getRect(find.byType(ShifaToothTold));
      expect(told.top, greaterThan(0), reason: '×$scale');
      expect(told.bottom, lessThan(844), reason: '×$scale');
      expect(find.text('عولجت جذوره. مغطى بتاج.'), findsOneWidget);
    }
  });

  testWidgets('says that nothing is planned, or that nothing is recorded', (
    tester,
  ) async {
    await mouthApp(calmMouth).pump(tester, at: Routes.paper(teeth));
    expect(find.text('لا علاج مخطط له الآن.'), findsOneWidget);
    await mouthApp(emptyMouth).pump(tester, at: Routes.paper(teeth));
    expect(find.text('لا شيء مسجّل على الأسنان.'), findsOneWidget);
    expect(find.text('لا علاج مخطط له الآن.'), findsNothing);
  });

  testWidgets('opens again without a connection', (tester) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    await first(tester, 'مخطط أسناني');
    expect(await kept(tester, app), [teeth]);
    await androidBack(tester);
    await goOffline(tester, app);
    await first(tester, 'مخطط أسناني');
    expect(find.byType(MouthPage), findsOneWidget);
    expect(find.byType(NewerMouth), findsNothing);
  });

  testWidgets('shows a newer one only when it is asked for', (tester) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    await first(tester, 'مخطط أسناني');
    await androidBack(tester);
    sendNewer(app);
    app.container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
    expect(await kept(tester, app), [teeth]);

    await goOffline(tester, app);
    await first(tester, 'مخطط أسناني');
    expect(find.textContaining('اتصل بالإنترنت لتراها'), findsOneWidget);
    expect(find.text('اعرض الأحدث'), findsNothing);
    expect(find.textContaining('16/12/2026'), findsOneWidget);
    await androidBack(tester);

    app.api.offline = false;
    app.network.joined(true);
    await TestApp.settleScreen(tester);
    await first(tester, 'مخطط أسناني');
    expect(find.textContaining('16/12/2026'), findsOneWidget);
    await press(tester, 'اعرض الأحدث');
    expect(find.textContaining('18/12/2026'), findsOneWidget);
    expect(find.byType(NewerMouth), findsNothing);
  });

  testWidgets('taken back and sent again, the first one leaves the phone', (
    tester,
  ) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    await first(tester, 'مخطط أسناني');
    await androidBack(tester);
    // The server calls it a first one again: new, and changed never.
    app.container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
    expect(await kept(tester, app), isEmpty);
    await goOffline(tester, app);
    await first(tester, 'مخطط أسناني');
    expect(find.byType(MouthPage), findsNothing);
    expect(find.text('يحتاج المخطط اتصالًا'), findsOneWidget);
  });

  testWidgets('the newest one is not called an older one', (tester) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    // Sent after the list was read.
    final row = {...teethRow, 'editedAt': '2026-12-18T09:00:00.000Z'};
    app.api.answers['$papersPath/$teeth'] = (200, mouthDetail(row, calmMouth));
    await first(tester, 'مخطط أسناني');
    await androidBack(tester);
    await goOffline(tester, app);
    await first(tester, 'مخطط أسناني');
    expect(find.byType(MouthPage), findsOneWidget);
    expect(find.byType(NewerMouth), findsNothing);
  });

  testWidgets('says that there is a newer one, while it is open or refused', (
    tester,
  ) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    await first(tester, 'مخطط أسناني');
    sendNewer(app);
    final newer = app.api.answers['$papersPath/$teeth']!;
    app.api.answers['$papersPath/$teeth'] = (500, null);
    app.container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
    expect(find.byType(NewerMouth), findsOneWidget);
    await press(tester, 'اعرض الأحدث');
    expect(find.textContaining('16/12/2026'), findsOneWidget);
    app.api.answers['$papersPath/$teeth'] = newer;
    await press(tester, 'اعرض الأحدث');
    expect(find.textContaining('18/12/2026'), findsOneWidget);
    expect(find.byType(NewerMouth), findsNothing);
  });

  testWidgets('taken back while it is open, it leaves the screen', (
    tester,
  ) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    await first(tester, 'مخطط أسناني');
    app.api.answers[papersPath] = (200, paperList([rxRow]));
    app.api.answers['$papersPath/$teeth'] = (410, refusal('withdrawn'));
    app.container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
    expect(find.byType(MouthPage), findsNothing);
    expect(find.text('لم يعد هذا المخطط متاحًا'), findsOneWidget);
  });

  testWidgets('is nobody’s own while the family is unknown', (tester) async {
    final app = mouthApp()..api.answers[personsPath] = (500, null);
    await app.pump(tester, at: Routes.paper(salmaTeeth));
    expect(find.text('مخطط الأسنان'), findsWidgets);
    expect(find.text('مخطط أسناني'), findsNothing);
  });

  testWidgets('taken back leaves the phone', (tester) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    await first(tester, 'مخطط أسناني');
    await androidBack(tester);
    app.api.answers['$papersPath/$teeth'] = (410, refusal('withdrawn'));
    await first(tester, 'مخطط أسناني');
    expect(find.text('لم يعد هذا المخطط متاحًا'), findsOneWidget);
    expect(find.byType(MouthPage), findsNothing);
    expect(await kept(tester, app), isEmpty);
  });

  testWidgets('taken back goes at the next contact, unopened', (tester) async {
    final app = mouthApp();
    await app.pump(tester, at: Routes.file);
    await first(tester, 'مخطط أسناني');
    expect(await kept(tester, app), [teeth]);
    await androidBack(tester);
    app.api.answers[papersPath] = (200, paperList([rxRow]));
    app.container.read(resumedProvider.notifier).returned();
    await TestApp.settleScreen(tester);
    expect(await kept(tester, app), isEmpty);
    expect(find.text('مخطط أسناني'), findsNothing);
  });

  testWidgets('a kind of a newer app asks for an update and costs no paper', (
    tester,
  ) async {
    final app = fileApp(
      papers: paperList([paperRow(teeth, kind: 'gum_chart'), rxRow]),
    );
    await app.pump(tester, at: Routes.file);
    expect(find.text('وصفة طبية'), findsOneWidget);
    await first(tester, 'حدّث التطبيق لترى هذه الورقة');
    expect(find.textContaining('أقدم من أن تعرض'), findsOneWidget);
    expect(app.api.requests.where((r) => r.uri.path.endsWith(teeth)), isEmpty);
    await press(tester, 'حدّث التطبيق');
    expect(app.phone.opened, ['store']);
  });

  test('a bridge fills its gap, and a planned one does not', () {
    Map<int, ShifaToothMarks> drawn(String bridge) => {
      for (final t in MouthCopy.of(
        api.MouthCopy.fromJson(
          mouth([
            tooth(
              25,
              'ضرس',
              plan: [if (bridge == 'planned') 'جسر'],
              marks: {'gone': 'missing', 'bridge': bridge, 'pontic': true},
            ),
          ]),
        ),
      ).teeth)
        t.number: t.drawn,
    };
    expect(drawn('existing')[25]!.isMissing, isFalse);
    expect(drawn('existing')[25]!.isCrowned, isTrue);
    expect(drawn('planned')[25]!.isMissing, isTrue);
    expect(drawn('planned')[25]!.isPlanned, isTrue);
  });
}
