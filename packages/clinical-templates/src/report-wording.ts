// Shifa's suggested wording for reports (spec A-08 criterion 2; CLN-37; slice A-08-02), versions in
// code, oldest first: neutral sentences a doctor inserts and completes; «…» marks what they fill.
// None states a diagnosis, a dose or a date by itself. An `id` is `<kind>:<field>:<slug>` and keeps
// its meaning. A published version is never edited: a change adds one after it. Doctors see a
// version only once its review is recorded and it is enabled.

export type ReportKind = 'sick_leave' | 'medical_report' | 'referral';

export interface ReportWordingItem {
  /** `<kind>:<field>:<slug>`. */
  readonly id: string;
  readonly kind: ReportKind;
  /** The part of the report it is for. */
  readonly field: string;
  readonly text: string;
}

export interface ReportWordingList {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly items: readonly ReportWordingItem[];
}

const wording = (
  kind: ReportKind,
  field: string,
  texts: Readonly<Record<string, string>>,
): ReportWordingItem[] =>
  Object.entries(texts).map(([slug, text]) => ({
    id: `${kind}:${field}:${slug}`,
    kind,
    field,
    text,
  }));

export const REPORT_WORDING_2026_1: ReportWordingList = {
  version: '2026.1',
  items: [
    ...wording('sick_leave', 'reason', {
      'medical-condition': 'لحالة صحية تستدعي الراحة.',
      'after-procedure': 'للراحة بعد إجراء طبي.',
      'home-rest': 'يحتاج إلى راحة في المنزل خلال المدة المذكورة.',
      'under-treatment': 'لمتابعة العلاج خلال المدة المذكورة.',
      'accompanying-child': 'لمرافقة طفله المريض.',
      investigations: 'لإجراء فحوص طبية.',
    }),
    ...wording('sick_leave', 'closing', {
      'on-request': 'أُعطي هذا التقرير بناء على طلب صاحب العلاقة.',
      'review-at-end': 'يُعاد تقييم الحالة عند انتهاء المدة.',
      'back-to-work': 'يستطيع العودة إلى عمله بعد انتهاء المدة.',
    }),
    ...wording('medical_report', 'addressee', {
      'whom-it-may-concern': 'إلى من يهمه الأمر',
      employer: 'إلى إدارة …',
      school: 'إلى إدارة مدرسة …',
      insurer: 'إلى شركة التأمين …',
    }),
    ...wording('medical_report', 'history', {
      'presented-on': 'راجع العيادة بتاريخ … بشكوى …',
      'followed-since': 'يُتابع في العيادة منذ … بسبب …',
      'no-relevant-history': 'لا سوابق مرضية مهمة بحسب ما ذكره.',
    }),
    ...wording('medical_report', 'findings', {
      'examined-on': 'فُحص بتاريخ … وتبيّن …',
      'normal-examination': 'الفحص السريري ضمن الحدود الطبيعية.',
      'results-attached': 'نتائج الفحوص مرفقة.',
    }),
    ...wording('medical_report', 'recommendation', {
      'continue-follow-up': 'يُنصح بمتابعة العلاج والمراجعة الدورية.',
      'avoid-effort': 'يُنصح بتجنب المجهود البدني لمدة …',
      'light-duty': 'يُنصح بعمل خفيف لمدة …',
      'no-restriction': 'لا مانع صحيًا من ممارسة نشاطه المعتاد وفق فحص اليوم.',
      'needs-specialist': 'يحتاج إلى تقييم من اختصاصي …',
    }),
    ...wording('medical_report', 'closing', {
      'on-request': 'أُعطي هذا التقرير بناء على طلب صاحب العلاقة.',
      'state-on-date': 'يصف هذا التقرير الحالة بتاريخ إصداره.',
    }),
    ...wording('referral', 'reason', {
      'opinion-and-management': 'لإبداء الرأي ووضع خطة العلاج.',
      'further-investigation': 'لاستكمال الدراسة.',
      procedure: 'للنظر في إجراء …',
      emergency: 'لتقييم عاجل اليوم.',
    }),
    ...wording('referral', 'summary', {
      'brief-history': 'بدأت الشكوى منذ … وتتمثل في …',
      'treatment-so-far': 'العلاج حتى الآن: …',
      'results-so-far': 'أهم النتائج: …',
    }),
    ...wording('referral', 'closing', {
      thanks: 'شاكرين تعاونكم، ونرجو إفادتنا برأيكم.',
      'send-back': 'نرجو إعادته إلينا للمتابعة بعد تقييمكم.',
      'call-us': 'نحن جاهزون لأي استفسار على هاتف العيادة.',
    }),
  ],
};

/** Every published version, oldest first. */
export const PUBLISHED_REPORT_WORDING: readonly ReportWordingList[] = [REPORT_WORDING_2026_1];
