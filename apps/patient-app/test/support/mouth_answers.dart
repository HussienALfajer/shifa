import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'app.dart';
import 'file_answers.dart';

/// Answers about the mouths of the drawings' family. All of it is made up.
const teeth = 'a7000000-0000-4000-8000-000000000007';
const salmaTeeth = 'a8000000-0000-4000-8000-000000000008';

/// One tooth of a copy, as the server sends it.
Json tooth(
  int number,
  String place, {
  bool beside = false,
  Json marks = const {},
  String? dot,
  List<String> found = const [],
  List<String> has = const [],
  List<String> plan = const [],
  Json kinds = const {},
  String words = '',
}) => {
  'tooth': number,
  'beside': beside,
  'marks': {
    'caries': <String>[],
    'fill': <String>[],
    'planFill': <String>[],
    'crown': false,
    'crownPlan': false,
    'canal': false,
    'canalPlan': false,
    'implant': false,
    'implantPlan': false,
    'pontic': false,
    'bridge': null,
    'gone': null,
    'out': false,
    ...marks,
  },
  'kinds': {'found': 'found', 'has': 'has', 'plan': 'plan', ...kinds},
  'dot': dot,
  'place': place,
  'words': words,
  'found': found,
  'has': has,
  'plan': plan,
};

/// A row of teeth, from the patient's right, with [told] in their places.
List<Json> _row(List<int> numbers, List<Json> told) => [
  for (final number in numbers) ...[
    told.firstWhere(
      (t) => t['tooth'] == number && t['beside'] == false,
      orElse: () => tooth(number, 'سن'),
    ),
    ...told.where((t) => t['tooth'] == number && t['beside'] == true),
  ],
];

const _adult = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, //
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
];
const _child = [
  16, 55, 54, 53, 12, 11, 21, 22, 63, 64, 65, 26, //
  46, 85, 84, 83, 42, 41, 31, 32, 73, 74, 75, 36,
];

Json mouth(
  List<Json> told, {
  List<int> numbers = _adult,
  String to = 'self',
  String day = '2026-12-16',
  List<Json> whole = const [],
}) => {
  'takenOn': day,
  'doctorName': 'د. سامر حداد',
  'clinicName': 'مجمع النجار الطبي',
  'to': to,
  'teeth': _row(numbers, told),
  'whole': whole,
};

const Json _gone = {'gone': 'missing'};
const Json _isGone = {'has': 'gone'};
const _missing = 'السن غير موجود';

/// Every mark of the legend.
final Json adultMouth = mouth(
  [
    for (final (n, place) in [
      (18, 'ضرس العقل فوق، يمينك'),
      (28, 'ضرس العقل فوق، يسارك'),
    ])
      tooth(
        n,
        place,
        marks: _gone,
        has: [_missing],
        kinds: _isGone,
        words: 'هذا السن غير موجود.',
      ),
    tooth(
      17,
      'ضرس فوق، يمينك',
      dot: 'watch',
      found: ['نراقب هذا السن في الزيارات القادمة'],
      kinds: {'found': 'watch'},
      words: 'نراقب هذا السن في الزيارات القادمة.',
    ),
    tooth(
      16,
      'ضرس فوق، يمينك',
      marks: {
        'fill': ['M', 'O', 'D'],
      },
      has: ['فيه حشوة'],
      words: 'في هذا السن حشوة.',
    ),
    tooth(
      14,
      'ضرس صغير فوق، يمينك',
      marks: {
        'caries': ['D'],
        'planFill': ['O', 'D'],
      },
      found: ['نخر (تسوّس) بينه وبين السن المجاور'],
      plan: ['حشوة (عند طبيب آخر)'],
      words: 'هنا نخر بينه وبين السن المجاور. نضع له حشوة.',
    ),
    tooth(
      11,
      'سن أمامي فوق، يمينك',
      marks: {'crown': true},
      has: ['عليه تاج'],
      words: 'على هذا السن تاج.',
    ),
    tooth(
      11,
      'سن زائد قرب سن أمامي فوق، يمينك',
      beside: true,
      has: ['سن زائد'],
      words: 'هنا سن زائد.',
    ),
    tooth(
      23,
      'ناب فوق، يسارك',
      marks: {
        'caries': ['B'],
      },
      found: ['نخر (تسوّس) من الأمام'],
      words: 'هنا نخر من الأمام.',
    ),
    for (final (n, pontic) in [(24, false), (25, true), (26, false)])
      tooth(
        n,
        'ضرس فوق، يسارك',
        marks: {
          'crown': true,
          'bridge': 'existing',
          'pontic': pontic,
          if (pontic) 'gone': 'extracted',
        },
        has: ['جزء من جسر'],
        words: 'هذا السن جزء من جسر.',
      ),
    tooth(
      48,
      'ضرس العقل تحت، يمينك',
      dot: 'found',
      marks: {'out': true},
      found: ['السن لم يخرج إلى مكانه'],
      plan: ['قلع'],
      kinds: {'plan': 'out'},
      words: 'السن لم يخرج إلى مكانه. نقلع هذا السن.',
    ),
    tooth(
      46,
      'ضرس تحت، يمينك',
      marks: {
        'caries': ['O'],
        'crownPlan': true,
        'canalPlan': true,
      },
      found: ['نخر (تسوّس) على وجه المضغ', 'التهاب في العظم حول طرف الجذر'],
      plan: ['سحب عصب', 'تاج'],
      words:
          'هنا نخر في السن، على وجه المضغ. حول طرف الجذر التهاب في العظم. '
          'ننظّف داخل السن ونحشو جذوره. نغطي السن بتاج يحميه.',
    ),
    tooth(
      44,
      'ضرس صغير تحت، يمينك',
      marks: {'gone': 'missing', 'implantPlan': true},
      has: [_missing],
      plan: ['زرعة'],
      kinds: _isGone,
      words: 'هذا السن غير موجود. نضع زرعة مكانه.',
    ),
    tooth(
      36,
      'ضرس تحت، يسارك',
      marks: {'crown': true, 'canal': true},
      has: ['عليه تاج', 'سُحب عصبه'],
      words: 'على هذا السن تاج، وسُحب عصبه.',
    ),
  ],
  whole: [
    {'text': 'إزالة القلح والتلميع', 'kind': 'plan'},
  ],
);

/// Of a girl of eight, for her mother.
final Json childMouth = mouth(
  [
    tooth(
      54,
      'ضرس لبني فوق، يمين ابنتك',
      marks: {
        'fill': ['O'],
      },
      has: ['فيه حشوة'],
      words: 'في هذا السن حشوة.',
    ),
    tooth(
      85,
      'ضرس لبني تحت، يمين ابنتك',
      marks: {
        'caries': ['O', 'D'],
      },
      found: ['نخر (تسوّس) على وجه المضغ وبينه وبين السن المجاور'],
      words: 'هنا نخر في السن.',
    ),
    tooth(
      74,
      'ضرس لبني تحت، يسار ابنتك',
      marks: {
        'caries': ['O', 'M'],
        'out': true,
      },
      found: ['نخر (تسوّس) كبير'],
      plan: ['قلع'],
      kinds: {'plan': 'out'},
      words: 'هنا نخر كبير. نقلع هذا السن.',
    ),
    tooth(
      36,
      'ضرس تحت، يسار ابنتك',
      has: ['عليه طبقة تحميه'],
      words: 'على هذا السن طبقة تحميه.',
    ),
  ],
  numbers: _child,
  to: 'daughter',
);

/// Treated before, and nothing to do now.
final Json calmMouth = mouth([
  tooth(
    36,
    'ضرس تحت، يسارك',
    marks: {'crown': true},
    has: ['عليه تاج'],
    words: 'على هذا السن تاج.',
  ),
]);

final Json teethRow = paperRow(teeth, kind: 'teeth', isNew: true);
final Json salmaTeethRow = paperRow(
  salmaTeeth,
  kind: 'teeth',
  personId: salma,
  linkId: salmaLink,
);

/// [row] as it opens on [copy].
Json mouthDetail(Json row, Json copy) => {...paperDetail(row), 'mouth': copy};

/// The app of the family with [copy] for Reem and a mouth for Salma.
TestApp mouthApp([Json? copy]) =>
    fileApp(papers: paperList([teethRow, rxRow, salmaTeethRow]))
      ..api.answers['$papersPath/$teeth'] = (
        200,
        mouthDetail(teethRow, copy ?? adultMouth),
      )
      ..api.answers['$papersPath/$salmaTeeth'] = (
        200,
        mouthDetail(salmaTeethRow, childMouth),
      );
