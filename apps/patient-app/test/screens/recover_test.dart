// An older account that comes to this phone: at once, or after a day while it
// is open on another one (spec A-11b, criterion 10, OD-296).
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/shots.dart';
import 'start_pictures_test.dart'
    show
        newAccount,
        poll,
        recovering,
        recoveryId,
        recoveryPath,
        recoveryRead,
        toRecovery;

const readPath = '$recoveryPath/$recoveryId';
final Map<String, Object?> tomorrow = recoveryRead(
  'waiting',
  opensAt: '2026-12-21T08:00:00.000Z',
);

void opened(TestApp app) {
  app.api.answers[readPath] = (200, recoveryRead('done', token: testToken));
  app.api.answers['GET $personsPath'] = (200, familyList());
}

TestApp restarted(TestApp app) =>
    TestApp(disk: app.disk..restart(), signedIn: true)
      ..api.answers.addAll(newAccount().api.answers);

void main() {
  testWidgets('opens at once when it lost its number', (tester) async {
    final app = recovering(recoveryRead('waiting'));
    await app.pump(tester, at: Routes.recover);
    await toRecovery(tester, app);
    expect(app.api.sent('POST', recoveryPath), {'oldPhone': '+963930000456'});
    expect(find.textContaining('بعد يوم، أو حالًا'), findsOneWidget);
    opened(app);
    await poll(tester);
    expect(app.container.read(sessionProvider), SessionState.open);
    expect(find.byType(ShifaTabBar), findsOneWidget);
  });

  testWidgets('waits its day through a restart, and opens by itself', (
    tester,
  ) async {
    final app = recovering(tomorrow);
    await app.pump(tester, at: Routes.recover);
    await toRecovery(tester, app);
    expect(find.textContaining('يُفتح حسابك هنا'), findsOneWidget);
    // Its number is lost: no message from WhatsApp can open it.
    expect(find.text('افتحه الآن برسالة واتساب'), findsNothing);

    app.disk.clock.advanceBy(const Duration(hours: 25));
    final later = restarted(app);
    later.api.answers[readPath] = (200, tomorrow);
    await later.pump(tester, at: Routes.home);
    expect(find.textContaining('يُفتح حسابك هنا'), findsOneWidget);
    opened(later);
    await poll(tester);
    expect(find.byType(ShifaTabBar), findsOneWidget);

    // Nothing is left to go on with.
    final last = restarted(later);
    await last.pump(tester, at: Routes.recover);
    expect(find.text('رقمك القديم'), findsWidgets);
  });

  testWidgets('stops when the older account is used', (tester) async {
    final app = recovering(tomorrow);
    await app.pump(tester, at: Routes.recover);
    await toRecovery(tester, app);
    app.api.answers[readPath] = (200, recoveryRead('stopped'));
    // Not asked every few seconds for a whole day.
    await poll(tester);
    expect(find.text('توقف النقل'), findsNothing);
    app.disk.clock.advanceBy(const Duration(minutes: 1));
    await poll(tester);
    expect(find.text('توقف النقل'), findsOneWidget);
    await press(tester, 'ابدأ من جديد');
    expect(find.text('أظهر رمز الاستقبال'), findsOneWidget);
  });

  testWidgets('an account in use says why it cannot take another', (
    tester,
  ) async {
    final app = newAccount()
      ..api.answers[recoveryPath] = (409, refusal('account_in_use'));
    await app.pump(tester, at: Routes.recover);
    await toRecovery(tester, app);
    expect(find.textContaining('فلا ينتقل إليه حساب آخر'), findsOneWidget);
  });
}
