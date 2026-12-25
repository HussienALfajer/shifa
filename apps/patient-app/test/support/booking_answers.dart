// A booking and an appointment as the server answers them, over the doctors
// of doctor_answers.dart. Invented people only.
import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'doctor_answers.dart';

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
