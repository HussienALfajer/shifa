// Every state of the boards `A11bHome`, `A11bAppointments` and `A11bLive`
// (spec A-11b, criteria 13 to 20, 31, 33, 40, 46, 47, 59, 68, 75).
@Tags(['pictures'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import '../support/answers.dart';
import '../support/app.dart';
import '../support/booking_answers.dart';
import '../support/doctor_answers.dart';
import '../support/shots.dart';
import '../support/visit_answers.dart';

typedef Act = Future<void> Function(WidgetTester tester, TestApp app);

Act tap(List<String> labels) => (tester, _) async {
  for (final label in labels) {
    await press(tester, label);
  }
};

Future<void> leaves(WidgetTester tester, TestApp app) async {
  app.api.offline = true;
  app.network.joined(false);
  await TestApp.settleScreen(tester);
}

TestApp Function() home(Json answer) =>
    () => visitsApp(home: answer);

TestApp failing(String path) => visitsApp()
  ..api.answers[path] = (
    500,
    {
      'error': {'code': 'internal', 'message': 'x'},
    },
  );

/// Salma's appointment as [more] makes it.
Shot one(String name, Json more, [Act? act, Map<String, Object?>? also]) =>
    Shot('one-$name', Routes.appointment(salmaNext), () {
      final visit = salmaVisit(more);
      return visitsApp(list: visitList(coming: [visit]))
        ..api.answers['$appointmentsPath/$salmaNext'] = (
          200,
          {
            ...visit,
            'nearest': [
              if (also != null) ...[
                slotAt('2026-12-27T06:00:00.000Z'),
                slotAt('2026-12-27T07:45:00.000Z'),
                slotAt('2026-12-28T06:30:00.000Z'),
              ],
            ],
          },
        );
    }, act);

Shot live(String name, Json turn, [Act? act, Json visit = const {}]) => Shot(
  'live-$name',
  Routes.turn(reemToday),
  () => visitsApp(
    list: visitList(coming: [reemVisit(visit)]),
    turn: turn,
  ),
  act,
);

Shot arrive(String name, (int, Object?)? answer, [Act? act]) => Shot(
  'arrive-$name',
  Routes.checkIn(reemToday),
  () {
    final app = visitsApp(turn: turnNow());
    if (answer != null) app.api.answers[checkInPath] = answer;
    return app;
  },
  act ??
      (tester, app) async {
        app.scanner.see('SHIFA-5T9K');
        await TestApp.settleScreen(tester);
      },
);

const Json asked = {
  'state': 'waiting',
  'startsAt': '2026-12-27T07:45:00.000Z',
  'decideBy': '2026-12-24T05:15:00.000Z',
  'reason': null,
};

void main() => takeShots([
  // Home.
  const Shot('home-next', Routes.home, visitsApp),
  Shot(
    'home-several',
    Routes.home,
    home(homeAnswer(coming: [salmaVisit(), ahmadVisit], total: 4)),
  ),
  Shot(
    'home-oneClinic',
    Routes.home,
    () =>
        visitsApp()
          ..api.answers[sessionPath] = (200, accountSession(inOneClinic: true)),
  ),
  Shot('home-nothing', Routes.home, home(homeAnswer(unread: 0))),
  Shot(
    'home-live',
    Routes.home,
    home(
      homeAnswer(
        turns: [
          todayOf(reemVisit(), turnNow({'now': 27, 'ahead': 3})),
        ],
        coming: [salmaVisit()],
      ),
    ),
  ),
  Shot(
    'home-called',
    Routes.home,
    home(
      homeAnswer(
        turns: [todayOf(reemVisit(), calledTurn())],
        coming: [salmaVisit()],
      ),
    ),
  ),
  Shot(
    'home-two',
    Routes.home,
    home(
      homeAnswer(
        turns: [
          todayOf(reemVisit(), turnNow({'now': 18, 'ahead': 12})),
          todayOf(
            appointment(allowed: ['follow'], number: true),
            turnNow({
              'now': 16,
              'yours': 24,
              'ahead': 7,
              'room': 'العيادة 3',
              'leaveAt': null,
            }),
          ),
        ],
      ),
    ),
  ),
  Shot('home-error', Routes.home, () => failing(homePath)),
  Shot(
    'home-offline',
    Routes.home,
    home(
      homeAnswer(
        turns: [
          todayOf(reemVisit(), turnNow({'now': 12, 'ahead': 18})),
        ],
        coming: [salmaVisit()],
      ),
    ),
    leaves,
  ),
  // Appointments.
  const Shot('mine-coming', Routes.appointments, visitsApp),
  Shot('mine-past', Routes.appointments, visitsApp, tap(['السابقة'])),
  Shot(
    'mine-empty',
    Routes.appointments,
    () => visitsApp(
      list: visitList(coming: [], past: []),
    ),
  ),
  Shot('mine-error', Routes.appointments, () => failing(appointmentsPath)),
  const Shot('mine-offline', Routes.appointments, visitsApp, leaves),
  // One of them.
  one('one', const {}),
  one('confirmed', const {
    'confirmed': byMe,
    'allowed': ['move', 'cancel', 'directions'],
  }),
  one('approval', const {
    'state': 'waiting_approval',
    'decideBy': '2026-12-24T05:15:00.000Z',
    'allowed': ['cancel'],
  }),
  one(
    'refused',
    const {
      'state': 'declined',
      'reason': 'doctor_unavailable',
      'allowed': ['rebook', 'call'],
    },
    null,
    const {},
  ),
  one(
    'noAnswer',
    const {
      'state': 'unanswered',
      'allowed': ['rebook', 'call'],
    },
    null,
    const {},
  ),
  one(
    'byClinic',
    const {
      'state': 'cancelled',
      'endedBy': 'clinic',
      'reason': 'doctor_unavailable',
      'allowed': ['rebook', 'call'],
    },
    null,
    const {},
  ),
  one('pastOne', const {
    'state': 'past',
    'papers': 2,
    'startsAt': '2026-12-16T08:00:00.000Z',
    'allowed': ['rebook'],
  }),
  one('clinicMoved', const {
    'startsAt': '2026-12-24T09:30:00.000Z',
    'movedByClinic': {
      'from': '2026-12-24T07:15:00.000Z',
      'at': '2026-12-22T09:00:00.000Z',
    },
  }),
  one('late', const {
    'confirmed': byMe,
    'changeUntil': '2026-12-23T07:15:00.000Z',
    'startsAt': '2026-12-23T11:15:00.000Z',
    'allowed': ['call', 'directions'],
  }),
  one('unavailable', const {
    'unavailable': true,
    'allowed': ['call'],
  }),
  one('moveWait', const {
    'confirmed': byMe,
    'move': asked,
    'allowed': ['cancel', 'directions'],
  }),
  one('moveNo', {
    'confirmed': byMe,
    'move': {...asked, 'state': 'declined'},
    'allowed': ['move', 'cancel', 'directions'],
  }),
  one('movesUsed', const {
    'confirmed': byMe,
    'movesLeft': 0,
    'allowed': ['cancel', 'directions'],
  }),
  one('cancel', const {}, tap(['ألغِ الموعد'])),
  one('cancelled', const {
    'state': 'cancelled',
    'endedBy': 'patient',
    'allowed': ['rebook'],
  }),
  one('queued', const {}, (tester, app) async {
    await leaves(tester, app);
    await press(tester, 'ألغِ الموعد');
    await press(tester, 'ألغِ الموعد');
  }),
  one(
    'tooLate',
    const {
      'confirmed': byMe,
      'allowed': ['cancel', 'move'],
    },
    (tester, app) async {
      app.api.answers['POST $appointmentsPath/$salmaNext/cancel'] = refused(
        'too_late',
      );
      await press(tester, 'ألغِ الموعد');
      await press(tester, 'ألغِ الموعد');
    },
  ),
  Shot(
    'move',
    Routes.moveAppointment(salmaNext),
    visitsApp,
    tap(['24', '10:45']),
  ),
  // The live turn.
  live('far', turnNow()),
  live('nearPick', turnNow(), tap(['نبّهني'])),
  live('travel', turnNow(), tap(['متى أنطلق؟'])),
  live('near', turnNow({'now': 27, 'ahead': 3})),
  live(
    'delay',
    turnNow({
      'delayMinutes': 15,
      'delayReason': 'emergency_case',
      'expectedAt': '2026-12-23T09:05:00.000Z',
      'leaveAt': '2026-12-23T08:35:00.000Z',
    }),
  ),
  live(
    'before',
    turnNow({
      'now': null,
      'ahead': 30,
      'allowed': ['cancel', 'alerts'],
      'leaveAt': null,
    }),
  ),
  live('timed', turnNow({'yours': null, 'ahead': null}), null, const {
    'queue': null,
  }),
  live('cancelQ', turnNow(), tap(['ألغِ الرقم'])),
  live('cancelledQ', turnNow({'state': 'cancelled'})),
  live('cancelLate', turnNow(), (tester, app) async {
    app.api.answers['POST $appointmentsPath/$reemToday/cancel'] = refused(
      'already_called',
    );
    app.api.answers['$appointmentsPath/$reemToday/turn'] = (200, calledTurn());
    await press(tester, 'ألغِ الرقم');
    await press(tester, 'ألغِ الرقم');
  }),
  live('called', calledTurn()),
  live('recalled', calledTurn(times: 2)),
  live('inside', turnNow({'state': 'in_room'})),
  live('passed', {...calledTurn(times: 2), 'state': 'passed', 'now': 33}),
  live('done', turnNow({'state': 'done'}), null, const {'papers': 1}),
  live('stale', turnNow(), leaves),
  live(
    'stopped',
    turnNow({
      'state': 'stopped',
      'expectedAt': null,
      'leaveAt': null,
      'allowed': ['cancel'],
    }),
  ),
  live('dayOff', turnNow({'state': 'day_off'})),
  live(
    'arrived',
    turnNow({
      'state': 'waiting',
      'now': 28,
      'ahead': 2,
      'arrival': 'patient',
      'allowed': ['cancel', 'alerts'],
    }),
  ),
  live('undone', turnNow({'now': 28, 'ahead': 2, 'arrival': 'undone'})),
  Shot(
    'live-notToday',
    Routes.turn(salmaNext),
    () => visitsApp()
      ..api.answers['$appointmentsPath/$salmaNext/turn'] = refused('not_today'),
  ),
  // Arriving.
  arrive('scan', null, (_, _) async {}),
  Shot(
    'arrive-camera',
    Routes.checkIn(reemToday),
    () => visitsApp(turn: turnNow())..scanner.problem = true,
  ),
  arrive('type', null, tap(['لا أستطيع المسح'])),
  arrive('who', (
    200,
    {
      'arrived': const <Json>[],
      'choose': [reemVisit(), salmaVisit()],
    },
  )),
  arrive('fail', refused('code_invalid')),
  arrive('none', refused('nothing_today')),
  arrive('wait', refused('approval_waiting')),
  arrive('off', refused('check_in_off')),
  arrive(
    'early',
    refused('too_early', const {'opensAt': '2026-12-23T06:50:00.000Z'}),
  ),
]);
