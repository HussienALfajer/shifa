// The words around a mouth (slice B-01-08), and mouths to draw.
import 'package:flutter/widgets.dart';
import 'package:shifa_ui/shifa_ui.dart';

void _nothing() {}

const _lines = [
  ShifaToothLine(kind: ShifaToothKind.found, text: 'نخر (تسوّس) كبير'),
  ShifaToothLine(
    kind: ShifaToothKind.watch,
    text: 'نراقب هذا السن في الزيارات القادمة',
  ),
  ShifaToothLine(kind: ShifaToothKind.has, text: 'فيه حشوة'),
  ShifaToothLine(kind: ShifaToothKind.gone, text: 'السن غير موجود'),
  ShifaToothLine(kind: ShifaToothKind.plan, text: 'مخطط له: سحب عصب، تاج'),
  ShifaToothLine(kind: ShifaToothKind.out, text: 'مخطط له: قلع'),
];

/// What the pressed tooth says, and the rows of the lists.
const Map<String, Map<String, Widget>> mouthSamples = {
  'tooth_words': {
    'before a press': ShifaToothTold(
      words: 'اضغط أي سن لتعرف ما فيه وما هو مخطط له.',
    ),
    'a tooth': ShifaToothTold(
      place: 'ضرس تحت، يمينك',
      number: 'السن 46',
      words: 'هنا نخر في السن، على وجه المضغ. نغطي السن بتاج يحميه.',
    ),
    'rows': ShifaRowList(
      rows: [
        ShifaToothRow(
          place: 'ضرس تحت، يمينك',
          number: 'السن 46',
          lines: _lines,
          selected: false,
          onPressed: _nothing,
        ),
        ShifaToothRow(
          place: 'ضرس لبني تحت، يسار ابنتك',
          number: 'السن 74',
          lines: [
            ShifaToothLine(kind: ShifaToothKind.out, text: 'مخطط له: قلع'),
          ],
          selected: true,
          onPressed: _nothing,
        ),
      ],
    ),
  },
};

const ShifaToothSide _top = ShifaToothSide.top;
const _gone = ShifaToothMarks(isMissing: true, isTreated: true);

Map<int, ShifaToothMarks> _mouth(
  List<int> numbers,
  Map<int, ShifaToothMarks> marks,
) => {for (final n in numbers) n: marks[n] ?? const ShifaToothMarks()};

/// An adult's, with every mark there is.
final Map<int, ShifaToothMarks> adult = _mouth(
  const [
    18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, //
    48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
  ],
  const {
    18: _gone,
    28: _gone,
    17: ShifaToothMarks(dot: ShifaToothKind.watch),
    16: ShifaToothMarks(
      filled: {ShifaToothSide.mesial, _top, ShifaToothSide.distal},
      isTreated: true,
    ),
    14: ShifaToothMarks(decay: {ShifaToothSide.distal}, isPlanned: true),
    12: ShifaToothMarks(isTreated: true),
    11: ShifaToothMarks(isCrowned: true, isTreated: true),
    23: ShifaToothMarks(decay: {ShifaToothSide.cheek}),
    48: ShifaToothMarks(isOut: true, dot: ShifaToothKind.found),
    46: ShifaToothMarks(decay: {_top}, isPlanned: true),
    44: ShifaToothMarks(isMissing: true, isPlanned: true),
    35: _gone,
    36: ShifaToothMarks(isImplant: true, isTreated: true),
    37: ShifaToothMarks(isImplant: true, isCrowned: true, isTreated: true),
  },
);

/// A child's of eight: a milk tooth lost early, another whose follower came.
final Map<int, ShifaToothMarks> child = _mouth(
  const [
    16, 55, 14, 53, 12, 11, 21, 22, 63, 64, 65, 26, //
    46, 85, 84, 83, 42, 41, 31, 32, 73, 74, 75, 36,
  ],
  const {
    85: ShifaToothMarks(decay: {_top, ShifaToothSide.distal}),
    74: ShifaToothMarks(decay: {_top}, isOut: true),
    64: _gone,
  },
);

/// A child's of four.
final Map<int, ShifaToothMarks> small = _mouth(
  const [
    55, 54, 53, 52, 51, 61, 62, 63, 64, 65, //
    85, 84, 83, 82, 81, 71, 72, 73, 74, 75,
  ],
  const {
    51: ShifaToothMarks(decay: {ShifaToothSide.mesial}),
    61: ShifaToothMarks(decay: {ShifaToothSide.mesial}),
    85: _gone,
  },
);

/// [teeth] on their sheet.
Widget mouthOf(
  Map<int, ShifaToothMarks> teeth, {
  int? chosen,
  ValueChanged<int>? onTooth,
}) => ShifaMouth(
  teeth: teeth,
  chosen: chosen,
  right: 'يمينك',
  left: 'يسارك',
  legend: const {
    ShifaToothKind.found: 'يحتاج علاجًا',
    ShifaToothKind.watch: 'نراقبه',
    ShifaToothKind.has: 'عولج',
    ShifaToothKind.gone: 'سن غير موجود',
    ShifaToothKind.plan: 'علاج مخطط له',
    ShifaToothKind.out: 'قلع مخطط له',
  },
  onTooth: onTooth ?? (_) {},
);
