// What arrives through the push service and what its buttons do (spec A-11b,
// criteria 28 to 30, 45, 58): the words are the app's own, over the ids of the
// push; «إلغاء» waits ten seconds.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/notice_tray.dart';
import 'package:patient_app/src/api/push.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/notices/behind.dart';
import 'package:patient_app/src/notices/notice_presses.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/settings_answers.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

final Map<String, String> reminderPush = {
  'event': 'reminder',
  'messageId': messageOf(7),
  'appointmentId': salmaNext,
  'updatedAt': '2026-12-21T07:15:00.000Z',
};

const confirmPath = '$salmaPath/confirm';
const cancelPath = '$salmaPath/cancel';

/// The open app with Salma's reminder on its lock screen.
Future<(TestApp, Notice)> reminded(WidgetTester tester) async {
  final app = settingsApp(inbox: [salmaReminder]);
  await app.pump(tester);
  app.push.arrive(reminderPush);
  await TestApp.settleScreen(tester);
  return (app, app.tray.notices[messageOf(7)]!);
}

List<String> labels(Notice notice) => [
  for (final button in notice.buttons) button.label,
];

final Json reemReminder = inboxLine(
  8,
  'reminder',
  subject: {'startsAt': '2026-12-24T09:30:00.000Z'},
  target: ('appointment', reemToday),
);

void main() {
  testWidgets('a reminder is drawn with a name, a time and two buttons', (
    tester,
  ) async {
    final (app, notice) = await reminded(tester);
    expect(notice.title, 'موعد سلمى غدًا');
    expect(notice.text, contains('مجمع النجار الطبي'));
    expect(notice.text, contains('10:15'));
    expect(labels(notice), ['تأكيد', 'إلغاء']);
    expect(notice.lasts, const Duration(hours: 23, minutes: 15));
    expect(app.api.sent('POST', receiptsPath), {
      'messageIds': [messageOf(7)],
    });
  });

  testWidgets('«تأكيد» confirms without opening the app', (tester) async {
    final (app, _) = await reminded(tester);
    app.api.answers['POST $confirmPath'] = (200, salmaVisit());
    app.tray.press(messageOf(7), 'confirm');
    await TestApp.settleScreen(tester);
    expect(
      app.api.sent('POST', confirmPath)['expectedUpdatedAt'],
      '2026-12-21T07:15:00.000Z',
    );
    expect(app.tray.notices[messageOf(7)]!.title, 'أكّدت حضور سلمى');
    expect(app.tray.notices[messageOf(7)]!.buttons, isEmpty);
  });

  testWidgets('«تأكيد» of what moved meanwhile says so', (tester) async {
    final (app, _) = await reminded(tester);
    app.api.answers['POST $confirmPath'] = refused('stale');
    app.tray.press(messageOf(7), 'confirm');
    await TestApp.settleScreen(tester);
    final notice = app.tray.notices[messageOf(7)]!;
    expect(notice.title, 'لم يصل تأكيد الحضور');
    expect(labels(notice), ['افتح الموعد']);
  });

  group('«إلغاء»', () {
    testWidgets('is sent after ten seconds, not before', (tester) async {
      final (app, _) = await reminded(tester);
      app.api.answers['POST $cancelPath'] = (200, salmaVisit());
      app.tray.press(messageOf(7), 'cancel');
      await tester.runAsync(pumpEventQueue);
      await tester.pump();
      expect(app.tray.counting!.title, 'يُلغى موعد سلمى بعد 10 ثوانٍ');
      expect(labels(app.tray.counting!), ['تراجع']);
      expect(app.tray.notices, isEmpty);
      app.disk.clock.advanceBy(const Duration(seconds: 9));
      await tester.pump(const Duration(seconds: 9));
      await tester.runAsync(pumpEventQueue);
      expect(asked(app, 'POST', cancelPath), 0);
      app.disk.clock.advanceBy(const Duration(seconds: 2));
      await tester.pump(const Duration(seconds: 2));
      await TestApp.settleScreen(tester);
      expect(asked(app, 'POST', cancelPath), 1);
      expect(app.tray.counting, isNull);
      final said = app.tray.notices[messageOf(7)]!;
      expect(said.title, 'أُلغي موعد سلمى');
      expect(labels(said), ['احجز موعدًا آخر']);
    });

    testWidgets('«تراجع» takes it back, and the reminder returns', (
      tester,
    ) async {
      final (app, _) = await reminded(tester);
      app.tray.press(messageOf(7), 'cancel');
      await tester.runAsync(pumpEventQueue);
      app.disk.clock.advanceBy(const Duration(seconds: 4));
      await tester.pump(const Duration(seconds: 4));
      await tester.runAsync(pumpEventQueue);
      app.tray.undo();
      await tester.runAsync(pumpEventQueue);
      app.disk.clock.advanceBy(const Duration(seconds: 30));
      await tester.pump(const Duration(seconds: 30));
      await TestApp.settleScreen(tester);
      expect(asked(app, 'POST', cancelPath), 0);
      expect(app.tray.counting, isNull);
      final back = app.tray.notices[messageOf(7)]!;
      expect(back.title, 'موعد سلمى غدًا');
      expect(labels(back), ['تأكيد', 'إلغاء']);
      // Until the appointment, as before, and not from now on.
      const left = Duration(hours: 23, minutes: 14, seconds: 56);
      expect(back.lasts, left);
    });

    testWidgets('pressed twice asks once, and «تراجع» takes it all back', (
      tester,
    ) async {
      final (app, _) = await reminded(tester);
      app.tray
        ..press(messageOf(7), 'cancel')
        ..press(messageOf(7), 'cancel');
      await tester.runAsync(pumpEventQueue);
      await tester.pump(const Duration(seconds: 2));
      await tester.runAsync(pumpEventQueue);
      final waits = await tester.runAsync(
        app.container.read(storeProvider).pending,
      );
      expect(waits, hasLength(1));
      app.tray.undo();
      await tester.runAsync(pumpEventQueue);
      app.disk.clock.advanceBy(const Duration(seconds: 30));
      await tester.pump(const Duration(seconds: 30));
      await TestApp.settleScreen(tester);
      expect(asked(app, 'POST', cancelPath), 0);
    });

    testWidgets('acts on the notice it stands under', (tester) async {
      final app = settingsApp(inbox: [salmaReminder, reemReminder]);
      app.api.answers['POST $confirmPath'] = (200, salmaVisit());
      await app.pump(tester);
      app.push
        ..arrive(reminderPush)
        ..arrive({
          ...reminderPush,
          'messageId': messageOf(8),
          'appointmentId': reemToday,
        });
      await TestApp.settleScreen(tester);
      expect(app.tray.notices, hasLength(2));
      app.tray.press(messageOf(7), 'confirm');
      await TestApp.settleScreen(tester);
      expect(asked(app, 'POST', confirmPath), 1);
      expect(asked(app, 'POST', '$appointmentsPath/$reemToday/confirm'), 0);
    });

    testWidgets('without a connection it waits and says so', (tester) async {
      final (app, _) = await reminded(tester);
      await line(tester, app, on: false);
      app.tray.press(messageOf(7), 'cancel');
      await tester.runAsync(pumpEventQueue);
      app.disk.clock.advanceBy(NoticePresses.undoFor * 2);
      await tester.pump(NoticePresses.undoFor * 2);
      await TestApp.settleScreen(tester);
      expect(
        app.tray.notices[messageOf(7)]!.title,
        'يُلغى موعد سلمى حين يعود الاتصال',
      );
      app.api.answers['POST $cancelPath'] = (200, salmaVisit());
      final before = asked(app, 'POST', cancelPath);
      await line(tester, app, on: true);
      expect(asked(app, 'POST', cancelPath), before + 1);
    });

    testWidgets('past the deadline it is refused, and the clinic is named', (
      tester,
    ) async {
      final (app, _) = await reminded(tester);
      app.api.answers['POST $cancelPath'] = refused('too_late');
      app.tray.press(messageOf(7), 'cancel');
      await tester.runAsync(pumpEventQueue);
      app.disk.clock.advanceBy(NoticePresses.undoFor * 2);
      await tester.pump(NoticePresses.undoFor * 2);
      await TestApp.settleScreen(tester);
      final said = app.tray.notices[messageOf(7)]!;
      expect(said.title, 'لم يُلغَ الموعد');
      expect(labels(said), ['افتح الموعد']);
    });
  });

  group('the live turn', () {
    final live = {'event': 'turn', 'appointmentId': reemToday};
    const tag = 'turn';

    Future<TestApp> followed(WidgetTester tester, Json turn) async {
      final app = settingsApp();
      app.api.answers[turnPath] = (200, turn);
      await app.pump(tester);
      app.push.arrive(live);
      await TestApp.settleScreen(tester);
      return app;
    }

    testWidgets('goes on in one silent notice, in place', (tester) async {
      final app = await followed(
        tester,
        turnNow({'ahead': 5, 'aheadEstimated': false, 'now': 25}),
      );
      final notice = app.tray.notices[tag]!;
      expect(notice.title, contains('أمام ريم'));
      expect(notice.title, contains('5'));
      expect(notice.text, contains('رقمها 31'));
      expect(notice.text, contains('الآن 25'));
      expect(notice.quiet, isTrue);
      expect(notice.stays, isTrue);
      expect(notice.progress, 5);
      answerTurn(app, turnNow({'ahead': 2, 'now': 28}));
      app.push.arrive(live);
      await TestApp.settleScreen(tester);
      expect(app.tray.notices.keys, [tag]);
      expect(app.tray.notices[tag]!.progress, 8);
      expect(
        app.api.requests.where((r) => r.uri.path == receiptsPath),
        isEmpty,
        reason: 'silent news needs no receipt',
      );
    });

    testWidgets('goes with everything of that turn when it is over', (
      tester,
    ) async {
      final app = await followed(tester, turnNow());
      app.push.arrive({
        'event': 'turn_near',
        'messageId': messageOf(1),
        'appointmentId': reemToday,
      });
      await TestApp.settleScreen(tester);
      expect(app.tray.notices, hasLength(2));
      expect(app.tray.notices[messageOf(1)]!.title, 'اقترب دور ريم');
      app.push.arrive({'event': 'turn_over', 'appointmentId': reemToday});
      await TestApp.settleScreen(tester);
      expect(app.tray.notices, isEmpty);
    });

    testWidgets('can be switched off', (tester) async {
      final app = await followed(tester, turnNow());
      expect(app.tray.notices, hasLength(1));
      await tester.runAsync(
        () => app.container
            .read(thisPhoneProvider.notifier)
            .followTurn(on: false),
      );
      await TestApp.settleScreen(tester);
      expect(app.tray.notices, isEmpty);
      expect(app.api.sent('PUT', thisDevicePath)['liveTurn'], isFalse);
      app.push.arrive(live);
      await TestApp.settleScreen(tester);
      expect(app.tray.notices, isEmpty);
    });
  });

  testWidgets('newer news of an appointment replaces the older', (
    tester,
  ) async {
    final (app, _) = await reminded(tester);
    app.api.answers[inboxPath] = (
      200,
      inboxPage([
        inboxLine(
          8,
          'moved',
          person: salma,
          subject: {'startsAt': '2026-12-24T09:30:00.000Z'},
          target: ('appointment', salmaNext),
        ),
        salmaReminder,
      ]),
    );
    app.push.arrive({
      'event': 'moved',
      'messageId': messageOf(8),
      'appointmentId': salmaNext,
    });
    await TestApp.settleScreen(tester);
    expect(app.tray.notices.keys, [messageOf(8)]);
    final notice = app.tray.notices[messageOf(8)]!;
    expect(notice.title, 'تغيّر وقت موعد سلمى');
    expect(notice.text, contains('12:30'));
  });

  testWidgets('a paper is never named on the lock screen', (tester) async {
    final app = settingsApp();
    await app.pump(tester);
    app.push.arrive({
      'event': 'paper_ready',
      'messageId': messageOf(6),
      'paperId': paperOne,
    });
    await TestApp.settleScreen(tester);
    final notice = app.tray.notices[messageOf(6)]!;
    expect(notice.title, 'ورقة جديدة من العيادة');
    expect(notice.text, 'ريم · مجمع النجار الطبي');
  });

  testWidgets('without the inbox the plain words of the server stand', (
    tester,
  ) async {
    final app = settingsApp();
    await app.pump(tester);
    app.api.answers[inboxPath] = (500, null);
    app.push.arrive({
      ...reminderPush,
      'title': 'تذكير بموعد',
      'text': 'افتح التطبيق لتراه',
    });
    await TestApp.settleScreen(tester);
    expect(app.tray.notices[messageOf(7)]!.title, 'تذكير بموعد');
  });

  testWidgets('over what the system drew it is silent and alone', (
    tester,
  ) async {
    final app = settingsApp(inbox: [salmaReminder]);
    await app.pump(tester);
    app.tray.systems.add(messageOf(7));
    await tester.runAsync(
      () => doBehind(app.container.read, {
        ...reminderPush,
        'work': 'push',
        'drawn': 'yes',
      }),
    );
    await TestApp.settleScreen(tester);
    expect(app.tray.systems, isEmpty);
    expect(app.tray.notices[messageOf(7)]!.quiet, isTrue);
  });

  testWidgets('«تفضّل» stands for five minutes', (tester) async {
    final app = settingsApp(
      inbox: [
        inboxLine(
          3,
          'turn_called',
          subject: {'room': 'العيادة 2'},
          target: ('appointment', reemToday),
        ),
      ],
    );
    await app.pump(tester);
    app.push.arrive({
      'event': 'turn_called',
      'messageId': messageOf(3),
      'appointmentId': reemToday,
    });
    await TestApp.settleScreen(tester);
    expect(app.tray.notices[messageOf(3)]!.lasts, const Duration(minutes: 5));
  });

  testWidgets('a press opens what it is about', (tester) async {
    final (app, _) = await reminded(tester);
    app.tray.press(messageOf(7));
    await TestApp.settleScreen(tester);
    expect(find.text('ألغِ الموعد'), findsOneWidget);
  });

  testWidgets('one that started the app leads there too', (tester) async {
    final app = settingsApp();
    app.push.start = const Push({'event': 'new_device'});
    await app.pump(tester);
    expect(find.textContaining('Xiaomi Redmi 12'), findsOneWidget);
  });

  testWidgets('after signing out nothing stays and nothing is drawn', (
    tester,
  ) async {
    final (app, _) = await reminded(tester);
    await tester.runAsync(app.container.read(appGateProvider.notifier).signOut);
    await TestApp.settleScreen(tester);
    expect(app.tray.notices, isEmpty);
    expect(app.push.forgotten, 1);
    expect(app.phone.pushesForgotten, 1);
    app.tray.systems.add(messageOf(7));
    app.push.arrive(reminderPush);
    await TestApp.settleScreen(tester);
    expect(app.tray.notices, isEmpty);
    expect(app.tray.systems, isEmpty);
  });
}
