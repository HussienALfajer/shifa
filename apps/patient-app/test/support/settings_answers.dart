import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'app.dart';
import 'visit_answers.dart';

/// The inbox, the devices and the end of an account as the server gives them.
/// Everybody here is made up.
const inboxPath = '/patient/inbox';
const inboxReadPath = '/patient/inbox/read';
const devicesPath = '/patient/devices';
const thisDevicePath = '/patient/devices/current';
const testPath = '/patient/devices/current/test';
const receiptsPath = '/patient/devices/receipts';
const phoneChangePath = '/patient/phone-change';
const sessionProofPath = '/patient/session/proof';
const deletionPath = '/patient/account/deletion';

const xiaomi = 'e0000000-0000-4000-8000-000000000002';
const paperOne = 'b0000000-0000-4000-8000-000000000001';

/// The id of the [n]th message.
String messageOf(int n) =>
    'd0000000-0000-4000-8000-${n.toString().padLeft(12, '0')}';

Json inboxLine(
  int n,
  String event, {
  String? person = reem,
  String at = '2026-12-23T08:14:00.000Z',
  Json subject = const {},
  bool whatsApp = false,
  (String, String?)? target,
  bool read = false,
}) => {
  'id': messageOf(n),
  'event': event,
  'personId': person,
  'clinicName': person == null ? null : 'مجمع النجار الطبي',
  'at': at,
  'subject': {
    'startsAt': null,
    'number': null,
    'ahead': null,
    'expectedAt': null,
    'delayMinutes': null,
    'destination': null,
    ...subject,
  },
  'also': [if (whatsApp) 'whatsapp'],
  'target': switch (target) {
    null => null,
    (final kind, final id) => {'kind': kind, 'id': id},
  },
  'readAt': read ? '2026-12-23T08:20:00.000Z' : null,
};

/// The reminder of Salma's appointment of tomorrow.
final Json salmaReminder = inboxLine(
  7,
  'reminder',
  person: salma,
  subject: {'startsAt': '2026-12-24T07:15:00.000Z'},
  target: ('appointment', salmaNext),
);

/// Asked for at a reception: the account on a new phone, and its deletion that
/// waits, then has begun.
final Json openingLine = inboxLine(
  11,
  'opening_asked',
  person: null,
  subject: {'startsAt': '2026-12-24T08:14:00.000Z'},
);
final Json deletionLine = inboxLine(
  12,
  'deletion_asked',
  person: null,
  subject: {'startsAt': '2026-12-24T08:14:00.000Z'},
);
final Json deletedLine = inboxLine(13, 'deletion_asked', person: null);

/// The lines of the drawing.
List<Json> inboxLines({bool read = false}) => [
  inboxLine(
    1,
    'turn_near',
    subject: {'number': 31, 'ahead': 3},
    target: ('appointment', reemToday),
    read: read,
  ),
  inboxLine(
    2,
    'booked',
    at: '2026-12-23T06:05:00.000Z',
    subject: {'number': 31, 'expectedAt': '2026-12-23T08:50:00.000Z'},
    target: ('appointment', reemToday),
    read: read,
  ),
  inboxLine(
    3,
    'booked',
    person: salma,
    at: '2026-12-22T15:00:00.000Z',
    subject: {'startsAt': '2026-12-24T07:15:00.000Z'},
    whatsApp: true,
    target: ('appointment', salmaNext),
    read: true,
  ),
  inboxLine(
    4,
    'moved',
    person: ahmad,
    at: '2026-12-22T09:10:00.000Z',
    subject: {'startsAt': '2026-12-27T14:30:00.000Z'},
    target: ('appointment', ahmadNext),
    read: true,
  ),
  inboxLine(
    5,
    'new_device',
    person: null,
    at: '2026-12-20T17:14:00.000Z',
    target: ('devices', null),
    read: true,
  ),
  inboxLine(
    6,
    'paper_ready',
    at: '2026-12-16T09:20:00.000Z',
    target: ('paper', paperOne),
    read: true,
  ),
];

Json inboxPage(List<Json> items, {String? next, int? unread}) => {
  'items': items,
  'nextCursor': next,
  'unread': unread ?? items.where((item) => item['readAt'] == null).length,
};

Json deviceSaved({bool reachable = true, String? last}) => {
  'id': 'e0000000-0000-4000-8000-000000000001',
  'permission': 'granted',
  'channel': 'high',
  'battery': 'unknown',
  'liveTurn': true,
  'leaveNow': true,
  'reachable': reachable,
  'lastReceiptAt': last,
};

Json devicesList({bool other = true}) => {
  'items': [
    if (other)
      {
        'id': xiaomi,
        'model': 'Xiaomi Redmi 12',
        'lastUsedAt': '2026-12-20T08:00:00.000Z',
        'current': false,
      },
    {
      'id': 'e0000000-0000-4000-8000-000000000001',
      'model': 'Samsung SM-A155F',
      'lastUsedAt': '2026-12-23T08:00:00.000Z',
      'current': true,
    },
  ],
};

Json phoneMove({
  String state = 'waiting',
  bool moved = false,
  String? masked,
}) => {
  'state': state,
  'expiresAt': '2026-12-23T08:10:00.000Z',
  'moved': moved,
  'phoneMasked': masked,
};

/// A proof on that Wednesday.
Json wednesdayProof({String code = 'K7M4PX'}) => {
  ...phoneProof(code: code),
  'expiresAt': '2026-12-23T08:10:00.000Z',
};

/// What [app] has while only a clinic confirmed the number, with the proof of
/// it on its way.
TestApp unproven(TestApp app) => app
  ..api.answers.addAll({
    sessionPath: (200, accountSession(inOneClinic: true)),
    sessionProofPath: (201, wednesdayProof()),
    '$sessionProofPath/$proofId': (200, sessionProof()),
  });

/// How that proof stands.
Json sessionProof([String state = 'waiting']) => {
  'state': state,
  'expiresAt': '2026-12-23T08:10:00.000Z',
};

/// The account once its number is proven.
void proveNumber(TestApp app) => app.api.answers.addAll({
  sessionPath: (200, accountSession()),
  '$sessionProofPath/$proofId': (200, sessionProof('verified')),
});

/// [visitsApp] with everything «حسابي» asks for.
TestApp settingsApp({
  List<Json>? inbox,
  bool other = true,
  String? last = '2026-12-22T15:00:00.000Z',
  int upcoming = 4,
  int cancellable = 3,
  bool inOneClinic = false,
  Json? home,
}) {
  final lines = inbox ?? inboxLines();
  return visitsApp(home: home)
    ..api.answers.addAll({
      inboxPath: (200, inboxPage(lines)),
      inboxReadPath: (200, {'unread': 0}),
      devicesPath: (200, devicesList(other: other)),
      '$devicesPath/$xiaomi': (200, devicesList(other: false)),
      thisDevicePath: (200, deviceSaved(last: last)),
      testPath: (
        200,
        {'sentAt': '2026-12-23T08:00:00.000Z', 'messageId': messageOf(99)},
      ),
      receiptsPath: (204, null),
      'POST $phoneChangePath': (201, wednesdayProof()),
      '$phoneChangePath/$proofId': (200, phoneMove()),
      'GET $deletionPath': (
        200,
        {
          'upcoming': upcoming,
          'cancellable': cancellable,
          'days': 14,
          'inOneClinic': inOneClinic,
        },
      ),
      '$deletionPath/proof': (201, wednesdayProof()),
      '$deletionPath/proof/$proofId': (
        200,
        {'state': 'waiting', 'expiresAt': '2026-12-23T08:10:00.000Z'},
      ),
      'POST $deletionPath': (
        200,
        {
          'deletesOn': '2027-01-06T08:00:00.000Z',
          'cancelled': 0,
          'kept': upcoming,
        },
      ),
    });
}
