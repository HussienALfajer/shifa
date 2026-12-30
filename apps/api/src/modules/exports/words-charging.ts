// The words of what was done and charged of dental plans in the archive (spec A-12 criterion 36; slice
// B-02-07): their columns and their codes.
import { minor } from './words-columns-late.ts';

type Words = Readonly<Record<string, string>>;

/** Columns whose names no other table has. */
export const CHARGING_COLUMN_WORDS: Words = {
  base_minor: minor('المبلغ بالعملة الأساسية'),
  charge_id: 'التحصيل الذي لم يعد يوافق ما أُنجز',
  done_id: 'العلاج المنجز',
  excess_as: 'أين ذهب ما دُفع زيادةً بعد التخفيض',
  excess_minor: minor('ما دُفع زيادةً بعد التخفيض'),
  held: 'محسوب في هذا العلاج فلا يُحصّل مرة ثانية',
  line_id: 'بند الفاتورة (فارغ: أُزيل مع التراجع عن العلاج)',
  part: 'ترتيبه بين علاجات الحفظ الواحد، والأول 0',
  plan_item_id: 'العلاج في الخطة (فارغ: من خارج الخطط)',
  planned: 'كان مخططاً له قبل إنجازه',
  reduced_minor: minor('مجموع ما خُفّض منها بعد إصدارها'),
  reduction_id: 'التخفيض',
  treatment: 'من أين جاء علاج الأسنان في هذا البند (فارغ: خدمة أخرى)',
  units: 'العدد',
};
/** Columns another table means something else by. */
export const CHARGING_OF_TABLE: Words = {
  'dental_charge.by': 'متى حُصّل',
  'dental_charge.ended_how': 'كيف انتهى تحصيله',
  'dental_done.how': 'كيف حُسب',
  'dental_done.teeth': 'أرقام الأسنان (FDI)',
  'dental_done.typed_service_id': 'خدمة كانت في الفاتورة وحلّ هذا العلاج محلها (فارغ: لا شيء)',
  'dental_done.typed_by_member_id': 'الطبيب الذي أضاف تلك الخدمة في الزيارة (فارغ: من الاستقبال)',
  'dental_done.typed_units': 'العدد الذي حلّ محله منها',
  'dental_done_record.done': 'ما زال منجزاً',
  'dental_review.cause': 'سبب المراجعة',
  'dental_review.day': 'يوم الإنجاز',
  'dental_review.ended_how': 'كيف انتهت المراجعة',
  'invoice_reduction.number': 'رقم التخفيض في فاتورته',
  'payment_allocation.reduction_id': 'التخفيض الذي نقل هذا المبلغ من بند إلى بند (فارغ: قبض أو ردّ)',
};
export const CHARGING_CODE_WORDS: Readonly<Record<string, Words>> = {
  'dental_charge.by': {
    visit: 'يوم إنجازه',
    agreement: 'باتفاق تقسيط قبل إنجازه',
    extra: 'عدد زاد على المتفق عليه',
  },
  'dental_charge.ended_how': {
    undone: 'تراجع الطبيب عنه قبل إصدار الفاتورة',
    voided: 'أُلغيت الفاتورة',
    reduced: 'خُفّضت الفاتورة',
  },
  'dental_done.how': {
    added: 'أُضيف إلى الفاتورة',
    in_agreement: 'ضمن اتفاق تقسيط',
    free: 'دون حساب',
    waits_for_price: 'ينتظر سعراً',
    waits_for_review: 'ينتظر المراجعة',
  },
  'dental_review.cause': {
    not_charged: 'أُنجز ولم يُحاسب عليه',
    not_done: 'في فاتورة صادرة ولم يعد منجزاً',
    impossible: 'في فاتورة صادرة ولم يعد ممكناً',
    no_price: 'أُنجز ولا سعر له',
  },
  'dental_review.ended_how': {
    charge: 'أُضيف إلى فاتورة',
    reduce: 'خُفّضت الفاتورة',
    leave: 'تُرك كما هو مع السبب',
    gone: 'زال سببها',
  },
  'invoice_line.treatment': { plan: 'من خطة علاج', chair: 'عُمل في الزيارة من خارج الخطط' },
  'invoice_reduction.excess_as': { refund: 'رُدّ إلى المريض', credit: 'صار رصيداً له' },
};
