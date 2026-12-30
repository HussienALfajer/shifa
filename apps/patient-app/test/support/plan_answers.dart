import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'app.dart';
import 'file_answers.dart';
import 'store.dart';

/// Answers about the treatment plans of the drawings' family. All of it is
/// made up.
const planId = 'a9000000-0000-4000-8000-000000000009';
const salmaPlan = 'aa000000-0000-4000-8000-00000000000a';
const ahmadPlan = 'ab000000-0000-4000-8000-00000000000b';
const ahmadLink = '04000000-0000-4000-8000-000000000006';
const planPath = '$papersPath/$planId';
const answerPath = '$planPath/answers';

const root = 'b1000000-0000-4000-8000-000000000001';
const fill = 'b2000000-0000-4000-8000-000000000002';
const clean = 'b3000000-0000-4000-8000-000000000003';
const crown = 'b4000000-0000-4000-8000-000000000004';
const implant = 'b5000000-0000-4000-8000-000000000005';
const bridge = 'b6000000-0000-4000-8000-000000000006';
const _place = 'b7000000-0000-4000-8000-000000000007';

/// Whole units of [currency].
Json money(int whole, [String currency = 'USD']) => {
  'currency': currency,
  'minor': '${whole * 100}',
};

Json booking([String startsAt = '2027-01-12T07:30:00.000Z']) => {
  'id': 'b8000000-0000-4000-8000-000000000008',
  'startsAt': startsAt,
};

Json treatment(
  String id, {
  required String plain,
  required String name,
  required Json net,
  List<(int, String)> teeth = const [],
  String? place,
  int phase = 0,
  Json? before,
  bool? recommended,
  String state = 'offered',
}) => {
  'id': id,
  'plain': plain,
  'name': name,
  'teeth': [
    for (final (tooth, words) in teeth) {'tooth': tooth, 'words': words},
  ],
  'place': place,
  'phase': phase,
  'net': net,
  'before': before,
  'choice': recommended == null
      ? null
      : {'groupId': _place, 'recommended': recommended},
  'state': state,
  'doneOn': null,
  'charged': false,
  'mark': null,
  'appointment': null,
  'mayAnswer': true,
};

/// The six treatments of the drawings.
final List<Json> sixTreatments = [
  treatment(
    root,
    plain: 'سحب عصب',
    name: 'معالجة لبّية لرحى',
    teeth: [(46, 'ضرس تحت، يمينك')],
    net: money(60),
  ),
  treatment(
    fill,
    plain: 'حشوة بيضاء',
    name: 'حشوة ضوئية، سطحان',
    teeth: [(15, 'ضرس صغير فوق، يمينك')],
    net: money(900, 'TRY'),
  ),
  treatment(
    clean,
    plain: 'تنظيف الأسنان',
    name: 'تنظيف وتقليح',
    place: 'الفم كله',
    net: money(700, 'TRY'),
  ),
  treatment(
    crown,
    plain: 'تاج أبيض يغطي السن',
    name: 'تاج زيركون',
    teeth: [(46, 'ضرس تحت، يمينك')],
    phase: 1,
    net: money(108),
    before: money(120),
  ),
  treatment(
    implant,
    plain: 'سن مزروع في العظم وفوقه تاج',
    name: 'زرعة مع تاجها',
    teeth: [(36, 'ضرس تحت، يسارك')],
    phase: 1,
    net: money(450),
    recommended: true,
  ),
  treatment(
    bridge,
    plain: 'جسر يستند إلى السنين المجاورين',
    name: 'جسر زيركون',
    teeth: [
      (35, 'ضرس صغير تحت، يسارك'),
      (36, 'ضرس تحت، يسارك'),
      (37, 'ضرس تحت، يسارك'),
    ],
    phase: 1,
    net: money(360),
    recommended: false,
  ),
];

/// [items] with what [changes] says of each id.
List<Json> changed(Map<String, Json> changes, [List<Json>? items]) => [
  for (final item in items ?? sixTreatments) {...item, ...?changes[item['id']]},
];

/// [items] in which every state is [state] and nothing is answered here.
List<Json> all(String state, {bool mayAnswer = false, List<Json>? items}) => [
  for (final item in items ?? sixTreatments)
    {...item, 'state': state, 'mayAnswer': mayAnswer},
];

Json planCopy({
  List<Json>? items,
  String offer = '2026-000117',
  int version = 0,
  String state = 'open',
  String? whyNot,
  bool again = false,
  String validUntil = '2027-01-28',
  List<Json> phases = const [
    {'name': 'العاجل'},
    {'name': 'تركيب الأسنان'},
  ],
}) => {
  'offerNumber': offer,
  'answersVersion': version,
  'clinicName': 'مجمع النجار الطبي',
  'doctorName': 'د. سامر حداد',
  'validUntil': validUntil,
  'phases': phases,
  'items': items ?? sixTreatments,
  // Counted here again: the app shows its own sums (plan_draft_test.dart).
  'totals': const <Json>[],
  'again': again,
  'state': state,
  'mayAnswer':
      whyNot == null &&
      (items ?? sixTreatments).any((item) => item['mayAnswer'] == true),
  'whyNot': whyNot,
};

/// A plan that [whyNot] keeps from an answer here.
Json readOnly(String whyNot, {List<Json>? items, String state = 'open'}) =>
    planCopy(
      items: [
        for (final item in items ?? sixTreatments)
          {...item, 'mayAnswer': false},
      ],
      whyNot: whyNot,
      state: state,
    );

Json planRow({
  String id = planId,
  String personId = reem,
  String linkId = linkOne,
  String? mark = 'waits_for_answer',
  bool isNew = true,
  String? editedAt,
}) => {
  ...paperRow(
    id,
    kind: 'plan',
    personId: personId,
    linkId: linkId,
    date: '2026-12-29',
    isNew: isNew,
    editedAt: editedAt,
  ),
  'mark': mark,
};

Json planDetail(Json row, Json copy) => {
  ...paperDetail(row),
  'mouth': null,
  'plan': copy,
};

Json answered(Json copy, {List<Json> stillBooked = const []}) => {
  'plan': copy,
  'stillBooked': stillBooked,
};

/// The app of the family with [copy] for Reem, read there by [row].
TestApp planApp({Json? copy, Json? row}) {
  final own = row ?? planRow();
  return fileApp(papers: paperList([own, rxRow]))
    ..api.answers[planPath] = (200, planDetail(own, copy ?? planCopy()));
}

/// With a plan for Salma, whose mother answers.
TestApp childPlanApp([Json? copy]) {
  final row = planRow(id: salmaPlan, personId: salma, linkId: salmaLink);
  final milk = [
    treatment(
      root,
      plain: 'علاج عصب سن لبني',
      name: 'معالجة لب سن لبني',
      teeth: [(85, 'ضرس لبني تحت، يمين ابنتك')],
      net: money(30),
    ),
    treatment(
      fill,
      plain: 'حشوة بيضاء',
      name: 'حشوة ضوئية، سطحان',
      teeth: [(84, 'ضرس لبني تحت، يمين ابنتك')],
      net: money(900, 'TRY'),
    ),
  ];
  return fileApp(papers: paperList([row, rxRow]))
    ..api.answers['$papersPath/$salmaPlan'] = (
      200,
      planDetail(row, copy ?? planCopy(items: milk, phases: _one)),
    );
}

const _one = [
  {'name': null},
];

/// With a plan of the holder's father, who answers from his own phone.
TestApp adultPlanApp() {
  final row = planRow(
    id: ahmadPlan,
    personId: ahmad,
    linkId: ahmadLink,
    mark: null,
    isNew: false,
  );
  return fileApp(
      family: familyList([
        reemPerson,
        person(
          ahmad,
          given: 'أحمد',
          family: 'العلي',
          sex: 'male',
          birthDate: '1955-01-08',
          relation: 'parent',
          links: [chartLink(id: ahmadLink, why: 'consent')],
        ),
      ]),
      papers: paperList([row]),
    )
    ..api.answers['$papersPath/$ahmadPlan'] = (
      200,
      planDetail(row, readOnly('other_adult')),
    );
}
