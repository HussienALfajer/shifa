// The words of consents to treatment in the archive (spec A-12 criterion 36; slice B-02-09): their
// tables, their columns and their codes.
import { TEETH_CODE_WORDS } from './words-teeth.ts';

type Words = Readonly<Record<string, string>>;

export const CONSENT_TABLE_WORDS: Words = {
  consent_text: 'نصوص الموافقات: ما كتبته العيادة من نصوص، وكل نسخة منها',
  dental_consent: 'الموافقات على العلاج: نص كل موافقة ومن وقّعها ومتى، وما رُفض منها أو سُحب',
  dental_consent_item: 'علاجات الموافقات: كل علاج وأسنان سمّتها الموافقة',
  dental_done_consent: 'علاجات أُنجزت دون موافقة صالحة: ما كان ينقصها، وهل نُبّه الطبيب',
};

/** Columns whose names no other table has. */
export const CONSENT_COLUMN_WORDS: Words = {
  consent_id: 'الموافقة',
  consent_on: 'يوم الموافقة أو رفضها أو سحبها',
  left_at: 'وقت اختياره ألا يوقّع الآن',
  line: 'كلمة الطبيب لهذا المريض',
  parts: 'فقرات النص',
  photo_id: 'صورة الورقة الموقّعة',
  present_member_id: 'من كان مع المريض',
  said_at: 'وقت تسجيل الرفض أو السحب',
  said_by: 'من سجّل الرفض أو السحب',
  cancelled_on: 'يوم الإلغاء',
  said_on: 'يوم الرفض أو السحب',
  said_reason: 'ما قاله المريض عن الرفض أو السحب',
  signed_on: 'يوم التوقيع',
  signer_name: 'اسم من وقّع',
  signer_reason: 'لماذا لم يوقّع المريض بنفسه',
  signer_relation: 'صلته بالمريض (فارغ: المريض نفسه)',
  statement: 'الجملة التي يوقّع عليها المريض',
  text_id: 'نص العيادة الذي أُخذت منه (فارغ: من نصوص شفا، أو على ورقة للعيادة)',
  went_on: 'نُبّه الطبيب واختار المتابعة',
  word: 'ما كان ينقصها',
  words: 'النص كما رآه المريض',
};
/** Columns another table means something else by. */
export const CONSENTS_OF_TABLE: Words = {
  'consent_text.kind': 'نوع الموافقة',
  'consent_text.seq': 'ترتيب الحفظ أو الأرشفة في نوعها',
  'consent_text.version': 'رقم النسخة (فارغ: أُرشفت التي قبلها)',
  'dental_consent.dentist_member_id': 'الطبيب الذي بدأها',
  'dental_consent.kind': 'نوع الموافقة',
  'dental_consent.signed_at': 'وقت التوقيع على الشاشة، أو تسجيل الورقة',
  'dental_consent_item.kind': 'نوع الموافقة التي كان يحتاجها',
  'dental_consent_item.name': 'اسم العلاج',
  'dental_consent_item.plan_item_id': 'العلاج في الخطة',
  'dental_consent_item.record_ids': 'سجلات العلاج في مخطط الأسنان',
  'dental_consent_item.teeth': 'أرقام الأسنان (FDI)',
  'dental_done_consent.kind': 'نوع الموافقة التي كان يحتاجها',
};

const KINDS: Words = {
  general: 'موافقة عامة',
  extraction: 'القلع',
  root_canal: 'سحب العصب',
  implant: 'زرع الأسنان',
  orthodontics: 'التقويم',
  whitening: 'التبييض',
};
export const CONSENT_CODE_WORDS: Readonly<Record<string, Words>> = {
  'consent_text.kind': KINDS,
  'dental_consent.kind': KINDS,
  'dental_consent.signer_reason': {
    cannot_write: 'لا يستطيع الكتابة',
    cannot_see: 'لا يرى',
    too_ill: 'حالته لا تسمح',
    cannot_decide: 'لا يستطيع أن يقرر بنفسه',
  },
  'dental_consent.signer_relation': {
    father: 'الأب',
    mother: 'الأم',
    guardian: 'الوصي',
    spouse: 'الزوج أو الزوجة',
    child: 'الابن أو الابنة',
    sibling: 'الأخ أو الأخت',
    relative: 'قريب آخر',
  },
  'dental_consent.state': {
    draft: 'بانتظار التوقيع',
    with_patient: 'الجهاز مع المريض',
    signed: 'موقّعة على الشاشة',
    on_paper: 'موقّعة على الورق',
    refused: 'رفضها المريض',
    withdrawn: 'سحبها المريض',
    cancelled: 'ملغاة',
  },
  'dental_consent_item.area': TEETH_CODE_WORDS['tooth_event.area'] ?? {},
  'dental_consent_item.kind': KINDS,
  'dental_done_consent.kind': KINDS,
  'dental_done_consent.word': {
    none: 'لا موافقة',
    refused: 'رفضها المريض',
    withdrawn: 'سحبها المريض',
    old: 'انتهت مدتها',
    signed: 'موقّعة عند إعادة العلاج',
  },
};
