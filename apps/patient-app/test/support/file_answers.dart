import 'dart:convert';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'app.dart';
import 'store.dart';

/// Answers about the papers and the health of the drawings' family. All of it
/// is made up.
const rx = 'a1000000-0000-4000-8000-000000000001';
const report = 'a2000000-0000-4000-8000-000000000002';
const visit = 'a3000000-0000-4000-8000-000000000003';
const oldRx = 'a4000000-0000-4000-8000-000000000004';
const scan = 'a5000000-0000-4000-8000-000000000005';
const salmaRx = 'a6000000-0000-4000-8000-000000000006';
const salmaLink = '03000000-0000-4000-8000-000000000005';

const papersPath = '/patient/papers';
const healthPath = '$personsPath/$reem/health';
const openingsPath = '$personsPath/$reem/openings';

/// Not a real PDF: the phone of a test draws any bytes.
final pdfBytes = Uint8List.fromList(utf8.encode('%PDF-1.7 made up'));

/// A real picture: grey stripes.
final Uint8List pngBytes = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAABQBAMAAABbkW52AAAAGFBMVEXu7u7V1dW6urqioqKQkJBl'
  'ZWUUFBQJCQkqiKP+AAABAUlEQVR42u2WQQ6DMBADKa3Uj/EWzv05+YF7KNDsZpyoUo9wCCiymASv'
  's9zWqX/N0yX4j+DxuamcM9s+qCz4Bh0PJSCKUR2CaqLsg8wiM4F3oc42MyELGgIi1PmSDSEJAkEO'
  'obCMeUCIAiAAQmiWJQQBEXw9kFlEqAVIsPVAZiGhEjDB1QOZ1RCSWYZg6oHMMoRT4AhcD2SWIxwC'
  'S8B6ILMsIce/IVA9WLOQAMHRNKiHU/Rs7Y6EFwdH7qQ1hGA3EZrgyB3mjlDbnQmi4Mj1CyKUZDcT'
  'UnDkWpInmGR9CTE4GnU9IHCyKkIIjkaNlQiYrJpQB0ed1nxfwuR2/cP8LngDSnypLtbomIgAAAAA'
  'SUVORK5CYII=',
);

Json paperRow(
  String id, {
  String kind = 'prescription',
  String? title,
  String personId = reem,
  String linkId = linkOne,
  String clinic = 'مجمع النجار الطبي',
  String? doctor = 'د. سامر حداد',
  String date = '2026-12-16',
  bool isNew = false,
  String state = 'valid',
  String? replacedBy,
  String? editedAt,
}) => {
  'id': id,
  'kind': kind,
  'title': title,
  'personId': personId,
  'linkId': linkId,
  'clinicName': clinic,
  'doctorName': doctor,
  'date': date,
  'isNew': isNew,
  'state': state,
  'replacedBy': replacedBy,
  'editedAt': editedAt,
};

final Json rxRow = paperRow(rx, isNew: true);
final Json reportRow = paperRow(report, kind: 'report', isNew: true);
final Json visitRow = paperRow(visit, kind: 'summary', isNew: true);
final Json oldRxRow = paperRow(
  oldRx,
  date: '2026-12-02',
  state: 'cancelled',
  replacedBy: rx,
);
final Json scanRow = paperRow(
  scan,
  kind: 'attachment',
  title: 'صورة أشعة',
  linkId: linkTwo,
  clinic: 'مركز النور',
  doctor: 'د. ديما الأحمد',
  date: '2026-11-22',
);
final Json salmaRow = paperRow(salmaRx, personId: salma, linkId: salmaLink);

Json paperList(
  List<Json> items, {
  List<String> closed = const [],
  List<String> unavailable = const [],
  String? next,
}) => {
  'items': items,
  'nextCursor': next,
  'closed': closed,
  'unavailable': unavailable,
};

final Json allPapers = paperList([
  rxRow,
  reportRow,
  visitRow,
  salmaRow,
  oldRxRow,
  scanRow,
]);

Json fileOf(Uint8List bytes, {String mime = 'application/pdf'}) => {
  'mime': mime,
  'sha256': '${sha256.convert(bytes)}',
  'bytes': bytes.length,
  'canShare': true,
};

Json paperDetail(
  Json row, {
  Json? file,
  List<Json> lines = const [],
  Json? summary,
}) => {
  ...row,
  'number': row['kind'] == 'prescription' ? '2026-000431' : null,
  'clinicPhone': '+963212123456',
  'file': file,
  'lines': lines,
  'summary': summary,
};

Json line(
  String name,
  String strength,
  String form,
  String directions, [
  int? quantity,
]) => {
  'name': name,
  'strength': strength,
  'form': form,
  'directions': directions,
  'quantity': quantity,
};

final List<Json> rxLines = [
  line(
    'Paracetamol',
    '500 mg',
    'حبوب',
    'حبة كل 8 ساعات عند اللزوم، 5 أيام',
    15,
  ),
  line('Chlorhexidine', '0.12%', 'مضمضة', 'مرتين يوميًا، 7 أيام'),
  line('Sodium chloride', '0.9%', 'بخاخ أنف', '3 مرات يوميًا'),
];

final Json rxDetail = paperDetail(
  rxRow,
  file: fileOf(pdfBytes),
  lines: rxLines,
);

Json summaryWords({List<Json> changed = const []}) => {
  'found': 'التهاب حلق خفيف.',
  'todo':
      'راحة وسوائل دافئة، والدواء كما في الوصفة. '
      'راجع العيادة إن بقيت الحرارة أكثر من 3 أيام.',
  'followUp': changed.isEmpty
      ? 'بعد 10 أيام، أو قبلها إن ساءت الأعراض.'
      : 'بعد 7 أيام.',
  'changed': changed,
};

/// The app of the family, with everybody's papers and what they say.
TestApp fileApp({Json? family, Json? papers}) => signedInApp(family: family)
  ..api.answers[papersPath] = (200, papers ?? allPapers)
  ..api.answers['$papersPath/$rx'] = (200, rxDetail)
  ..api.answers['$papersPath/$rx/file'] = (200, pdfBytes)
  ..api.answers['$papersPath/$oldRx'] = (
    200,
    paperDetail(
      oldRxRow,
      file: {...fileOf(pdfBytes), 'canShare': false},
      lines: rxLines,
    ),
  )
  ..api.answers['$papersPath/$oldRx/file'] = (200, pdfBytes)
  ..api.answers['$papersPath/$scan'] = (
    200,
    paperDetail(scanRow, file: fileOf(pngBytes, mime: 'image/png')),
  )
  ..api.answers['$papersPath/$scan/file'] = (200, pngBytes)
  ..api.answers['$papersPath/$visit'] = (
    200,
    paperDetail(visitRow, summary: summaryWords()),
  );

Json said(List<String> items) => {'says': 'items', 'items': items};
const Json nothing = {'says': 'none', 'items': <String>[]};

Json health({
  String personId = reem,
  Json? allergies,
  Json? chronic,
  Json? medicines,
  String? blood,
  bool readOnly = false,
  int version = 0,
  bool shared = true,
  List<String> unavailable = const [],
}) => {
  'personId': personId,
  'allergies': allergies,
  'chronic': chronic,
  'medicines': medicines,
  'blood': blood,
  'readOnly': readOnly,
  'updatedAt': version == 0 ? null : '2026-12-16T08:00:00.000Z',
  'version': version,
  'sharedWith': [
    {'clinicId': najjar, 'name': 'مجمع النجار الطبي', 'on': shared},
    {
      'clinicId': 'c2000000-0000-4000-8000-000000000002',
      'name': 'مركز النور',
      'on': false,
    },
  ],
  'unavailable': unavailable,
};

final Json reemHealth = health(
  allergies: said(['بنسلين', 'فول سوداني']),
  chronic: said(['ربو']),
  medicines: nothing,
  blood: 'A+',
  version: 3,
);

TestApp healthApp([Json? answers]) =>
    signedInApp()..api.answers[healthPath] = (200, answers ?? reemHealth);

Json opening(String day, String role, [String clinic = 'مجمع النجار الطبي']) =>
    {'day': day, 'role': role, 'clinicName': clinic};

Json openingList(
  List<Json> items, {
  String? next,
  List<String> unavailable = const [],
}) => {'items': items, 'nextCursor': next, 'unavailable': unavailable};

final Json reemOpenings = openingList([
  opening('2026-12-23', 'doctor'),
  opening('2026-12-23', 'reception'),
  opening('2026-12-16', 'assistant'),
  opening('2026-11-22', 'support'),
], next: 'older');
