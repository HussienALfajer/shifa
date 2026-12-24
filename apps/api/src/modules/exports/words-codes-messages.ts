// What the codes of the patients' messages mean (words-codes.ts, which joins them).
type Words = Readonly<Record<string, string>>;

const EVENT: Words = {
  booked: 'حُجز موعد',
  moved: 'نُقل الموعد',
  cancelled: 'أُلغي الموعد',
  reminder: 'تذكير بالموعد',
  reminder_soon: 'تذكير قريب من الموعد',
  delay: 'تأخير الطبيب',
  delay_cleared: 'انتهاء التأخير',
  follow_up: 'تذكير بالمراجعة',
  installment: 'تذكير بقسط',
};
const CHANNEL: Words = {
  inbox: 'صندوق رسائل التطبيق',
  push: 'إشعار التطبيق',
  whatsapp: 'واتساب',
  manual: 'أرسلها عضو بيده',
  call: 'اتصال هاتفي',
};
const TASK: Words = {
  no_opt_in: 'لم يوافق المريض على رسائل واتساب',
  opted_out: 'أوقف المريض رسائل واتساب',
  failed: 'فشل الإرسال',
  maybe_sent: 'ربما أُرسلت ولم يتأكد ذلك',
  whatsapp_stopped: 'واتساب العيادة متوقف',
  too_late: 'فات وقت إرسالها تلقائياً',
  no_reply: 'لم يرد المريض',
};

export const MESSAGE_CODE_WORDS: Readonly<Record<string, Words>> = {
  'message_event.event': EVENT,
  'message_wording_set.event': EVENT,
  'message.event': EVENT,
  'message.state': {
    waiting: 'تنتظر وقتها',
    sending: 'قيد الإرسال',
    sent: 'أُرسلت',
    delivered: 'وصلت',
    read: 'قُرئت',
    failed: 'فشلت',
    maybe: 'ربما أُرسلت',
    dropped: 'لم تعد لازمة فلم تُرسل',
    manual: 'أرسلها عضو بيده',
    called: 'اتُّصل بالمريض بدلاً منها',
  },
  'message.channel': CHANNEL,
  'message.reason': {
    ...TASK,
    changed: 'تغيّر ما تتحدث عنه',
    expired: 'انتهى وقتها',
    event_off: 'هذا النوع من الرسائل متوقف',
    dismissed: 'قرّر عضو ألا تُرسل',
    replaced: 'حلّت مكانها رسالة أحدث',
    settled: 'سُدّد القسط',
    clinic_suspended: 'العيادة موقوفة',
    told_at_booking: 'عرف المريض ذلك عند الحجز',
  },
  'message_attempt.reason': TASK,
  'message_attempt.channel': CHANNEL,
  'message_attempt.state': {
    waiting: 'تنتظر',
    sent: 'أُرسلت',
    delivered: 'وصلت',
    read: 'قُرئت',
    failed: 'فشلت',
    maybe: 'ربما أُرسلت',
    dropped: 'لم تُرسل',
  },
  'message_task.reason': TASK,
  'message_task.state': {
    open: 'تنتظر من ينجزها',
    done: 'أُنجزت',
    dismissed: 'صُرف النظر عنها',
    closed: 'أُغلقت لأن وقتها فات',
  },
  'message_task.way': { whatsapp: 'أُرسلت بواتساب', call: 'اتصال هاتفي' },
  'message_reply.kind': {
    cancel_request: 'يطلب إلغاء الموعد',
    unclear: 'رد غير واضح',
    late: 'رد متأخر',
  },
  'message_reply.outcome': {
    cancelled: 'أُلغي الموعد',
    confirmed: 'ثُبّت الموعد',
    kept: 'أُبقي الموعد',
    seen: 'اطّلع عليه عضو',
    moved: 'نُقل الموعد',
    arrived: 'حضر المريض',
    ended: 'لم يعد يحتاج إلى قرار',
  },
};
