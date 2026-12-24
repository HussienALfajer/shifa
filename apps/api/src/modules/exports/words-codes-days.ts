// What the codes of the day's queues and of the public page mean (words-codes.ts, which joins them).
type Words = Readonly<Record<string, string>>;

const WALK_IN: Words = {
  every_n: 'واحد بلا موعد بعد كل عدد من المواعيد',
  arrival: 'بحسب الوصول',
};

export const DAY_CODE_WORDS: Readonly<Record<string, Words>> = {
  'queue_call.kind': { call: 'نداء', recall: 'نداء ثانٍ' },
  'queue_call.voice': { due: 'يُنطق', none: 'بلا صوت', late: 'فات وقته' },
  'queue_delay.kind': { minutes: 'تأخير بالدقائق', started: 'بدأ الدور', cleared: 'انتهى التأخير' },
  'queue_delay.reason': {
    late_start: 'بداية متأخرة',
    emergency_case: 'حالة إسعافية',
    long_procedure: 'إجراء طويل',
    other: 'غير ذلك',
  },
  'queue_entry.no_show_by': { manual: 'موظف', system: 'النظام في آخر اليوم' },
  'queue_entry.emergency_reason': {
    pain: 'ألم شديد',
    trauma: 'إصابة',
    bleeding: 'نزف',
    other: 'غير ذلك',
  },
  'queue_occurrence.walk_in_rule': WALK_IN,
  'queue_setting.walk_in_rule': WALK_IN,
  'branch_place_check.state': {
    waiting: 'ينتظر التحقق',
    checked: 'تحققت منه المنصة',
    returned: 'أعادته المنصة للتصحيح',
  },
  'public_page.state': { never: 'لم تُنشر بعد', published: 'منشورة', stopped: 'موقوفة' },
};
