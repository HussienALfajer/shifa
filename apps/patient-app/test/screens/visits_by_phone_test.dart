// What only a phone call changes (spec A-11a criterion 24): past the limit, and
// of a suspended clinic before the app has read that it is one.
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';

import '../support/pictures.dart';
import '../support/shots.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

void main() {
  setUpAll(loadShifaFonts);

  testWidgets('cancelling past the limit says to call', (tester) async {
    final app = visitsApp();
    app.api.answers['POST $salmaPath/cancel'] = refused('too_late');
    await app.pump(tester, at: Routes.appointment(salmaNext));
    await cancelSalma(tester);
    expect(find.text('لم يُلغَ الموعد'), findsOneWidget);
    expect(find.text('اتصل بالعيادة'), findsOneWidget);
    await press(tester, 'فهمت');
    expect(find.text('لم يُلغَ الموعد'), findsNothing);
  });

  testWidgets('cancelling says to call', (tester) async {
    final app = visitsApp();
    app.api.answers['POST $salmaPath/cancel'] = refused('call_clinic');
    await app.pump(tester, at: Routes.appointment(salmaNext));
    await cancelSalma(tester);
    expect(find.text('لم يُلغَ الموعد'), findsOneWidget);
    expect(find.text('للتغيير اتصل بالعيادة'), findsOneWidget);
  });

  testWidgets('confirming says to call, not to confirm again', (tester) async {
    final app = visitsApp();
    app.api.answers['POST $salmaPath/confirm'] = refused('call_clinic');
    await app.pump(tester, at: Routes.appointment(salmaNext));
    await press(tester, 'أكّد الحضور');
    expect(find.text('لم يصل تأكيد الحضور'), findsWidgets);
    expect(find.text('اتصل بالعيادة قبل أن تذهب'), findsOneWidget);
    expect(find.textContaining('راجع وقته ثم أكّد'), findsNothing);
    expect(find.text('أكّد الحضور'), findsNothing);
    expect(find.text('اتصل بالعيادة'), findsOneWidget);
  });

  testWidgets('a confirmation that waited for the line says to call', (
    tester,
  ) async {
    final app = visitsApp();
    app.api.answers['POST $salmaPath/confirm'] = refused('call_clinic');
    await app.pump(tester, at: Routes.appointment(salmaNext));
    await line(tester, app, on: false);
    await press(tester, 'أكّد الحضور');
    await line(tester, app, on: true);
    expect(find.text('اتصل بالعيادة قبل أن تذهب'), findsOneWidget);
    expect(find.textContaining('راجع وقته ثم أكّد'), findsNothing);
  });

  testWidgets('withdrawing a move says to call and reads it again', (
    tester,
  ) async {
    final waiting = salmaVisit({
      'move': {
        'state': 'waiting',
        'startsAt': '2026-12-24T07:45:00.000Z',
        'decideBy': '2026-12-24T05:15:00.000Z',
        'reason': null,
      },
      'allowed': ['cancel'],
    });
    final app = visitsApp(one: waiting);
    app.api.answers['DELETE $salmaPath/move'] = refused('call_clinic');
    await app.pump(tester, at: Routes.appointment(salmaNext));
    final before = asked(app, 'GET', salmaPath);
    await press(tester, 'اسحب طلب النقل');
    expect(find.text('للتغيير اتصل بالعيادة'), findsOneWidget);
    expect(asked(app, 'GET', salmaPath), greaterThan(before));
  });
}
