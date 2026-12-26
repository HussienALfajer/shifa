// What the screens of appointments and the live turn do (spec A-11b,
// criteria 13 to 20, 31, 40, 46, 57, 59, 68, 75).
import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/appointments/saved_appointment.dart';
import 'package:patient_app/src/notices/notices.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:shifa_ui/shifa_ui.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/doctor_answers.dart';
import '../support/pictures.dart';
import '../support/shots.dart';
import '../support/store.dart';
import '../support/visit_answers.dart';
import '../support/visit_steps.dart';

/// «انقله إلى الخميس 24/12 · 10:45».
final String moveToLater = Notices.words.patientAppMoveTo(
  when: Notices.words.exact(DateTime.utc(2026, 12, 24, 7, 45)),
);

void main() {
  setUpAll(loadShifaFonts);

  // ADR-0069: nothing is missing without a word on why.
  for (final (one, title, text) in [
    (true, 'لا ملف على رقمك في هذه العيادة', findsOneWidget),
    (false, 'لا ملف على هذا الرقم', findsNothing),
  ]) {
    testWidgets('home and the files say that they are of one clinic: $one', (
      tester,
    ) async {
      TestApp app() => visitsApp()
        ..api.answers.addAll({
          sessionPath: (200, accountSession(inOneClinic: one)),
          foundPath: (
            200,
            {'items': const <Object?>[], 'unavailable': const <String>[]},
          ),
        });
      await app().pump(tester);
      expect(find.textContaining('فترى هنا ما يخصها وحدها'), text);
      await app().pump(tester, at: Routes.charts);
      expect(find.text(title), findsOneWidget);
    });
  }

  group('a cold start in airplane mode', () {
    testWidgets('shows the appointments, the turn and their time', (
      tester,
    ) async {
      final disk = PhoneStore(now: wednesday);
      final home = homeAnswer(
        turns: [todayOf(reemVisit(), turnNow())],
        coming: [salmaVisit()],
      );
      final before = visitsApp(disk: disk, home: home, turn: turnNow());
      await before.pump(tester);
      await press(tester, 'مواعيدي');
      await tester.tap(find.text('ريم أحمد العلي').last);
      await TestApp.settleScreen(tester);
      expect(find.text('دور ريم'), findsOneWidget);

      disk.clock.advanceBy(const Duration(minutes: 12));
      final after = visitsApp(disk: disk..restart())..api.offline = true;
      await after.pump(tester);
      expect(find.text('كما كان الساعة \u206611:00\u2069'), findsWidgets);
      expect(find.text('سلمى خالد العمر'), findsOneWidget);
      await press(tester, 'مواعيدي');
      expect(find.text('سلمى خالد العمر'), findsOneWidget);
      await tester.tap(find.text('ريم أحمد العلي').last);
      await TestApp.settleScreen(tester);
      expect(
        find.textContaining('آخر تحديث \u206611:00\u2069'),
        findsOneWidget,
      );
      expect(find.textContaining('قد يكون الدور تقدّم'), findsOneWidget);
    });

    testWidgets('one appointment opens from the kept list', (tester) async {
      final disk = PhoneStore(now: wednesday);
      await visitsApp(disk: disk).pump(tester, at: Routes.appointments);
      final after = visitsApp(disk: disk..restart())..api.offline = true;
      await after.pump(tester, at: Routes.appointment(salmaNext));
      expect(find.text('مجمع النجار الطبي · فرع الشهباء'), findsOneWidget);
      expect(find.text('أكّد الحضور'), findsOneWidget);
    });
  });

  testWidgets('what an app too old to ask can read is kept', (tester) async {
    final app = visitsApp();
    await app.pump(tester, at: Routes.appointments);
    final kept = await tester.runAsync(
      () => app.container.read(storeProvider).docs(SavedAppointment.kind),
    );
    final saved = {
      for (final doc in kept!)
        doc.id: SavedAppointment.tryParse(doc.id, doc.body)!,
    };
    expect(saved.keys, {reemToday, salmaNext, ahmadNext, karimNext});
    expect(saved[salmaNext]!.status, SavedAppointmentStatus.toConfirm);
    expect(saved[salmaNext]!.doctor, 'د. سامر حداد · طب عام');
    expect(saved[ahmadNext]!.status, SavedAppointmentStatus.confirmed);
    expect(saved[karimNext]!.status, SavedAppointmentStatus.waiting);
  });

  group('confirming', () {
    testWidgets('sends the time that was seen, once', (tester) async {
      final confirmed = salmaVisit({
        'confirmed': byMe,
        'allowed': ['move', 'cancel'],
      });
      final app = visitsApp();
      app.api.answers['POST $salmaPath/confirm'] = (200, confirmed);
      await app.pump(tester);
      app.api.answers[homePath] = (200, homeAnswer(coming: [confirmed]));
      await press(tester, 'أكّد الحضور');
      expect(
        app.api.sent('POST', '$salmaPath/confirm')['expectedUpdatedAt'],
        '2026-12-23T08:00:00.000Z',
      );
      expect(asked(app, 'POST', '$salmaPath/confirm'), 1);
      expect(find.text('أكّدت الحضور'), findsOneWidget);
      expect(find.text('أكّد الحضور'), findsNothing);
      expect(find.text('أكّدت حضور سلمى'), findsOneWidget);
    });

    testWidgets('a time that moved meanwhile is not confirmed', (tester) async {
      final app = visitsApp();
      app.api.answers['POST $salmaPath/confirm'] = refused('stale');
      await app.pump(tester, at: Routes.appointment(salmaNext));
      await press(tester, 'أكّد الحضور');
      expect(find.textContaining('راجع وقته ثم أكّد'), findsOneWidget);
      expect(find.text('أكّد الحضور'), findsOneWidget);
    });

    testWidgets('without a connection says later when it was pressed', (
      tester,
    ) async {
      final app = visitsApp();
      app.api.answers['POST $salmaPath/confirm'] = refused('stale');
      await app.pump(tester, at: Routes.appointment(salmaNext));
      await line(tester, app, on: false);
      final pressed = app.disk.clock.now();
      await press(tester, 'أكّد الحضور');
      app.disk.clock.advanceBy(const Duration(hours: 3));
      await line(tester, app, on: true);
      final sent = app.api.sent('POST', '$salmaPath/confirm')['pressedAt'];
      expect(DateTime.parse(sent! as String).isUtc, isTrue);
      expect(DateTime.parse(sent as String), pressed.toUtc());
    });
  });

  group('cancelling', () {
    testWidgets('inside its limit is done at once', (tester) async {
      final app = visitsApp();
      await app.pump(tester, at: Routes.appointment(salmaNext));
      final over = salmaVisit({
        'state': 'cancelled',
        'endedBy': 'patient',
        'allowed': ['rebook'],
      });
      app.api.answers['POST $salmaPath/cancel'] = (200, over);
      await cancelSalma(tester);
      expect(find.text('ألغيته أنت'), findsOneWidget);
      expect(find.text('احجز موعدًا آخر'), findsOneWidget);
    });

    testWidgets('past its limit stays, and says to call', (tester) async {
      final app = visitsApp();
      app.api.answers['POST $salmaPath/cancel'] = refused('too_late');
      await app.pump(tester, at: Routes.appointment(salmaNext));
      await cancelSalma(tester);
      expect(find.text('لم يُلغَ الموعد'), findsOneWidget);
      expect(find.text('اتصل بالعيادة'), findsOneWidget);
      await press(tester, 'فهمت');
      expect(find.text('لم يُلغَ الموعد'), findsNothing);
    });

    testWidgets('of a clinic that takes no change from here says to call', (
      tester,
    ) async {
      final app = visitsApp();
      app.api.answers['POST $salmaPath/cancel'] = refused('call_clinic');
      await app.pump(tester, at: Routes.appointment(salmaNext));
      await cancelSalma(tester);
      expect(find.text('لم يُلغَ الموعد'), findsOneWidget);
      expect(find.text('للتغيير اتصل بالعيادة'), findsOneWidget);
    });

    testWidgets('without a connection waits, and goes when it is back', (
      tester,
    ) async {
      final app = visitsApp();
      await app.pump(tester, at: Routes.appointment(salmaNext));
      await line(tester, app, on: false);
      await cancelSalma(tester);
      expect(find.text('إلغاء بانتظار الاتصال'), findsOneWidget);
      expect(
        find.textContaining('إن عاد بعد \u206606:15\u2069 غدًا لا يُقبل'),
        findsOneWidget,
      );
      final before = asked(app, 'POST', '$salmaPath/cancel');
      app.api.answers['POST $salmaPath/cancel'] = refused('too_late');
      await line(tester, app, on: true);
      expect(asked(app, 'POST', '$salmaPath/cancel'), before + 1);
      expect(find.text('لم يُلغَ الموعد'), findsOneWidget);
    });

    testWidgets('can be taken back before it left', (tester) async {
      final app = visitsApp();
      await app.pump(tester, at: Routes.appointment(salmaNext));
      await line(tester, app, on: false);
      await cancelSalma(tester);
      await press(tester, 'تراجع عن الإلغاء');
      expect(find.text('إلغاء بانتظار الاتصال'), findsNothing);
      final before = asked(app, 'POST', '$salmaPath/cancel');
      await line(tester, app, on: true);
      expect(asked(app, 'POST', '$salmaPath/cancel'), before);
      expect(find.text('أكّد الحضور'), findsOneWidget);
    });
  });

  group('moving', () {
    testWidgets('keeps the present time until the new one is set', (
      tester,
    ) async {
      final app = visitsApp();
      await app.pump(tester, at: Routes.appointment(salmaNext));
      await press(tester, 'انقل الموعد');
      expect(find.textContaining('يبقى لك حتى تثبّت الجديد'), findsOneWidget);
      await press(tester, '24');
      await press(tester, '10:45');
      final moved = salmaVisit({'startsAt': '2026-12-24T07:45:00.000Z'});
      app.api.answers['POST $salmaPath/move'] = (200, moved);
      await press(tester, moveToLater);
      final sent = app.api.sent('POST', '$salmaPath/move');
      expect(sent['startsAt'], '2026-12-24T07:45:00.000Z');
      expect(sent['expectedUpdatedAt'], '2026-12-23T08:00:00.000Z');
      expect(find.text('الموعد'), findsOneWidget);
      expect(find.textContaining('نُقل موعد سلمى'), findsOneWidget);
    });

    testWidgets('an appointment that changed meanwhile is read again', (
      tester,
    ) async {
      final app = visitsApp();
      app.api.answers['POST $salmaPath/move'] = refused('stale');
      await app.pump(tester, at: Routes.moveAppointment(salmaNext));
      await press(tester, '24');
      await press(tester, '10:45');
      const changedAt = '2026-12-23T08:30:00.000Z';
      final changed = salmaVisit({'updatedAt': changedAt});
      app.api.answers[salmaPath] = (
        200,
        {'nearest': const <Object>[], ...changed},
      );
      await press(tester, moveToLater);
      expect(find.textContaining('تغيّر هذا من مكان آخر'), findsOneWidget);
      // The next try is of the appointment as it is now.
      await press(tester, moveToLater);
      expect(
        app.api.sent('POST', '$salmaPath/move')['expectedUpdatedAt'],
        changedAt,
      );
    });

    testWidgets('a time taken meanwhile is chosen again', (tester) async {
      final app = visitsApp();
      app.api.answers['POST $salmaPath/move'] = refused('slot_taken');
      await app.pump(tester, at: Routes.moveAppointment(salmaNext));
      await press(tester, '24');
      await press(tester, '10:45');
      await press(tester, moveToLater);
      expect(find.textContaining('حُجز هذا الوقت قبلك'), findsOneWidget);
      expect(find.text('اختر الوقت الجديد'), findsOneWidget);
    });
  });

  group('the list', () {
    testWidgets('shows one person, and older pages of theirs', (tester) async {
      final app = visitsApp(list: visitList(next: 'c1'));
      app.api.answers['$appointmentsPath?personId=$reem'] = (
        200,
        visitList(coming: [], past: [pastVisits.first], next: 'r1'),
      );
      app.api.answers['$appointmentsPath?cursor=r1&personId=$reem'] = (
        200,
        visitList(
          coming: [],
          past: [
            {
              ...pastVisits.first,
              'id': 'a0000000-0000-4000-8000-000000000044',
              'startsAt': '2026-10-05T08:00:00.000Z',
            },
          ],
        ),
      );
      await app.pump(tester, at: Routes.appointments);
      await press(tester, 'السابقة');
      expect(find.byType(ShifaAppointmentCard), findsWidgets);
      await press(tester, 'ريم');
      expect(find.byType(ShifaAppointmentCard), findsOneWidget);
      await press(tester, 'أظهر الأقدم');
      expect(find.byType(ShifaAppointmentCard), findsNWidgets(2));
      expect(find.text('أظهر الأقدم'), findsNothing);
    });

    testWidgets('is asked for again once a person left the family', (
      tester,
    ) async {
      final app = visitsApp();
      await app.pump(tester, at: Routes.appointments);
      expect(find.text('كريم'), findsOneWidget);
      app.api.answers[personsPath] = (
        200,
        familyList([reemPerson, salmaPerson, ahmadPerson]),
      );
      app.api.answers[appointmentsPath] = (
        200,
        visitList(coming: [reemVisit(), salmaVisit()], past: []),
      );
      await press(tester, 'حسابي');
      final before = asked(app, 'GET', appointmentsPath);
      app.network.joined(false);
      await TestApp.settleScreen(tester);
      app.network.joined(true);
      await TestApp.settleScreen(tester);
      expect(asked(app, 'GET', appointmentsPath), greaterThan(before));
      await press(tester, 'مواعيدي');
      expect(find.text('كريم'), findsNothing);
    });
  });

  group('the live turn', () {
    testWidgets('moves by itself: near, called, inside, over', (tester) async {
      final app = visitsApp(turn: turnNow());
      await app.pump(tester, at: Routes.turn(reemToday));
      expect(find.text('اقترب دورك'), findsNothing);
      answerTurn(app, turnNow({'now': 28, 'ahead': 3}));
      await pass(tester, const Duration(seconds: 20));
      expect(find.text('اقترب دورك'), findsOneWidget);
      answerTurn(app, calledTurn());
      await pass(tester, const Duration(seconds: 20));
      expect(find.text('تفضّل إلى العيادة 2'), findsOneWidget);
      answerTurn(app, calledTurn(times: 2));
      await pass(tester, const Duration(seconds: 20));
      expect(find.text('نداء ثانٍ'), findsOneWidget);
      expect(find.text('تفضّل إلى العيادة 2'), findsOneWidget);
      answerTurn(app, turnNow({'state': 'in_room'}));
      await pass(tester, const Duration(seconds: 20));
      expect(find.text('أنت الآن عند الطبيب'), findsOneWidget);
      answerTurn(app, turnNow({'state': 'done'}));
      await pass(tester, const Duration(seconds: 20));
      expect(find.text('انتهت زيارتك'), findsOneWidget);
      final asks = asked(app, 'GET', turnPath);
      await pass(tester, const Duration(seconds: 60));
      expect(asked(app, 'GET', turnPath), asks);
    });

    testWidgets('is read at once when the channel says so', (tester) async {
      final app = visitsApp(turn: turnNow());
      app.api.answers[channelPath] = (
        200,
        {
          'token': 'T' * 20,
          'expiresAt': '2026-12-23T08:05:00.000Z',
          'channels': const <String>[],
          'url': '/connection/websocket',
        },
      );
      await app.pump(tester, at: Routes.turn(reemToday));
      expect(app.socket.tokens, hasLength(1));
      answerTurn(app, calledTurn());
      app.socket.moved();
      await TestApp.settleScreen(tester);
      expect(find.text('تفضّل إلى العيادة 2'), findsOneWidget);
      // While it is open the clock asks rarely.
      final asks = asked(app, 'GET', turnPath);
      await pass(tester, const Duration(seconds: 20));
      expect(asked(app, 'GET', turnPath), asks);
      // Once it broke, the clock asks again and opens a new one.
      await tester.runAsync(app.socket.broke);
      await TestApp.settleScreen(tester);
      await pass(tester, const Duration(seconds: 20));
      expect(asked(app, 'GET', turnPath), greaterThan(asks));
      expect(app.socket.tokens, hasLength(2));
    });

    testWidgets('stands still for now, and goes on by itself', (tester) async {
      final app = visitsApp(
        turn: turnNow({
          'state': 'stopped',
          'expectedAt': null,
          'allowed': ['cancel'],
        }),
      );
      await app.pump(tester, at: Routes.turn(reemToday));
      expect(find.text('متوقف مؤقتًا'), findsOneWidget);
      expect(find.text('توقف الدور مؤقتًا'), findsOneWidget);
      expect(find.text('ألغِ الرقم'), findsOneWidget);
      answerTurn(app, turnNow());
      await pass(tester, const Duration(seconds: 20));
      expect(find.text('توقف الدور مؤقتًا'), findsNothing);
    });

    testWidgets('is told when to tell', (tester) async {
      final app = visitsApp(turn: turnNow());
      app.api.answers['PUT $appointmentsPath/$reemToday/alerts'] = (
        200,
        turnNow({
          'alerts': {'near': 5, 'travelMinutes': 20},
        }),
      );
      await app.pump(tester, at: Routes.turn(reemToday));
      await press(tester, 'نبّهني');
      await press(tester, '5 مرضى');
      await press(tester, 'احفظ');
      expect(app.api.sent('PUT', '$appointmentsPath/$reemToday/alerts'), {
        'near': 5,
        'travelMinutes': 20,
      });
      expect(find.text('حين يبقى أمامك 5 مرضى'), findsOneWidget);
    });

    testWidgets('a number called before it was given up stays', (tester) async {
      final app = visitsApp(turn: turnNow());
      app.api.answers['POST $appointmentsPath/$reemToday/cancel'] = refused(
        'already_called',
      );
      await app.pump(tester, at: Routes.turn(reemToday));
      answerTurn(app, calledTurn());
      await press(tester, 'ألغِ الرقم');
      await press(tester, 'ألغِ الرقم');
      expect(find.textContaining('لم يُلغَ الرقم'), findsOneWidget);
      await press(tester, 'فهمت');
      expect(find.textContaining('لم يُلغَ الرقم'), findsNothing);
      expect(find.text('تفضّل إلى العيادة 2'), findsOneWidget);
    });
  });
}
