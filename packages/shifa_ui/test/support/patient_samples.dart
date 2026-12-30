// Every component of the patient app's sheet (A-11b, board
// A11bSheetComponents) in its states, once: the goldens draw them, and
// patient_components_test.dart holds each to the rules of every widget
// (48 dp, a name for a screen reader, no overflow at twice the text size).
import 'package:flutter/widgets.dart';
import 'package:shifa_ui/shifa_ui.dart';

import 'fixtures.dart';
import 'plan_samples.dart';

final String _doctor = 'د. ${people[1].name}';
const _clinic = 'عيادة الياسمين · فرع الشهباء';

void _nothing() {}
void _index(int _) {}
void _flag(bool _) {}
void _time(String _) {}

/// The app's five tabs.
const tabs = [
  ShifaTab(glyph: ShifaGlyphs.home, label: 'الرئيسية'),
  ShifaTab(glyph: ShifaGlyphs.calendar, label: 'مواعيدي'),
  ShifaTab(glyph: ShifaGlyphs.search, label: 'بحث'),
  ShifaTab(glyph: ShifaGlyphs.document, label: 'ملفي'),
  ShifaTab(glyph: ShifaGlyphs.person, label: 'حسابي'),
];

const _moving = ShifaBadge(label: 'الدور يتحرك', tone: ShifaStatusTone.info);

/// The family's choices of a switcher.
final List<ShifaChoice> family = [
  const ShifaChoice('الكل'),
  for (final person in people)
    ShifaChoice(person.name.split(' ').first, person: person.name),
];

/// Five days: one closed, one full.
const days = [
  ShifaDay(weekday: 'الأربعاء', number: '23', note: '6 أوقات'),
  ShifaDay(weekday: 'الخميس', number: '24', note: '11 وقتًا'),
  ShifaDay(weekday: 'الجمعة', number: '25', note: 'عطلة', open: false),
  ShifaDay(weekday: 'السبت', number: '26', note: 'اكتمل', open: false),
  ShifaDay(weekday: 'الأحد', number: '27', note: '14 وقتًا'),
];

/// A morning with one time taken meanwhile.
const times = <ShifaTime>[
  (time: '09:00', open: true),
  (time: '09:30', open: true),
  (time: '10:15', open: true),
  (time: '10:45', open: false),
  (time: '11:00', open: true),
  (time: '11:30', open: true),
];

/// Golden file → state → widget.
final Map<String, Map<String, Widget>> samples = {
  'tab_bar': {
    'home': const ShifaTabBar(tabs: tabs, selected: 0, onSelected: _index),
    'file': const ShifaTabBar(tabs: tabs, selected: 3, onSelected: _index),
  },
  'turn_card': {
    'moving': ShifaTurnCard(
      number: 31,
      now: 27,
      ahead: 3,
      status: _moving,
      about: '${people[0].name} · $_doctor · العيادة 2',
      expected: '11:50',
      onPressed: _nothing,
    ),
    'as it was': ShifaTurnCard(
      number: 31,
      now: 27,
      ahead: 3,
      status: const ShifaBadge(
        label: 'كما كان 09:12',
        tone: ShifaStatusTone.warning,
      ),
      about: '${people[0].name} · $_doctor · العيادة 2',
      onPressed: _nothing,
    ),
  },
  'turn_view': {
    'near': const ShifaTurnView(
      number: 31,
      now: 28,
      ahead: 2,
      status: _moving,
      expected: '11:50',
      note: 'حُدّث الآن · الوقت تقدير وقد يتغير',
    ),
    'before the first call': const ShifaTurnView(
      number: 131,
      now: null,
      ahead: null,
      status: ShifaBadge(
        label: 'لم يبدأ بعد',
        tone: ShifaStatusTone.neutral,
        glyph: ShifaGlyphs.clock,
      ),
    ),
  },
  'call_view': {
    'called': ShifaCallView(
      number: 31,
      title: 'تفضّل إلى العيادة 2',
      who: '${people[0].name} · $_doctor',
      detail: 'الطابق 2 · نودي 11:46',
    ),
  },
  'booked_mark': {'booked': const Center(child: ShifaBookedMark())},
  'appointment_card': {
    'to confirm': ShifaAppointmentCard(
      when: 'غدًا الخميس 24/12 · 10:15',
      person: people[2].name,
      doctor: '$_doctor · طب عام',
      place: _clinic,
      status: const ShifaBadge(label: 'أكّد حضورك', tone: ShifaStatusTone.info),
      onPressed: _nothing,
    ),
    'queued': ShifaAppointmentCard(
      when: 'الأحد 27/12 · 17:30',
      person: people[3].name,
      doctor: '$_doctor · عظمية',
      place: _clinic,
      status: const ShifaBadge(
        label: 'أكّدت الحضور',
        tone: ShifaStatusTone.success,
      ),
      note: 'بانتظار الاتصال',
      onPressed: _nothing,
    ),
  },
  'doctor_card': {
    'favourite': ShifaDoctorCard(
      name: _doctor,
      specialty: 'طب عام',
      place: '$_clinic، حلب',
      next: 'أقرب وقت: اليوم 17:15',
      status: const ShifaBadge(
        label: 'طبيب موثّق',
        tone: ShifaStatusTone.success,
      ),
      favourite: true,
      onFavourite: _flag,
      onPressed: _nothing,
    ),
    'by phone': ShifaDoctorCard(
      name: 'د. ${people[3].name}',
      specialty: 'طب عام',
      place: '$_clinic، حلب',
      next: 'الحجز بالهاتف فقط',
      onFavourite: _flag,
      onPressed: _nothing,
    ),
  },
  'paper_row': {
    'new, read, void': ShifaRowList(
      rows: [
        ShifaPaperRow(
          title: 'وصفة طبية',
          doctor: _doctor,
          clinic: _clinic,
          glyph: ShifaGlyphs.medicines,
          state: ShifaPaperState.fresh,
          onPressed: _nothing,
        ),
        ShifaPaperRow(
          title: 'إجازة مرضية',
          doctor: _doctor,
          clinic: _clinic,
          glyph: ShifaGlyphs.document,
          onPressed: _nothing,
        ),
        ShifaPaperRow(
          title: 'وصفة طبية',
          doctor: _doctor,
          clinic: _clinic,
          glyph: ShifaGlyphs.medicines,
          state: ShifaPaperState.cancelled,
          onPressed: _nothing,
        ),
      ],
    ),
    'waits, over': planRows,
    'plain rows': const ShifaRowList(
      rows: [
        ShifaRow(
          title: 'نبّهني',
          subtitle: 'حين يبقى أمامك 3',
          leading: ShifaIconBox(ShifaGlyphs.bellRing),
          end: Text('غيّر'),
          onPressed: _nothing,
        ),
        ShifaRow(
          title: 'الإشعارات متوقفة',
          leading: ShifaIconBox(
            ShifaGlyphs.warning,
            tone: ShifaIconBoxTone.warning,
          ),
        ),
      ],
    ),
  },
  'choice_bar': {
    'people': ShifaChoiceBar(
      choices: family,
      selected: 1,
      onSelected: _index,
      label: 'الأشخاص',
    ),
    'filters': const ShifaChoiceBar(
      choices: [
        ShifaChoice('الكل'),
        ShifaChoice('وصفات'),
        ShifaChoice('تقارير'),
        ShifaChoice('إجازات'),
      ],
      selected: 0,
      onSelected: _index,
    ),
  },
  'option': {
    'chosen, not, disabled': Column(
      spacing: 8,
      children: [
        const ShifaOption(
          title: '3 مرضى',
          detail: 'اختيار العيادة',
          selected: true,
          onSelected: _nothing,
        ),
        ShifaOption(
          title: people[0].name,
          selected: false,
          leading: ShifaAvatar(name: people[0].name, decorative: true),
          onSelected: _nothing,
        ),
        const ShifaOption(title: '5 مرضى', selected: false, onSelected: null),
      ],
    ),
  },
  'days_and_times': {
    'a day and a time': const Column(
      spacing: 16,
      children: [
        ShifaDayBar(days: days, selected: 1, onSelected: _index),
        ShifaTimeGrid(
          title: 'صباحًا',
          times: times,
          selected: '10:15',
          onSelected: _time,
        ),
      ],
    ),
  },
  'code_cells': {
    'shown': const ShifaCodeCells(code: 'K7M4PX'),
    'typing': const ShifaCodeCells(code: '7305', active: true),
    'wrong': const ShifaCodeCells(code: '730512', error: true),
  },
  'notice': {
    'tones': const Column(
      spacing: 12,
      children: [
        ShifaNotice(
          tone: ShifaStatusTone.info,
          title: 'ملفه الطبي مغلق',
          text: 'أوراقه تُفتح حين يوافق هو.',
        ),
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.clock,
          title: 'تأخر الطبيب 15 دقيقة',
          text: 'عدّلنا الوقت المتوقع.',
        ),
        ShifaNotice(
          tone: ShifaStatusTone.danger,
          title: 'الرمز غير صحيح',
          text: 'اطلب رمزًا جديدًا.',
          action: ShifaButton(label: 'رمز جديد', onPressed: _nothing),
        ),
        ShifaNotice(
          tone: ShifaStatusTone.success,
          title: 'الإشعارات تعمل',
          text: 'آخر إشعار وصل أمس.',
        ),
      ],
    ),
    'offline': const ShifaOfflineBand(
      text: 'لا اتصال. ترى ما حُفظ على هاتفك اليوم 09:12.',
    ),
  },
  'badge': {
    'tones': const Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        ShifaBadge(label: 'أكّدت الحضور', tone: ShifaStatusTone.success),
        ShifaBadge(label: 'أكّد حضورك', tone: ShifaStatusTone.info),
        ShifaBadge(
          label: 'بانتظار موافقة العيادة',
          tone: ShifaStatusTone.warning,
        ),
        ShifaBadge(label: 'ألغيته أنت', tone: ShifaStatusTone.neutral),
        ShifaBadge(label: 'ملغاة', tone: ShifaStatusTone.danger),
      ],
    ),
  },
  'empty_state': {
    'no appointments': const ShifaCard(
      padding: ShifaTokens.space4,
      child: ShifaEmptyState(
        glyph: ShifaGlyphs.calendar,
        title: 'لا مواعيد قادمة',
        text: 'تظهر هنا مواعيد عائلتك.',
        action: ShifaButton(
          label: 'احجز موعدًا',
          variant: ShifaButtonVariant.primary,
          onPressed: _nothing,
        ),
      ),
    ),
  },
  'skeleton': {'a card': const ShifaSkeletonCard()},
  'toggles': {
    'switches': const ShifaCard(
      child: Column(
        children: [
          ShifaSwitch(
            label: 'تنبيه «انطلق الآن»',
            value: true,
            onChanged: _flag,
          ),
          ShifaSwitch(label: 'تنبيه الأوراق', value: false, onChanged: _flag),
          ShifaSwitch(
            label: 'اطلب بصمتي',
            description: 'هاتفك بلا قفل',
            value: false,
            onChanged: null,
          ),
        ],
      ),
    ),
    'checkboxes': const ShifaCard(
      child: Column(
        children: [
          ShifaCheckbox(label: 'رقم 14', value: true, onChanged: _flag),
          ShifaCheckbox(label: 'رقم 31', value: false, onChanged: _flag),
          ShifaCheckbox(label: 'رقم 32', value: true, onChanged: null),
        ],
      ),
    ),
  },
  'avatar': {
    'sizes': Wrap(
      spacing: 8,
      children: [
        for (final (i, size) in ShifaAvatarSize.values.indexed)
          ShifaAvatar(name: people[i % people.length].name, size: size),
      ],
    ),
  },
  'glyphs': {
    'new': Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final glyph in newGlyphs) ShifaIconBox(glyph),
        const ShifaIconBox.large(ShifaGlyphs.lock),
      ],
    ),
  },
};

/// The glyphs A-11b-02 adds.
const List<ShifaGlyphData> newGlyphs = [
  ShifaGlyphs.home,
  ShifaGlyphs.search,
  ShifaGlyphs.document,
  ShifaGlyphs.person,
  ShifaGlyphs.people,
  ShifaGlyphs.medicines,
  ShifaGlyphs.clock,
  ShifaGlyphs.info,
  ShifaGlyphs.warning,
  ShifaGlyphs.cancelled,
  ShifaGlyphs.offline,
  ShifaGlyphs.phone,
  ShifaGlyphs.settings,
  ShifaGlyphs.calendarAdd,
  ShifaGlyphs.buildings,
  ShifaGlyphs.share,
  ShifaGlyphs.trash,
  ShifaGlyphs.add,
  ShifaGlyphs.minus,
  ShifaGlyphs.lock,
  ShifaGlyphs.fingerprint,
  ShifaGlyphs.heart,
  ShifaGlyphs.mapPin,
  ShifaGlyphs.qr,
  ShifaGlyphs.scan,
  ShifaGlyphs.device,
  ShifaGlyphs.battery,
  ShifaGlyphs.shield,
  ShifaGlyphs.route,
  ShifaGlyphs.bellRing,
  ShifaGlyphs.hourglass,
  ShifaGlyphs.smile,
  ShifaGlyphs.picture,
  ShifaGlyphs.download,
  ShifaGlyphs.rotate,
  ShifaGlyphs.banknote,
  ShifaGlyphs.tooth,
];
