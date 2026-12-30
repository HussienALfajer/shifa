// The words of dental plans in the archive (spec A-12 criterion 36; slice B-02-02): their columns and
// their codes.
import { minor } from './words-columns-late.ts';
import { CURRENCY, DISCOUNT, DISCOUNT_REASON } from './words-money.ts';
import { TEETH_CODE_WORDS } from './words-teeth.ts';

type Words = Readonly<Record<string, string>>;

/** The papers of the teeth among the kinds of a document. */
export const DENTAL_PAPERS: Words = {
  dental_chart: 'مخطط الأسنان',
  dental_offer: 'عرض خطة علاج',
  dental_consent: 'موافقة على علاج',
};

/** Columns whose names no other table has. */
export const PLAN_COLUMN_WORDS: Words = {
  answer_id: 'جواب المريض الذي هو منه',
  answers_version: 'ترتيب آخر جواب أو إيقاف في الخطة',
  choice_id: 'الخيارات التي هو واحد منها لمكان واحد (فارغ: لا بديل له)',
  consent_kind: 'نوع الموافقة التي يحتاجها',
  booked_at: 'وقت الحجز',
  booked_by: 'من حجز',
  count: 'العدد',
  dental: 'ما يخص علاج الأسنان: كلامه للمريض ومدته وعلى أي سن يُكتب',
  dentist_member_id: 'طبيب الأسنان المسؤول عنها',
  discounts: 'الحسوم على مجموع العرض',
  draft: 'ما لم يُعرض بعد من تعديلات الخطة',
  dropped_at: 'وقت خروجه من الخطة في عرض لاحق',
  guardian_name: 'اسم ولي الأمر الذي أجاب',
  guardian_relation: 'صلته بالمريض',
  handled_at: 'وقت متابعة العيادة له',
  handled_by: 'من تابعه من العيادة',
  lab: 'يحتاج إلى مخبر',
  lock: 'قفل الملف الطبي على الهاتف حين أجاب',
  net_minor: minor('المبلغ بعد الحسم'),
  offer_id: 'العرض',
  offer_item_id: 'العلاج كما عُرض: اسمه وسعره',
  offered: 'عدد مرات عرضها',
  offered_at: 'وقت العرض',
  offered_by: 'من عرضها',
  part_minor: minor('نصيبه من الحسم على المجموع'),
  per: 'على ماذا يُحسب سعره',
  phase: 'المرحلة، والأولى 0',
  phases: 'أسماء المراحل، بالترتيب',
  plain: 'اسمه بكلام يفهمه المريض',
  recommended: 'الخيار الذي اقترحه الطبيب',
  record_ids: 'السجلات المخطط لها في مخطط الأسنان التي ينفذها',
  stop_reason: 'سبب إيقاف الخطة',
  stopped_at: 'وقت إيقاف الخطة',
  stopped_by: 'من أوقفها',
  valid_until: 'آخر يوم يصلح فيه العرض',
};
const PLAN = 'خطة علاج الأسنان';
const OF_PLAN = 'العلاج في الخطة: الرقم نفسه في كل عروضها';
/** Columns another table means something else by. */
export const PLANS_OF_TABLE: Words = {
  'dental_answer.how': 'كيف أجاب المريض',
  'dental_answer.plan_id': PLAN,
  'dental_answer_item.answer': 'جواب المريض',
  'dental_answer_item.item_id': OF_PLAN,
  'dental_answer_item.plan_id': PLAN,
  'dental_app_answer.plan_id': PLAN,
  'dental_item_booking.appointment_id': 'الموعد',
  'dental_item_booking.item_id': OF_PLAN,
  'dental_item_booking.plan_id': PLAN,
  'dental_offer.plan_id': PLAN,
  'dental_offer.version': 'أي عرض هو من عروض الخطة',
  'dental_offer_item.item_id': OF_PLAN,
  'dental_offer_item.plan_id': PLAN,
  'dental_offer_item.teeth': 'أرقام الأسنان (FDI)',
  'dental_plan_item.answer': 'جواب المريض',
  'dental_plan_item.plan_id': PLAN,
};

const ANSWER: Words = { open: 'لم يقرر بعد', yes: 'قبله', no: 'رفضه' };
export const PLAN_CODE_WORDS: Readonly<Record<string, Words>> = {
  'dental_answer.guardian_relation': { father: 'الأب', mother: 'الأم', guardian: 'الوصي' },
  'dental_answer.how': {
    spoken: 'قاله في العيادة',
    signed: 'وقّع عليه في العيادة',
    app: 'من التطبيق',
  },
  'dental_answer_item.answer': ANSWER,
  'dental_app_answer.lock': { off: 'غير مفعّل', proven: 'فُتح قبل هذا الجواب' },
  'dental_offer.discount_reason_code': DISCOUNT_REASON,
  'dental_offer_item.area': TEETH_CODE_WORDS['tooth_event.area'] ?? {},
  'dental_offer_item.currency': CURRENCY,
  'dental_offer_item.discount_kind': DISCOUNT,
  'dental_offer_item.per': {
    tooth: 'كل سن',
    unit: 'كل وحدة',
    arch: 'كل فك',
    quadrant: 'كل ربع',
    visit: 'كل زيارة',
    mouth: 'الفم كله',
  },
  'dental_offer_item.price_source': { branch: 'سعر الفرع', clinic: 'سعر العيادة' },
  'dental_plan_item.answer': ANSWER,
};
