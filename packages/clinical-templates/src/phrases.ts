// The platform's quick-pick phrases for the visit note (spec A-07 criterion 6; CLN-37; slice
// A-07-06), versions in code, oldest first. Shifa's own wording of what every general clinic
// writes often: normal findings, common complaints and general advice; no medicine, dose or
// diagnosis. An `id` is `<linkId>:<slug>` and keeps its meaning over every version, so a doctor's
// hidden phrases stay hidden. A published version is never edited: a change adds one after it.
// Doctors see a version only once the super admin has recorded its clinical review and enabled it.

export interface PhraseItem {
  /** `<linkId>:<slug>`. */
  readonly id: string;
  readonly linkId: string;
  readonly text: string;
}

export interface PhraseVersion {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly items: readonly PhraseItem[];
}

const section = (linkId: string, phrases: Readonly<Record<string, string>>): PhraseItem[] =>
  Object.entries(phrases).map(([slug, text]) => ({ id: `${linkId}:${slug}`, linkId, text }));

export const PHRASES_2026_1: PhraseVersion = {
  version: '2026.1',
  items: [
    ...section('chief_complaint', {
      fever: 'حرارة منذ',
      cough: 'سعال منذ',
      'sore-throat': 'ألم في الحلق منذ',
      headache: 'صداع منذ',
      'abdominal-pain': 'ألم في البطن منذ',
      'back-pain': 'ألم أسفل الظهر منذ',
      dizziness: 'دوخة منذ',
      fatigue: 'تعب عام منذ',
      'follow-up': 'مراجعة لمتابعة الحالة',
      'results-review': 'مراجعة نتائج التحاليل',
      'routine-check': 'فحص دوري دون شكوى',
    }),
    ...section('present_illness', {
      'gradual-onset': 'بدأت الأعراض بشكل تدريجي.',
      'sudden-onset': 'بدأت الأعراض بشكل مفاجئ.',
      worsening: 'الأعراض في ازدياد.',
      improving: 'الأعراض في تحسّن.',
      intermittent: 'الأعراض متقطعة.',
      'no-fever': 'لا يذكر المريض وجود حرارة.',
      'no-chest-pain-dyspnea': 'لا يذكر المريض ألماً صدرياً ولا ضيق تنفس.',
      'no-vomiting-diarrhea': 'لا يذكر المريض إقياء ولا إسهالاً.',
      'no-weight-loss': 'لا يذكر المريض نقصاً في الوزن.',
      'no-similar-before': 'لا سوابق مشابهة بحسب المريض.',
      'similar-before': 'حدثت أعراض مشابهة من قبل.',
      'no-medication-taken': 'لم يأخذ المريض أي دواء قبل المراجعة.',
    }),
    ...section('examination', {
      'general-good': 'الحالة العامة جيدة، المريض واعٍ ومتجاوب.',
      'well-hydrated': 'لا علامات تجفاف.',
      'no-pallor-jaundice': 'لا شحوب ولا يرقان.',
      'throat-normal': 'فحص الحلق طبيعي.',
      'throat-red': 'احمرار في الحلق دون نتحة.',
      'no-lymph-nodes': 'لا ضخامة في العقد اللمفية المجسوسة.',
      'chest-clear': 'أصوات تنفس طبيعية متناظرة، دون أصوات مضافة.',
      'heart-normal': 'أصوات القلب منتظمة، دون نفخات.',
      'abdomen-soft': 'البطن لين، دون إيلام أو دفاع.',
      'no-limb-edema': 'لا وذمات في الطرفين السفليين.',
      'neuro-grossly-normal': 'الفحص العصبي العام طبيعي.',
      'skin-normal': 'لا طفح جلدياً.',
    }),
    ...section('assessment', {
      stable: 'الحالة مستقرة.',
      improved: 'تحسّن مقارنة بالزيارة السابقة.',
      'no-change': 'لا تغيّر مقارنة بالزيارة السابقة.',
      worse: 'تراجع مقارنة بالزيارة السابقة.',
      'no-red-flags': 'لا علامات خطورة عند الفحص اليوم.',
      'results-normal': 'نتائج التحاليل ضمن الحدود الطبيعية.',
      'needs-workup': 'الحالة بحاجة إلى استكمال الدراسة.',
    }),
    ...section('plan', {
      'request-labs': 'طلب تحاليل مخبرية.',
      'request-imaging': 'طلب صورة شعاعية.',
      'request-ultrasound': 'طلب تصوير بالأمواج فوق الصوتية.',
      'continue-treatment': 'الاستمرار على العلاج الحالي دون تغيير.',
      'refer-specialist': 'إحالة إلى طبيب مختص.',
      'refer-hospital': 'إحالة إلى المستشفى.',
      observe: 'مراقبة الحالة دون علاج دوائي حالياً.',
      'explained-plan': 'شُرحت الخطة للمريض وأُجيب عن أسئلته.',
      'review-with-results': 'مراجعة مع نتائج التحاليل.',
    }),
    ...section('follow_up_advice', {
      'rest-fluids': 'الراحة والإكثار من السوائل.',
      'return-if-worse': 'المراجعة فوراً إذا ساءت الأعراض أو ظهرت أعراض جديدة.',
      'complete-treatment': 'الالتزام بالعلاج حتى نهاية المدة المحددة.',
      'no-stop-alone': 'عدم إيقاف الدواء دون استشارة الطبيب.',
      'bring-results': 'إحضار نتائج التحاليل في الزيارة القادمة.',
      'home-readings': 'تسجيل القياسات في المنزل وإحضارها في الزيارة القادمة.',
      'no-smoking': 'الامتناع عن التدخين.',
      'balanced-diet': 'غذاء متوازن ونشاط بدني منتظم بحسب القدرة.',
      'return-on-date': 'المراجعة في الموعد المحدد.',
    }),
  ],
};

/** Every published version, oldest first. */
export const PUBLISHED_PHRASES: readonly PhraseVersion[] = [PHRASES_2026_1];
