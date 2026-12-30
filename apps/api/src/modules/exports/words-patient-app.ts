// What the archive says of the patient app's tables (A-11b-03): the columns that mean something of
// their own there (words-columns.ts joins them), and the codes (words-codes.ts joins those).
type Words = Readonly<Record<string, string>>;

const SEEN: Words = {
  hidden: 'لا يراه المريض',
  shown: 'يراه المريض في التطبيق',
  withdrawn: 'سُحب بعد أن كان ظاهراً',
};
const HOW: Words = { by_itself: 'تلقائياً، بحسب إعداد العيادة', by_doctor: 'بقرار الطبيب' };
const HOW_WORDS = 'ظهر تلقائياً أم بقرار الطبيب';

export const APP_COLUMN_WORDS: Words = {
  'chart_link.why': 'لماذا يُفتح الملف لصاحب الهاتف',
  'chart_link.linked_by': 'من ربط الملف: المريض أم الاستقبال',
  'chart_link.linked_by_user': 'الموظف الذي ربط الملف',
  'chart_link.consent_at': 'وقت موافقة صاحب الملف',
  'chart_link.consent_way': 'كيف وافق صاحب الملف',
  'chart_link.consent_by': 'الموظف الذي سجّل الموافقة',
  'chart_link.file_closed_at': 'وقت إيقاف عرض الملف',
  'chart_link.phone_changed_at': 'وقت تغيير هاتف الملف في العيادة بعد الربط',
  'chart_link.merged_from': 'الملف الذي كان الربط عليه قبل الدمج',
  'health_sharing.shared': 'يشارك المريض العيادة ما يقوله',
  'health_sharing.said': 'ما أجاب عنه المريض: «لا يوجد» أو «لا أعرف» أو قائمة، لكل سؤال (JSON)',
  'health_sharing.sent_version': 'نسخة الأجوبة التي وصلت إلى العيادة',
  'queue_entry.arrived_by': 'من سجّل الوصول: الاستقبال أم المريض',
  'queue_entry.arrival_undone_at': 'وقت إلغاء الاستقبال وصولاً سجّله المريض',
  'release_opening.release_id': 'ما أُظهر للمريض',
  'release_opening.version': 'رقم النسخة التي فُتحت',
  'release_opening.opened_at': 'أول مرة فُتحت فيها',
  'patient_release.subject': 'ما يخصه السطر',
  'patient_release.visit_id': 'الزيارة التي كُتب ملخصها',
  'patient_release.attachment_id': 'المرفق',
  'patient_release.plan_id': 'خطة علاج الأسنان',
  'patient_release.how': HOW_WORDS,
  'patient_release.version': 'رقم النسخة الحالية',
  'patient_release.checked_at': 'وقت مراجعة الطبيب للملخص بعد إضافة على الزيارة، دون تغييره',
  'patient_release_version.release_id': 'ما أُظهر للمريض',
  'patient_release_version.offer_id': 'العرض الذي أُرسل من الخطة',
  'patient_release_version.how': HOW_WORDS,
  'patient_release_version.version': 'رقم النسخة',
  'patient_release_version.found': 'ملخص الزيارة: ما وجدناه',
  'patient_release_version.todo': 'ملخص الزيارة: ما عليك فعله',
  'patient_release_version.follow_up': 'ملخص الزيارة: المتابعة',
  'patient_release_version.visit_id': 'الزيارة التي أُرسل منها مخطط الأسنان',
  'patient_release_version.mouth': 'مخطط الأسنان كما أُرسل إلى المريض',
  'patient_release_version.sent': 'سجلات الأسنان التي كُتب منها المخطط المرسل',
  'patient_release.patient_id': 'ملف المريض الذي أُرسل مخطط أسنانه',
  'attachment.teeth': 'أرقام الأسنان الظاهرة في الصورة',
  'visit_section.dental_records': 'سجلات الأسنان المذكورة في هذا القسم',
  'patient_app_setup.prescription': 'تظهر الوصفة للمريض عند إصدارها',
  'patient_app_setup.sick_leave': 'تظهر الإجازة المرضية للمريض عند إصدارها',
  'patient_app_setup.medical_report': 'يظهر التقرير الطبي للمريض عند إصداره',
  'patient_app_setup.referral': 'تظهر الإحالة للمريض عند إصدارها',
  'patient_app_setup.near_default': 'قبل كم دور يُنبَّه المريض إلى اقتراب دوره',
  'patient_app_setup.self_check_in': 'يسجّل المريض وصوله بنفسه',
};

export const APP_TABLE_WORDS: Words = {
  health_sharing: 'ما قاله المرضى عن صحتهم في التطبيق وشاركوه مع العيادة',
  release_opening: 'متى فُتح كل ما أُظهر للمرضى في التطبيق',
};

export const APP_CODE_WORDS: Readonly<Record<string, Words>> = {
  'chart_link.why': {
    holder: 'ملف صاحب الحساب نفسه',
    child: 'ملف ولد له دون 18 عاماً',
    consent: 'وافق صاحب الملف',
  },
  'chart_link.relation': {
    self: 'صاحب الحساب نفسه',
    child: 'ولد',
    parent: 'أب أو أم',
    spouse: 'زوج أو زوجة',
    sibling: 'أخ أو أخت',
    other: 'غير ذلك',
  },
  'chart_link.linked_by': { self: 'المريض من هاتفه', staff: 'الاستقبال' },
  'chart_link.consent_way': { in_person: 'حضورياً في العيادة', own_phone: 'من هاتفه' },
  'chart_link.end_reason': {
    by_mistake: 'رُبط خطأ',
    phone_not_theirs: 'الهاتف ليس له',
    patient_asked: 'طلب المريض',
  },
  'queue_entry.arrived_by': { staff: 'الاستقبال', patient: 'المريض من التطبيق' },
  'patient_release.subject': {
    document: 'وثيقة صادرة',
    attachment: 'مرفق',
    summary: 'ملخص زيارة',
    teeth: 'مخطط الأسنان',
    plan: 'خطة علاج الأسنان',
  },
  'patient_release.state': SEEN,
  'patient_release.how': HOW,
  'patient_release_version.state': SEEN,
  'patient_release_version.how': HOW,
};
