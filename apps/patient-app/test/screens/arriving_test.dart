// Saying at the clinic that somebody has arrived: the QR, the code, and every
// refusal (criteria 13 to 16).
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import '../support/app.dart';
import '../support/pictures.dart';
import '../support/shots.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

void main() {
  setUpAll(loadShifaFonts);

  group('arriving', () {
    const arrived = {
      'arrived': [
        {
          'appointmentId': reemToday,
          'at': '2026-12-23T08:28:00.000Z',
          'number': 31,
        },
      ],
      'choose': <Json>[],
    };
    final waiting = turnNow({
      'state': 'waiting',
      'arrival': 'patient',
      'allowed': ['alerts'],
    });

    testWidgets('by the code on the screen', (tester) async {
      final app = visitsApp(turn: turnNow());
      app.api.answers[checkInPath] = (200, arrived);
      await app.pump(tester, at: Routes.turn(reemToday));
      await press(tester, 'وصلتُ إلى العيادة');
      answerTurn(app, waiting);
      app.scanner.see('SHIFA-5T9K');
      await TestApp.settleScreen(tester);
      expect(app.api.sent('POST', checkInPath)['code'], 'SHIFA-5T9K');
      expect(find.text('سُجّل وصولك'), findsOneWidget);
      expect(find.text('دور ريم'), findsOneWidget);
    });

    testWidgets('by a typed code, in capitals', (tester) async {
      final app = visitsApp(turn: turnNow());
      app.api.answers[checkInPath] = refused('code_invalid');
      await app.pump(tester, at: Routes.checkIn(reemToday));
      await press(tester, 'لا أستطيع المسح');
      await type(tester, 'رمز الوصول', '5t');
      await press(tester, 'سجّل الوصول');
      expect(asked(app, 'POST', checkInPath), 0);
      await type(tester, 'رمز الوصول', '5t9k');
      await press(tester, 'سجّل الوصول');
      expect(app.api.sent('POST', checkInPath)['code'], '5T9K');
      expect(find.text('هذا الرمز لا يصلح'), findsOneWidget);
    });

    testWidgets('asks who came when several could', (tester) async {
      final app = visitsApp(turn: turnNow());
      app.api.answers[checkInPath] = (
        200,
        {
          'arrived': const <Json>[],
          'choose': [reemVisit(), salmaVisit()],
        },
      );
      await app.pump(tester, at: Routes.checkIn(reemToday));
      app.scanner.see('SHIFA-5T9K');
      await TestApp.settleScreen(tester);
      await tester.tap(find.textContaining('سلمى'));
      await tester.pump();
      app.api.answers[checkInPath] = (200, arrived);
      answerTurn(app, waiting);
      await press(tester, 'سجّل الوصول');
      expect(app.api.sent('POST', checkInPath)['appointmentIds'], [reemToday]);
      expect(find.text('سُجّل وصولك'), findsOneWidget);
    });

    testWidgets('a refused camera leads to the settings the second time', (
      tester,
    ) async {
      final app = visitsApp(turn: turnNow())..scanner.problem = true;
      await app.pump(tester, at: Routes.checkIn(reemToday));
      await press(tester, 'اسمح بالكاميرا');
      expect(app.phone.opened, isEmpty);
      await press(tester, 'اسمح بالكاميرا');
      expect(app.phone.opened, ['settings']);
    });
  });
}
