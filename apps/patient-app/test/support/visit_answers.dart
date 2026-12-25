import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'app.dart';
import 'booking_answers.dart';
import 'doctor_answers.dart';
import 'store.dart';

/// Appointments and live turns as the server gives them, on Wednesday 23/12
/// at 11:00 in Aleppo. Everybody here is made up.
const homePath = '/patient/home';
const appointmentsPath = '/patient/appointments';
const checkInPath = '/patient/check-in';
const channelPath = '/patient/realtime-token';

const reemToday = 'a0000000-0000-4000-8000-000000000031';
const salmaNext = 'a0000000-0000-4000-8000-000000000032';
const ahmadNext = 'a0000000-0000-4000-8000-000000000033';
const karimNext = 'a0000000-0000-4000-8000-000000000034';
const reemPast = 'a0000000-0000-4000-8000-000000000041';
const ahmadPast = 'a0000000-0000-4000-8000-000000000042';
const karimPast = 'a0000000-0000-4000-8000-000000000043';

const Json basel = {
  'slug': 'basel',
  'name': 'د. باسل الخطيب',
  'specialty': 'orthopedics',
};

const Json byMe = {'at': '2026-12-22T09:00:00.000Z', 'by': 'patient'};

/// Reem's number of today, with Dr Basel.
Json reemVisit([Json more = const {}]) => appointment(
  id: reemToday,
  person: reem,
  number: true,
  allowed: ['cancel', 'call', 'directions', 'follow'],
  more: {'doctor': basel, ...more},
);

/// Salma's time of tomorrow, not confirmed yet.
Json salmaVisit([Json more = const {}]) => appointment(
  id: salmaNext,
  allowed: ['move', 'cancel', 'confirm', 'call', 'directions'],
  more: more,
);

final Json ahmadVisit = appointment(
  id: ahmadNext,
  person: ahmad,
  startsAt: '2026-12-27T14:30:00.000Z',
  more: {'doctor': basel, 'confirmed': byMe},
);

final Json karimVisit = appointment(
  id: karimNext,
  person: karim,
  state: 'waiting_approval',
  startsAt: '2026-12-29T09:00:00.000Z',
  allowed: ['cancel', 'call'],
);

final List<Json> pastVisits = [
  appointment(
    id: reemPast,
    person: reem,
    state: 'past',
    startsAt: '2026-12-16T08:00:00.000Z',
    allowed: ['rebook'],
    more: {'papers': 2},
  ),
  appointment(
    id: ahmadPast,
    person: ahmad,
    state: 'past',
    startsAt: '2026-12-06T06:30:00.000Z',
    allowed: ['rebook'],
    more: {'doctor': basel},
  ),
  appointment(
    id: karimPast,
    person: karim,
    state: 'cancelled',
    startsAt: '2026-11-22T07:00:00.000Z',
    allowed: ['rebook'],
    more: {'endedBy': 'patient'},
  ),
];

Json visitList({List<Json>? coming, List<Json>? past, String? next}) => {
  'upcoming': coming ?? [reemVisit(), salmaVisit(), ahmadVisit, karimVisit],
  'past': past ?? pastVisits,
  'nextCursor': next,
  'failed': const <Json>[],
};

/// Reem's turn: number 31, eleven before her.
Json turnNow([Json more = const {}]) => {
  'state': 'before_arrival',
  'now': 19,
  'yours': 31,
  'ahead': 11,
  'aheadEstimated': true,
  'startsAt': '2026-12-23T08:50:00.000Z',
  'expectedAt': '2026-12-23T08:50:00.000Z',
  'delayMinutes': null,
  'room': 'العيادة 2',
  'shiftStartsAt': '2026-12-23T05:30:00.000Z',
  'delayReason': null,
  'arrival': null,
  'calls': const <Json>[],
  'leaveAt': '2026-12-23T08:20:00.000Z',
  'alerts': {'near': 3, 'travelMinutes': 20},
  'allowed': ['check_in', 'cancel', 'alerts'],
  'updatedAt': '2026-12-23T08:00:00.000Z',
  ...more,
};

Json calledTurn({int times = 1}) => turnNow({
  'state': 'called',
  'now': 31,
  'ahead': 0,
  'aheadEstimated': false,
  'arrival': 'staff',
  'calls': [
    {'at': '2026-12-23T08:46:00.000Z'},
    if (times > 1) {'at': '2026-12-23T08:48:00.000Z'},
  ],
  'leaveAt': null,
  'allowed': const <String>[],
});

Json homeAnswer({
  List<Json> turns = const [],
  List<Json> coming = const [],
  int? total,
  bool papers = false,
  int unread = 2,
  List<String> missing = const [],
}) => {
  'turns': turns,
  'upcoming': coming,
  'total': total ?? turns.length + coming.length,
  'newPapers': [
    if (papers)
      {'personId': reem, 'clinicName': 'مجمع النجار الطبي', 'count': 1},
  ],
  'unread': unread,
  'consentNeeded': const <String>[],
  'unavailable': missing,
};

Json todayOf(Json visit, [Json? turn]) => {'appointment': visit, 'turn': turn};

/// The app with an account on that Wednesday, its appointments and turns.
TestApp visitsApp({
  Json? home,
  Json? list,
  Json? one,
  Json? turn,
  PhoneStore? disk,
}) {
  final app = doctorsApp(disk: disk);
  final all = list ?? visitList();
  app.api.answers.addAll({
    homePath: (200, home ?? homeAnswer(coming: [salmaVisit()], papers: true)),
    appointmentsPath: (200, all),
    for (final item in [
      ...all['upcoming']! as List<Json>,
      ...all['past']! as List<Json>,
      ?one,
    ])
      '$appointmentsPath/${item['id']}': (
        200,
        {'nearest': const <Json>[], ...item},
      ),
    if (turn != null) '$appointmentsPath/$reemToday/turn': (200, turn),
  });
  return app;
}

/// The error [code] of a refusal.
(int, Object?) refused(String code, [Json more = const {}]) => (
  409,
  {
    'error': {'code': code, 'message': 'x', ...more},
  },
);
