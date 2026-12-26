// Somebody asks for the account at a reception (ADR-0069; spec A-11b, criteria
// 1, 69, 74): its phones say so and when, and what the app then asks by itself
// is not its holder's use, which would refuse the request unseen.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/api/api_client.dart';
import 'package:patient_app/src/app/routes.dart';

import '../support/app.dart';
import '../support/settings_answers.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

const confirmPath = '$salmaPath/confirm';

/// The paths that were asked for in the app's own name since [from].
Set<String> ownWork(TestApp app, {int from = 0}) => {
  for (final request in app.api.requests.skip(from))
    if (request.headers[ownWorkHeader] == '1') request.path,
};

void main() {
  testWidgets('what the app asks by itself says so, a press does not', (
    tester,
  ) async {
    final app = settingsApp(inbox: [salmaReminder]);
    await app.pump(tester);
    expect(ownWork(app), isEmpty, reason: 'its holder opened it');
    final before = app.api.requests.length;
    app.push.arrive({
      'event': 'reminder',
      'messageId': messageOf(7),
      'appointmentId': salmaNext,
      'updatedAt': '2026-12-21T07:15:00.000Z',
    });
    await TestApp.settleScreen(tester);
    // The receipt, the words, and the appointment read again after the news.
    expect(ownWork(app, from: before), {receiptsPath, inboxPath, homePath});
    app.api.answers['POST $confirmPath'] = (200, salmaVisit());
    app.tray.press(messageOf(7), 'confirm');
    await TestApp.settleScreen(tester);
    expect(asked(app, 'POST', confirmPath), 1);
    expect(ownWork(app, from: before), isNot(contains(confirmPath)));
  });

  testWidgets('a new address of the phone is no use either', (tester) async {
    final app = settingsApp();
    await app.pump(tester);
    final before = app.api.requests.length;
    app.push.move('another-token');
    await TestApp.settleScreen(tester);
    expect(ownWork(app, from: before), {thisDevicePath});
  });

  testWidgets('its phones say who asks, when it is and how it ends', (
    tester,
  ) async {
    final app = settingsApp(inbox: [openingLine, deletionLine, deletedLine]);
    await app.pump(tester);
    for (final (n, event) in [
      (11, 'opening_asked'),
      (12, 'deletion_asked'),
      (13, 'deletion_asked'),
    ]) {
      app.push.arrive({'event': event, 'messageId': messageOf(n)});
      await TestApp.settleScreen(tester);
    }
    final [opening, deletion, begun] = [
      for (final n in [11, 12, 13]) app.tray.notices[messageOf(n)]!,
    ];
    expect(opening.title, 'هاتف جديد يطلب فتح حسابك');
    expect(opening.text, contains('يوم الخميس'));
    expect(opening.text, contains('فافتح التطبيق ليتوقف'));
    // Whoever asked for it with a new phone must not refuse it from the old.
    expect(opening.text, contains('فلا تفتح التطبيق على هذا الهاتف قبل ذلك'));
    expect(deletion.title, 'طُلب حذف حسابك');
    expect(deletion.text, contains('يوم الخميس'));
    expect(deletion.text, contains('فافتح التطبيق ليتوقف'));
    expect(deletion.text, contains('فلا تفتح التطبيق على هذا الهاتف قبل'));
    expect(begun.title, 'بدأ حذف حسابك');
    // Nothing to press that would lead nowhere: opening the app refuses it.
    for (final notice in [opening, deletion, begun]) {
      expect(notice.buttons, isEmpty);
    }
  });

  testWidgets('the inbox says that opening the app stops it', (tester) async {
    final app = settingsApp(inbox: [openingLine, deletionLine]);
    await app.pump(tester, at: Routes.inbox);
    expect(find.textContaining('فتحه يوقف الطلب'), findsNWidgets(2));
    expect(find.textContaining('فلا تفتح التطبيق'), findsNothing);
  });
}
