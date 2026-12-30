// The treatments of a plan and their answers (slice B-02-06; drawings
// design/screens/dental-plans/app-*). The amounts are made up.
import 'package:flutter/widgets.dart';
import 'package:shifa_ui/shifa_ui.dart';

import 'fixtures.dart';

void _nothing() {}

const _yes = ShifaAnswerButton(
  label: 'أقبل',
  selected: false,
  onPressed: _nothing,
);
const _no = ShifaAnswerButton(
  label: 'لا أريده',
  selected: false,
  refuses: true,
  onPressed: _nothing,
);

/// Golden file → state → widget.
const Map<String, Map<String, Widget>> planSamples = {
  'treatment': {
    'asked': ShifaTreatment(
      title: 'سحب عصب',
      detail: 'السن 46 · معالجة لبّية لرحى',
      price: '60 دولار',
      answersLabel: 'ردك على سحب عصب',
      answers: [_yes, _no],
    ),
    'accepted now': ShifaTreatment(
      title: 'تاج أبيض يغطي السن',
      detail: 'السن 46 · تاج زيركون',
      price: '95 دولار',
      priceNote: 'قبل الحسم 120 دولار',
      notes: [
        ShifaTreatmentNote(
          'كان 108 دولار، صار 95 دولار',
          tone: ShifaTreatmentTone.changed,
        ),
      ],
      answers: [
        ShifaAnswerButton(label: 'أقبل', selected: true, onPressed: _nothing),
        _no,
      ],
    ),
    'refused now': ShifaTreatment(
      title: 'تنظيف الأسنان',
      detail: 'الفم كله · تنظيف وتقليح',
      price: '1,250,000 ل.س',
      notes: [ShifaTreatmentNote('جديد', tone: ShifaTreatmentTone.changed)],
      answers: [
        _yes,
        ShifaAnswerButton(
          label: 'لا أريده',
          selected: true,
          refuses: true,
          onPressed: _nothing,
        ),
      ],
    ),
    'answered': ShifaTreatment(
      title: 'حشوة بيضاء',
      detail: 'السن 15 · حشوة ضوئية، سطحان',
      price: '900 ل.ت',
      notes: [ShifaTreatmentNote('قبلته', tone: ShifaTreatmentTone.good)],
      change: ShifaTreatmentChange(
        label: 'غيّر ردي',
        spoken: 'غيّر ردك على حشوة بيضاء',
        onPressed: _nothing,
      ),
    ),
    'done': ShifaTreatment(
      title: 'سحب عصب',
      detail: 'السن 46 · معالجة لبّية لرحى',
      price: '60 دولار',
      notes: [
        ShifaTreatmentNote(
          'أُنجز 5/1/2027',
          tone: ShifaTreatmentTone.good,
          checked: true,
        ),
      ],
    ),
  },
  'plan_parts': {
    'solutions': ShifaDashedFrame(
      children: [
        Text('لهذا المكان أكثر من حل.'),
        ShifaTreatment(
          title: 'سن مزروع في العظم وفوقه تاج',
          detail: 'السن 36 · زرعة مع تاجها',
          price: '450 دولار',
          notes: [ShifaTreatmentNote('يقترحه الطبيب')],
          answers: [
            ShifaAnswerButton(
              label: 'أختار هذا',
              selected: true,
              onPressed: _nothing,
            ),
          ],
        ),
        ShifaAnswerButton(
          label: 'لا أريد أيًّا منهما',
          selected: false,
          refuses: true,
          onPressed: _nothing,
        ),
      ],
    ),
    'sum': ShifaPlanSum(
      label: 'مجموع الخطة',
      amounts: ['1,600 ل.ت', '618 دولار'],
      note: 'محسوب فيه الحل الذي يقترحه الطبيب.',
    ),
    'lines': ShifaPlanLines(
      lines: [
        (title: 'سحب عصب', place: 'السن 46', price: '60 دولار'),
        (
          title: 'سن مزروع في العظم وفوقه تاج',
          place: 'السن 36',
          price: '450 دولار',
        ),
        (title: 'تنظيف الأسنان', place: 'الفم كله', price: null),
      ],
    ),
  },
};

/// The row of a plan that waits, and of one whose offer is over.
final Widget planRows = ShifaRowList(
  rows: [
    for (final (state, words) in [
      (ShifaPaperState.waiting, 'تنتظر ردك'),
      (ShifaPaperState.over, 'انتهى العرض'),
    ])
      ShifaPaperRow(
        title: 'خطة العلاج',
        doctor: 'د. ${people[1].name}',
        clinic: 'عيادة الياسمين · فرع الشهباء',
        glyph: ShifaGlyphs.list,
        state: state,
        askLabel: words,
        onPressed: _nothing,
      ),
  ],
);
