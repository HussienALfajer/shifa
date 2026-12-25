import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'app.dart';
import 'store.dart';

/// Doctors, free times and bookings as the server gives them, on Wednesday
/// 23/12 at 11:00 in Aleppo. Everybody here is made up.
const wednesday = '2026-12-23T08:00:00Z';

const najjarAddress = 'al-najjar';
const samerAt = '/public/clinics/$najjarAddress/doctors/samer';
const searchPath = '/public/doctors/search';
const placesPath = '/public/places';
const favouritesPath = '/patient/favourites';
const holdsPath = '/public/holds';
const reviewPath = '/patient/bookings/review';
const bookPath = '/patient/bookings';
const holdId = 'a0000000-0000-4000-8000-000000000001';
const bookedId = 'a0000000-0000-4000-8000-000000000002';
const firstVisit = 'b0000000-0000-4000-8000-000000000001';
const followUp = 'b0000000-0000-4000-8000-000000000002';
const heartTrace = 'b0000000-0000-4000-8000-000000000003';
const aleppo = 'c0000000-0000-4000-8000-000000000001';

/// The app with an account, on that Wednesday, and the doctors' answers.
TestApp doctorsApp({bool signedIn = true, PhoneStore? disk}) {
  final app = TestApp(
    signedIn: signedIn,
    disk: disk ?? PhoneStore(now: wednesday),
  );
  app.api.answers.addAll({
    personsPath: (200, familyList()),
    sessionPath: (200, accountSession()),
    privacyPath: (200, privacyText()),
    placesPath: (200, places),
    favouritesPath: (200, favourites([samer])),
    searchPath: (200, found([samer, basel, dima])),
    samerAt: (200, doctorPage()),
    '$samerAt/types': (200, types),
    '$samerAt/free-time': (200, freeTime()),
    holdsPath: (201, hold()),
    '$holdsPath/$holdId': (200, hold()),
    '$holdsPath/$holdId/extend': (200, hold()),
    reviewPath: (200, review()),
    bookPath: (201, appointment()),
    '/patient/persons/$salma/health': (200, salmaHealth),
  });
  return app;
}

final Json places = {
  'cities': [
    {
      'id': aleppo,
      'name': 'حلب',
      'areas': [
        for (final (i, name) in [
          'الشهباء',
          'الموكامبو',
          'الفرقان',
          'العزيزية',
        ].indexed)
          {'id': 'c0000000-0000-4000-8000-00000000001$i', 'name': name},
      ],
    },
    {
      'id': 'c0000000-0000-4000-8000-000000000002',
      'name': 'أعزاز',
      'areas': const <Json>[],
    },
  ],
  'specialties': ['general', 'dental', 'orthopedics'],
};

const Json visitFee = {
  'kind': 'service',
  'name': 'المعاينة',
  'amount': '15000000',
  'currency': 'SYP',
};

Json slotAt(String at) => {'kind': 'slot', 'startsAt': at};

const Json nothingFree = {'kind': 'none', 'searchedUntil': '2027-01-22'};

Json foundDoctor(
  String name, {
  required String slug,
  required Json? next,
  String specialty = 'general',
  String clinic = 'مجمع النجار الطبي',
  String address = najjarAddress,
  String place = 'فرع الشهباء',
  bool online = true,
}) => {
  'slug': slug,
  'name': name,
  'title': 'د.',
  'specialty': specialty,
  'verified': true,
  'photoUrl': null,
  'text': 'طب الأسرة ومتابعة الأمراض المزمنة. يتكلم العربية والإنكليزية.',
  'branches': [
    {'slug': 'shahba', 'next': next},
  ],
  'online': online ? 'on' : 'off',
  'fee': visitFee,
  'clinicName': clinic,
  'address': address,
  'places': [place],
};

final Json samer = foundDoctor(
  'سامر حداد',
  slug: 'samer',
  next: slotAt('2026-12-23T14:15:00.000Z'),
);
final Json basel = foundDoctor(
  'باسل الخطيب',
  slug: 'basel',
  specialty: 'orthopedics',
  next: slotAt('2026-12-24T06:30:00.000Z'),
);
final Json dima = foundDoctor(
  'ديما الأحمد',
  slug: 'dima',
  clinic: 'مركز النور',
  address: 'al-nour',
  place: 'الموكامبو',
  online: false,
  next: null,
);

Json found(
  List<Json> doctors, {
  List<Json> clinics = const [],
  String? cursor,
  int? total,
}) => {
  'doctors': doctors,
  'clinics': clinics,
  'total': total ?? doctors.length,
  'nextCursor': cursor,
};

const Json najjarFound = {
  'address': najjarAddress,
  'name': 'مجمع النجار الطبي',
  'area': 'الشهباء، حلب',
};

Json favourites(List<Json> doctors, {bool gone = false}) => {
  'items': [
    for (final doctor in doctors)
      {
        'address': doctor['address'],
        'slug': doctor['slug'],
        'doctorName': 'د. ${doctor['name']}',
        'clinicName': doctor['clinicName'],
        'doctor': doctor,
      },
    if (gone)
      {
        'address': najjarAddress,
        'slug': 'basel',
        'doctorName': 'د. باسل الخطيب',
        'clinicName': 'مجمع النجار الطبي',
        'doctor': null,
      },
  ],
};

Json branch({
  String slug = 'shahba',
  String name = 'فرع الشهباء',
  String address = 'شارع النيل، بناء الياسمين، الطابق 2',
}) => {
  'slug': slug,
  'name': name,
  'address': address,
  'landmark': 'صيدلية النيل',
  'phone': '+963212123456',
  'pin': {'lat': 36.21, 'lng': 37.12},
  'hours': [
    for (var day = 0; day < 7; day++)
      {
        'weekday': day,
        'ranges': [
          if (day != 5) {'start': '09:00', 'end': '17:00'},
        ],
      },
  ],
  'openNow': {'until': '2026-12-23T18:00:00.000Z'},
  'timeZone': 'Asia/Damascus',
  'city': 'حلب',
};

/// A day's times, as minutes past midnight in Aleppo.
Json freeDay(
  String date, {
  List<int> times = const [],
  List<Json> queues = const [],
  bool closed = false,
}) => {
  'date': date,
  'times': [
    for (final minutes in times)
      DateTime.parse('${date}T00:00:00Z')
          .add(Duration(minutes: minutes - 180))
          .toIso8601String(),
  ],
  'queues': queues,
  'closed': closed,
};

Json queue({
  String date = '2026-12-23',
  int? next = 31,
  int? now = 12,
  String? opensAt,
}) => {
  'date': date,
  'shiftId': '09:00',
  'now': now,
  'nextNumber': next,
  'expectedAt': next == null ? null : '${date}T08:50:00.000Z',
  'openUntil': '${date}T10:00:00.000Z',
  'full': next == null ? {'opensAt': opensAt} : null,
};

const List<int> manyTimes = [540, 570, 615, 645, 660, 690, 960, 990, 1035];

/// The nearest days with something free, and those between them.
final List<Json> nearDays = [
  freeDay('2026-12-23', times: [960, 990, 1005, 1020, 1035, 1050]),
  freeDay('2026-12-24', times: manyTimes),
  freeDay('2026-12-25', closed: true),
  freeDay('2026-12-26'),
  freeDay('2026-12-27', times: manyTimes),
];

final Json queueDay = freeDay('2026-12-23', queues: [queue()]);

Json doctorPage({
  Json? doctor,
  bool choice = false,
  String branchName = 'فرع الشهباء',
  List<Json>? days,
  Json? next,
}) {
  final who = {...(doctor ?? samer)}
    ..remove('clinicName')
    ..remove('address')
    ..remove('places');
  return {
    'clinicName': (doctor ?? samer)['clinicName'],
    'address': (doctor ?? samer)['address'],
    'phone': '+963212123456',
    'doctor': who,
    'branch': choice ? null : branch(name: branchName),
    'next': choice ? null : next ?? slotAt('2026-12-23T13:00:00.000Z'),
    'days': choice ? const <Json>[] : days ?? nearDays,
    'branches': [
      if (choice) ...[
        {'branch': branch(), 'next': slotAt('2026-12-23T14:15:00.000Z')},
        {
          'branch': branch(slug: 'furqan', name: 'فرع الفرقان'),
          'next': slotAt('2026-12-26T07:00:00.000Z'),
        },
      ],
    ],
    'others': [
      {
        'slug': 'basel',
        'name': 'د. باسل الخطيب',
        'specialty': 'orthopedics',
        'photoUrl': null,
      },
    ],
  };
}

final Json clinicPage = {
  'state': 'published',
  'address': najjarAddress,
  'name': 'مجمع النجار الطبي',
  'phone': '+963212123456',
  'branches': [
    branch(),
    branch(
      slug: 'furqan',
      name: 'فرع الفرقان',
      address: 'مقابل الحديقة العامة',
    ),
  ],
  'doctors': [
    for (final doctor in [samer, basel])
      {...doctor}
        ..remove('clinicName')
        ..remove('address')
        ..remove('places'),
  ],
  'updatedAt': '2026-12-22T08:00:00.000Z',
};

const Json types = {
  'items': [
    {
      'id': firstVisit,
      'name': 'معاينة أولى',
      'minutes': 15,
      'hint': 'first',
      'fee': visitFee,
      'bring': null,
    },
    {
      'id': followUp,
      'name': 'مراجعة',
      'minutes': 10,
      'hint': 'follow_up',
      'fee': {
        'kind': 'service',
        'name': 'مراجعة',
        'amount': '0',
        'currency': 'SYP',
      },
      'bring': null,
    },
    {
      'id': heartTrace,
      'name': 'تخطيط قلب',
      'minutes': 20,
      'hint': null,
      'fee': {'kind': 'at_clinic'},
      'bring': 'تخطيطًا سابقًا إن وُجد',
    },
  ],
};

Json freeTime({List<Json>? days, String until = '2026-12-27', Json? nearest}) =>
    {
      'timeZone': 'Asia/Damascus',
      'days': days ?? nearDays,
      'nearest': nearest ?? slotAt('2026-12-23T13:00:00.000Z'),
      'searchedUntil': until,
      'needsApproval': false,
    };

/// A time held for [minutes], less some seconds.
Json hold({
  int minutes = 5,
  int less = 29,
  String state = 'held',
  bool extendable = true,
  int? number,
  List<Json> nearest = const [],
}) => {
  'id': holdId,
  'state': state,
  'until': DateTime.parse(wednesday)
      .add(Duration(minutes: minutes, seconds: -less))
      .toIso8601String(),
  'extendable': extendable,
  'kind': number == null ? 'slot' : 'queue',
  'startsAt': number == null ? '2026-12-24T07:15:00.000Z' : null,
  'number': number,
  'expectedAt': number == null ? null : '2026-12-23T08:50:00.000Z',
  'nearest': nearest,
};

const Json _clinic = {
  'name': 'مجمع النجار الطبي',
  'address': najjarAddress,
  'phone': '+963212123456',
};
const Json _branch = {
  'slug': 'shahba',
  'name': 'فرع الشهباء',
  'address': 'شارع النيل، بناء الياسمين، الطابق 2',
  'landmark': 'صيدلية النيل',
  'phone': '+963212123456',
  'pin': {'lat': 36.21, 'lng': 37.12},
  'timeZone': 'Asia/Damascus',
};
const Json _doctor = {
  'slug': 'samer',
  'name': 'د. سامر حداد',
  'specialty': 'general',
};

Json _whom(String id) {
  final person = [
    reemPerson,
    salmaPerson,
    karimPerson,
    ahmadPerson,
  ].firstWhere((person) => person['id'] == id);
  return {'id': id, 'name': person['name'], 'relation': person['relation']};
}

const Json bookedQueue = {
  'date': '2026-12-23',
  'shiftId': '09:00',
  'number': 31,
  'expectedAt': '2026-12-23T08:50:00.000Z',
};

Json review({
  String person = salma,
  bool number = false,
  bool approval = false,
  bool share = false,
}) => {
  'clinic': _clinic,
  'branch': _branch,
  'doctor': _doctor,
  'type': {'id': firstVisit, 'name': 'معاينة أولى', 'minutes': 15},
  'startsAt': number ? '2026-12-23T08:50:00.000Z' : '2026-12-24T07:15:00.000Z',
  'queue': number ? bookedQueue : null,
  'person': _whom(person),
  'fee': visitFee,
  'changeUntil': number ? null : '2026-12-24T03:15:00.000Z',
  'needsApproval': approval,
  'decideBy': approval ? '2026-12-24T05:15:00.000Z' : null,
  'arriveBefore': number ? null : '2026-12-24T07:05:00.000Z',
  'bring': null,
  'askShareHealth': share,
};

Json appointment({
  String id = bookedId,
  String person = salma,
  String state = 'confirmed',
  String startsAt = '2026-12-24T07:15:00.000Z',
  bool number = false,
  List<String> allowed = const ['move', 'cancel', 'directions'],
  Json more = const {},
}) => {
  'id': id,
  'person': _whom(person),
  'clinic': _clinic,
  'branch': _branch,
  'doctor': _doctor,
  'type': {'id': firstVisit, 'name': 'معاينة أولى', 'minutes': 15},
  'startsAt': number ? '2026-12-23T08:50:00.000Z' : startsAt,
  'queue': number ? bookedQueue : null,
  'fee': visitFee,
  'state': state,
  'endedBy': null,
  'move': null,
  'decideBy': state == 'waiting_approval' ? '2026-12-24T05:15:00.000Z' : null,
  'reason': null,
  'changeUntil': number ? null : '2026-12-24T03:15:00.000Z',
  'movesLeft': 3,
  'bring': null,
  'allowed': allowed,
  'confirmed': null,
  'movedByClinic': null,
  'unavailable': false,
  'papers': 0,
  'updatedAt': '2026-12-23T08:00:00.000Z',
  // Only in the answer of a booking.
  'optIn': null,
  'appLink': null,
  ...more,
};

const Json salmaHealth = {
  'personId': salma,
  'allergies': {
    'says': 'items',
    'items': ['بنسلين'],
  },
  'chronic': null,
  'medicines': {'says': 'none', 'items': <String>[]},
  'blood': 'A+',
  'readOnly': false,
  'updatedAt': '2026-12-20T08:00:00.000Z',
  'version': 1,
  'sharedWith': <Json>[],
  'unavailable': <String>[],
};
