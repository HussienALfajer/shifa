import 'package:patient_app/src/data/store/patient_store.dart';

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
