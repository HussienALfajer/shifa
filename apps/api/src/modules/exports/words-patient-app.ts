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
  'patient_release.subject': 'ما يخصه السطر',
  'patient_release.visit_id': 'الزيارة التي كُتب ملخصها',
  'patient_release.attachment_id': 'المرفق',
  'patient_release.how': HOW_WORDS,
  'patient_release.version': 'رقم النسخة الحالية',
  'patient_release.checked_at': 'وقت مراجعة الطبيب للملخص بعد إضافة على الزيارة، دون تغييره',
  'patient_release_version.release_id': 'ما أُظهر للمريض',
  'patient_release_version.how': HOW_WORDS,
  'patient_release_version.version': 'رقم النسخة',
  'patient_release_version.found': 'ملخص الزيارة: ما وجدناه',
  'patient_release_version.todo': 'ملخص الزيارة: ما عليك فعله',
  'patient_release_version.follow_up': 'ملخص الزيارة: المتابعة',
  'patient_app_setup.prescription': 'تظهر الوصفة للمريض عند إصدارها',
  'patient_app_setup.sick_leave': 'تظهر الإجازة المرضية للمريض عند إصدارها',
  'patient_app_setup.medical_report': 'يظهر التقرير الطبي للمريض عند إصداره',
  'patient_app_setup.referral': 'تظهر الإحالة للمريض عند إصدارها',
  'patient_app_setup.near_default': 'قبل كم دور يُنبَّه المريض إلى اقتراب دوره',
  'patient_app_setup.self_check_in': 'يسجّل المريض وصوله بنفسه',
};

export const APP_CODE_WORDS: Readonly<Record<string, Words>> = {
  'patient_release.subject': {
    document: 'وثيقة صادرة',
    attachment: 'مرفق',
    summary: 'ملخص زيارة',
  },
  'patient_release.state': SEEN,
  'patient_release.how': HOW,
  'patient_release_version.state': SEEN,
  'patient_release_version.how': HOW,
};
