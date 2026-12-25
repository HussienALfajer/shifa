// What the archive says of booking online (A-11a-04): the tables, the columns that mean something of their
// own there (words-columns.ts joins them), and the codes (words-codes.ts joins those).
type Words = Readonly<Record<string, string>>;

export const ONLINE_TABLE_WORDS: Words = {
  online_booking: 'الحجوزات عبر الإنترنت: لمن حُجز الموعد، والسعر كما رآه المريض',
  chart_link: 'ربط الملفات بالحجز عبر الإنترنت: الملف الذي يحجز عليه صاحب الهاتف الموثّق',
  online_chart: 'ملفات من الإنترنت: كل ملف أنشأه حجز، والملف الذي يشبهه',
};

export const ONLINE_COLUMN_WORDS: Words = {
  access: 'ما يراه صاحب الهاتف من الملف',
  answer: 'أهو الشخص نفسه؟',
  answered_at: 'وقت الجواب',
  answered_by: 'من أجاب',
  approval: 'يحتاج الحجز إلى موافقة العيادة',
  booker_name: 'اسم من حجز لغيره',
  bring: 'ما يُطلب من المريض إحضاره',
  bring_version: 'عدد مرات تعديل ما يُطلب إحضاره',
  cancelled_by_kind: 'من ألغى: عضو أم المريض أم النظام',
  deadline_hours: 'آخر وقت للتغيير عبر الإنترنت: كم ساعة قبل الموعد',
  decide_by: 'تنتظر العيادة جواب الطلب حتى',
  decline_reason: 'سبب رفض الطلب',
  for_self: 'حجز لنفسه',
  move_of_id: 'الموعد الذي طلب المريض نقله',
  moves: 'كم مرة نقله المريض',
  online_blocked_at: 'مُنع الحجز عبر الإنترنت منذ',
  online_blocked_by: 'من منع الحجز عبر الإنترنت',
  privacy_version: 'نسخة نص الخصوصية التي وافق عليها',
  shown_fee: 'السعر كما رآه المريض عند الحجز (JSON)',
  similar_id: 'الملف الذي يشبهه',
};

/** By `table.column`, where the word elsewhere means something else. */
export const ONLINE_OF_TABLE: Words = {
  'appointment.approval': 'موافقة العيادة على الحجز عبر الإنترنت',
};

const REASONS: Words = {
  doctor_unavailable: 'الطبيب غير متاح في هذا الوقت',
  other_doctor: 'الأنسب طبيب آخر',
  call_us: 'طُلب من المريض أن يتصل',
  day_full: 'اليوم ممتلئ',
};

export const ONLINE_CODE_WORDS: Readonly<Record<string, Words>> = {
  'appointment.approval': { waiting: 'لم توافق العيادة', accepted: 'وافقت العيادة' },
  'appointment.cancelled_by_kind': { member: 'عضو', patient: 'المريض', system: 'النظام' },
  'appointment.decline_reason': REASONS,
  'appointment.source': {
    phone: 'هاتف',
    in_person: 'حضورياً',
    walk_in: 'بلا موعد',
    web: 'المريض من الموقع',
    app: 'المريض من التطبيق',
  },
  'chart_link.access': { appointments: 'المواعيد وحدها', file: 'المواعيد والملف' },
  'online_chart.answer': { joined: 'الشخص نفسه', kept: 'شخصان مختلفان' },
};
