// The components A-11b-05 adds for the account, booking and live turn screens,
// in their states: patient_samples.dart holds those of A-11b-02.
import 'package:flutter/widgets.dart';
import 'package:shifa_ui/shifa_ui.dart';

void _nothing() {}
void _index(int _) {}

final _typed = TextEditingController(text: '0930 000 123');

/// Golden file → state → widget.
final Map<String, Map<String, Widget>> accountSamples = {
  'called_card': {
    'called': const ShifaCalledCard(
      title: 'تفضّل إلى العيادة 2',
      detail: 'ريم أحمد العلي · رقم 31 · د. سامر حداد',
    ),
  },
  'turn_card_time': {
    'by time, with when to leave': const ShifaTurnCard(
      number: null,
      time: '11:50',
      now: null,
      ahead: null,
      status: ShifaBadge(
        label: 'لم يبدأ بعد',
        tone: ShifaStatusTone.neutral,
        glyph: ShifaGlyphs.clock,
      ),
      about: 'ريم أحمد العلي · د. سامر حداد · العيادة 2',
      note: 'انطلق نحو 11:30',
      onPressed: _nothing,
    ),
  },
  'segmented': {
    'two views': const ShifaSegmented(
      label: 'المواعيد',
      items: ['القادمة', 'السابقة'],
      selected: 0,
      onSelected: _index,
    ),
    'a field, not chosen': const ShifaSegmented(
      label: 'الجنس',
      showLabel: true,
      items: ['أنثى', 'ذكر'],
      selected: null,
      onSelected: _index,
    ),
  },
  'facts': {
    'of a booking': const ShifaFacts(
      facts: [
        ShifaFact(ShifaGlyphs.person, 'سلمى خالد العمر', '8 سنوات'),
        ShifaFact(ShifaGlyphs.banknote, 'المعاينة 150,000 ل.س'),
        ShifaFact(
          ShifaGlyphs.calendar,
          'تلغي أو تنقل حتى 06:15 غدًا',
          'بعدها تتصل بالعيادة',
        ),
      ],
    ),
  },
  'step_bar': {
    'second of four': const ShifaStepBar(
      step: 2,
      of: 4,
      label: 'الخطوة 2 من 4',
    ),
  },
  'panel': {
    'tint': const ShifaPanel(child: Text('الخميس 24/12 · 10:15')),
    'solid': const ShifaPanel(
      tone: ShifaPanelTone.solid,
      child: Text('تفضّل إلى العيادة 2'),
    ),
  },
  'select': {
    'chosen': const ShifaSelect(
      label: 'البلد',
      items: ['سوريا', 'تركيا'],
      selected: 0,
      onSelected: _index,
    ),
    'not chosen': const ShifaSelect(
      label: 'صلته بك',
      placeholder: 'اختر',
      items: ['ابن أو ابنة', 'أب أو أم'],
      selected: null,
      onSelected: _index,
    ),
  },
  'qr_code': {
    'a code': const ShifaQrCode(
      value: 'https://shifa.example/claim/7Q2M8D',
      label: 'رمز الدخول من الاستقبال',
    ),
  },
  'field_with_glyph': {
    'left to right': ShifaTextField(
      label: 'رقم الهاتف',
      controller: _typed,
      glyph: ShifaGlyphs.phone,
      leftToRight: true,
    ),
    'a search': const ShifaTextField(
      label: 'ابحث',
      placeholder: 'اسم طبيب أو عيادة',
      glyph: ShifaGlyphs.search,
    ),
  },
  'counted_button': {
    'two, many': const Row(
      children: [
        ShifaIconButton(
          glyph: ShifaGlyphs.bell,
          label: 'الإشعارات، 2 غير مقروءة',
          count: 2,
          onPressed: _nothing,
        ),
        ShifaIconButton(
          glyph: ShifaGlyphs.bell,
          label: 'الإشعارات، 12 غير مقروءة',
          count: 12,
          onPressed: _nothing,
        ),
      ],
    ),
  },
  'glyphs_account': {
    'new': const Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        ShifaIconBox(ShifaGlyphs.eye),
        ShifaIconBox(ShifaGlyphs.eyeOff),
        ShifaIconBox(ShifaGlyphs.pencil),
        ShifaIconBox(ShifaGlyphs.sun),
        ShifaIconBox(ShifaGlyphs.signOut),
        ShifaIconBox(ShifaGlyphs.list),
        ShifaIconBox(ShifaGlyphs.stethoscope),
        ShifaIconBox(ShifaGlyphs.drop),
      ],
    ),
  },
};
