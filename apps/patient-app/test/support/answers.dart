import 'package:patient_app/src/data/store/patient_store.dart';

import 'app.dart';
import 'store.dart';

/// Answers as the server gives them, about the family of the drawings.
/// Everybody here is made up.
const reem = '0a000000-0000-4000-8000-000000000001';
const salma = '0b000000-0000-4000-8000-000000000002';
const karim = '0c000000-0000-4000-8000-000000000003';
const ahmad = '0d000000-0000-4000-8000-000000000004';
const najjar = 'c1000000-0000-4000-8000-000000000001';

/// An error of the server.
Json refusal(String code, [Json more = const {}]) => {
  'error': {'code': code, 'message': 'x', ...more},
};

Json personName(String given, String? father, String family) => {
  'given': given,
  'father': father,
  'family': family,
};

Json chartLink({
  String id = linkOne,
  String clinic = 'مجمع النجار الطبي',
  String file = 'open',
  String? why = 'child',
  String? consentAt,
}) => {
  'id': id,
  'clinic': {'id': najjar, 'name': clinic, 'phone': '+963212123456'},
  'since': '2026-10-12T08:00:00.000Z',
  'file': file,
  'why': file == 'open' ? why : null,
  'consentAt': consentAt,
};

Json person(
  String id, {
  required String given,
  required String family,
  String? father,
  String sex = 'female',
  String birthDate = '1992-03-14',
  String relation = 'child',
  bool minor = false,
  String? turns18On,
  List<Json> links = const [],
  int appointments = 0,
}) => {
  'id': id,
  'name': personName(given, father, family),
  'sex': sex,
  'birthDate': birthDate,
  'birthDateEstimated': false,
  'relation': relation,
  'isHolder': relation == 'self',
  'minor': minor,
  'turns18On': turns18On,
  'links': links,
  'appointments': appointments,
  'version': 1,
};

final Json reemPerson = person(
  reem,
  given: 'ريم',
  father: 'أحمد',
  family: 'العلي',
  relation: 'self',
  links: [
    chartLink(why: 'holder'),
    chartLink(id: linkTwo, clinic: 'مركز النور', why: 'holder'),
  ],
  appointments: 1,
);
final Json salmaPerson = person(
  salma,
  given: 'سلمى',
  father: 'خالد',
  family: 'العمر',
  birthDate: '2018-05-02',
  minor: true,
  links: [chartLink(id: '03000000-0000-4000-8000-000000000005')],
  appointments: 1,
);
final Json karimPerson = person(
  karim,
  given: 'كريم',
  father: 'خالد',
  family: 'العمر',
  sex: 'male',
  birthDate: '2021-09-19',
  minor: true,
);
final Json ahmadPerson = person(
  ahmad,
  given: 'أحمد',
  family: 'العلي',
  sex: 'male',
  birthDate: '1955-01-08',
  relation: 'parent',
  links: [
    chartLink(
      id: '04000000-0000-4000-8000-000000000006',
      file: 'needs_consent',
    ),
  ],
  appointments: 1,
);

Json familyList([List<Json>? people, List<String> unavailable = const []]) => {
  'items': people ?? [reemPerson, salmaPerson, karimPerson, ahmadPerson],
  'limit': 10,
  'unavailable': unavailable,
};

const personsPath = '/patient/persons';
const sessionPath = '/patient/session';
const privacyPath = '/public/privacy';
const signInPath = '/patient/sign-in';
const proofId = 'f0000000-0000-4000-8000-000000000001';

/// The app with an account open, its family and its privacy text agreed to.
TestApp signedInApp({Json? family, Json? session}) => TestApp(signedIn: true)
  ..api.answers[personsPath] = (200, family ?? familyList())
  ..api.answers[sessionPath] = (200, session ?? accountSession())
  ..api.answers[privacyPath] = (200, privacyText());

/// The app of nobody, with a server that lets them in.
TestApp guestApp() =>
    TestApp()..api.answers[privacyPath] = (200, privacyText());

Json privacyText({int version = 1}) => {
  'version': version,
  'date': version == 1 ? '2026-12-01' : '2027-03-15',
  'sections': [
    {
      'title': 'ماذا نحفظ',
      'paragraphs': [
        'رقم هاتفك واسمك وتاريخ ميلادك وجنسك، وأفراد عائلتك الذين تضيفهم.',
      ],
    },
    {
      'title': 'من يراه',
      'paragraphs': ['العيادة التي تحجز عندها ترى الاسم والهاتف والموعد.'],
    },
  ],
  'changes': [
    if (version > 1) 'صار سجل «من فتح ملفي في العيادة» يحفظ 12 شهرًا',
  ],
};

Json accountSession({
  int agreed = 1,
  int current = 1,
  String? deletesOn,
  bool inOneClinic = false,
}) => {
  'phoneMasked': '+963 ••• 123',
  'persons': const <Json>[],
  'consentVersion': agreed,
  'currentVersion': current,
  'expiresAt': '2027-03-20T08:00:00.000Z',
  'deletesOn': deletesOn,
  'family': 3,
  'fileViewers': 1,
  'sharedClinics': 1,
  'devices': 2,
  'inOneClinic': inOneClinic,
};

Json phoneProof({String code = 'K7M4PX', String state = 'waiting'}) => {
  'id': proofId,
  'code': code,
  'phrase': 'رمز التحقق في شفاء:',
  'platformPhone': code.isEmpty ? '' : '+963930000100',
  'expiresAt': '2026-12-20T08:10:00.000Z',
  'state': state,
};

Json signInRead({
  String state = 'waiting',
  String? next,
  int? attemptsLeft,
  String? identity,
  String? opensAt,
  String? token,
}) => {
  'state': state,
  'expiresAt': '2026-12-20T08:10:00.000Z',
  'next': next,
  'birthYearOf': next == 'birth_year' ? 'holder' : null,
  'attemptsLeft': attemptsLeft,
  'identity': identity,
  'deletesOn': null,
  'opensAt': opensAt,
  'token': token,
  'hold': null,
};

Json receptionCode([String code = '7Q2M8D']) => {
  'code': code,
  'qr': code,
  'expiresAt': '2026-12-20T08:10:00.000Z',
};

Json foundChart(
  String given, {
  String id = 'e0000000-0000-4000-8000-000000000001',
  String state = 'free',
}) => {
  'id': id,
  'givenName': given,
  'clinicName': 'مجمع النجار الطبي',
  'clinicPhone': '+963212123456',
  'state': state,
  'triesLeft': state == 'free' ? 3 : 0,
};

const foundPath = '/patient/charts/found';
const viewersPath = '/patient/consents';

Json fileViewer({String? name = 'ريم أحمد العلي'}) => {
  'id': 'd0000000-0000-4000-8000-000000000001',
  'name': name,
  'relation': 'parent',
  'since': '2026-12-19T08:00:00.000Z',
  'clinics': ['مجمع النجار الطبي'],
  'way': 'own_phone',
};
