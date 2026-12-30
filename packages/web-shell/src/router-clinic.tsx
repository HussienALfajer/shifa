// Clinic web's own pages (moved out of `router.tsx`, slice A-04-08 part 0): My account, the
// clinic's settings, branches, the patient screens and the scheduling settings, each behind the
// signed-in guard; routes whose page an app does not pass are not added.
import type { ReactNode } from 'react';

type ComponentType = () => ReactNode;

/** The clinic pages of `ShellPages` (all optional: admin web passes none of them). */
export interface ClinicPages {
  account?: ComponentType;
  settings?: ComponentType;
  branches?: ComponentType;
  patients?: ComponentType;
  patient?: ComponentType;
  patientMerge?: ComponentType;
  patientReads?: ComponentType;
  patientFields?: ComponentType;
  /** «إعدادات المواعيد» (A-04-08): working hours and the exceptions of the active branch. */
  schedulingHours?: ComponentType;
  schedulingExceptions?: ComponentType;
  /** «أنواع المواعيد» and «الغرف والكراسي» (A-04-08 part 2, `scheduling.setup.manage`). */
  schedulingTypes?: ComponentType;
  schedulingRooms?: ComponentType;
  /** A doctor's own «أوقات عملي» and «إجازاتي» (`schedules.manage_own` only). */
  myHours?: ComponentType;
  myLeave?: ComponentType;
  /** «المواعيد» and «مواعيد تحتاج نقلاً» (A-04-07). */
  appointments?: ComponentType;
  needsMoving?: ComponentType;
  /** «الدور اليوم» (A-05-11, `queue.view`). */
  queueBoard?: ComponentType;
  /** «دوري» (A-05-15, a doctor with `queue.call`). */
  myQueue?: ComponentType;
  /** «إعدادات الدور» and «الشاشات» (A-05-15, `queue.setup.manage`); the add page from a TV's QR. */
  queueSettings?: ComponentType;
  queueScreens?: ComponentType;
  queueScreenAdd?: ComponentType;
  /** «الصوت» (A-10-05, `queue.setup.manage`) and «سجل النداءات» (`queue.view`). */
  voiceSettings?: ComponentType;
  callLog?: ComponentType;
  /** «العمل دون اتصال»: what works offline, the pending changes, the storage (A-05-13). */
  queueOffline?: ComponentType;
  /** «الحسابات» and «أسعار الصرف» (A-06-10, `billing.view`; the rates for their key). */
  billingHome?: ComponentType;
  billingRates?: ComponentType;
  /** «إعدادات الفوترة» and «الأسعار والخدمات» (A-06-10, `billing.setup.manage`). */
  billingSettings?: ComponentType;
  billingServices?: ComponentType;
  /** «عمولة الأطباء» (A-06-10, `billing.setup.manage`). */
  billingCommission?: ComponentType;
  /** «صندوقي» (A-06-12, `billing.cash.session`) and «الصناديق» (A-06-12, `billing.cash.approve`). */
  billingDrawer?: ComponentType;
  billingSessions?: ComponentType;
  /** «حسابات تحتاج مراجعة» (B-02-08, `billing.charge`). */
  billingReviews?: ComponentType;
  /** «الزيارة» (A-07-11, `clinical.notes.view`) and a doctor's own «عباراتي». */
  visit?: ComponentType;
  /** «الوصفة» (A-08-06): a prescription of a visit, written before it is issued. */
  prescription?: ComponentType;
  /** «تقرير جديد» and a report's draft (A-08-07), of a patient, from a visit or from the chart. */
  reportNew?: ComponentType;
  report?: ComponentType;
  phrases?: ComponentType;
  /** «بانتظار التوقيع» (A-07-12): a doctor's own drafts; the owner's counts by doctor. */
  unsigned?: ComponentType;
  /** «الإعدادات السريرية» (A-07-15, `clinical.setup.manage`). */
  clinicalSetup?: ComponentType;
  /** «قوالبي وباقاتي» (A-08-07) of a doctor, and «أدوية العيادة» from the account and the settings. */
  templates?: ComponentType;
  myClinicDrugs?: ComponentType;
  clinicDrugs?: ComponentType;
  /** «تطبيق المريض» (A-11b-06, `clinic.settings.manage`). */
  patientAppSettings?: ComponentType;
  /** «هوية العيادة والطباعة» (A-08-08, `clinic.settings.manage`) and a doctor's own «طباعتي». */
  branding?: ComponentType;
  consentTexts?: ComponentType;
  myPrint?: ComponentType;
  /** «أوراق اليوم» (A-08-08, `clinical.documents.print`). */
  papers?: ComponentType;
  /** «الصفحة العامة», «الملصق», «الحجز عبر الإنترنت» and what patients see of a branch (A-11a-03). */
  publicPage?: ComponentType;
  poster?: ComponentType;
  onlineBooking?: ComponentType;
  branchPlace?: ComponentType;
  /** A doctor's «توثيق حسابي» and «ظهوري للمرضى» (A-11a-03). */
  verification?: ComponentType;
  myPublicProfile?: ComponentType;
  /** «التقارير», one report, and «ملفاتي» (A-12-05; any report's key, `reports.export`). */
  reportsHome?: ComponentType;
  reportFiles?: ComponentType;
  reportsOne?: ComponentType;
  /** «كشوف الأطباء» (A-12-06, `commissions.view`) and a doctor's own «كشفي» (`commissions.own`). */
  statements?: ComponentType;
  statement?: ComponentType;
  myStatements?: ComponentType;
  myStatement?: ComponentType;
  /** «تصدير بيانات العيادة» (A-12-06): its route stands apart, open to a suspended clinic's owner. */
  clinicExport?: ComponentType;
  /** «واتساب العيادة» (A-09-05, the owner), «الرسائل والتذكيرات» (`messages.setup.manage`) and
   * «الملصق والبطاقة» (the owner or `messages.view`). */
  whatsapp?: ComponentType;
  messagingEvents?: ComponentType;
  messagingPoster?: ComponentType;
  /** «رسائل بانتظار الإرسال» and «متابعات لم تُحجز» (A-09-06, `messages.send`), and «توثيق رقم
   * المريض» (`patients.phone.verify`). */
  messagingTasks?: ComponentType;
  messagingFollowUps?: ComponentType;
  /** «طلبات الحجز» (A-11a-05, `booking.requests.decide`). */
  onlineRequests?: ComponentType;
  /** «ردود جديدة من التطبيق» (B-02-05, `dental.plans.accept`), opened from the home page. */
  planAnswers?: ComponentType;
  verifyPhone?: ComponentType;
}

/** Path → page, in the order the router adds them. */
const PATHS: [string, keyof ClinicPages][] = [
  ['/account', 'account'],
  ['/settings', 'settings'],
  ['/branches', 'branches'],
  ['/patients', 'patients'],
  ['/patients/verify-phone', 'verifyPhone'],
  ['/patients/$id', 'patient'],
  ['/patients/$id/merge', 'patientMerge'],
  ['/patients/$id/reads', 'patientReads'],
  ['/patients/$id/reports/new', 'reportNew'],
  ['/patients/$id/reports/$reportId', 'report'],
  ['/settings/patient-fields', 'patientFields'],
  ['/settings/scheduling/hours', 'schedulingHours'],
  ['/settings/scheduling/exceptions', 'schedulingExceptions'],
  ['/settings/scheduling/types', 'schedulingTypes'],
  ['/settings/scheduling/rooms', 'schedulingRooms'],
  ['/account/hours', 'myHours'],
  ['/account/leave', 'myLeave'],
  ['/appointments', 'appointments'],
  ['/appointments/needs-moving', 'needsMoving'],
  ['/appointments/requests', 'onlineRequests'],
  ['/plan-answers', 'planAnswers'],
  ['/queue', 'queueBoard'],
  ['/queue/mine', 'myQueue'],
  ['/settings/queue', 'queueSettings'],
  ['/settings/screens', 'queueScreens'],
  ['/settings/screens/add', 'queueScreenAdd'],
  ['/settings/voice', 'voiceSettings'],
  ['/queue/calls', 'callLog'],
  ['/queue/offline', 'queueOffline'],
  ['/billing', 'billingHome'],
  ['/billing/rates', 'billingRates'],
  ['/billing/settings', 'billingSettings'],
  ['/billing/services', 'billingServices'],
  ['/billing/commission', 'billingCommission'],
  ['/billing/drawer', 'billingDrawer'],
  ['/billing/sessions', 'billingSessions'],
  ['/billing/reviews', 'billingReviews'],
  ['/settings/clinical', 'clinicalSetup'],
  ['/visits/unsigned', 'unsigned'],
  ['/visits/$id', 'visit'],
  ['/visits/$id/prescriptions/$prescriptionId', 'prescription'],
  ['/account/phrases', 'phrases'],
  ['/account/templates', 'templates'],
  ['/account/clinic-drugs', 'myClinicDrugs'],
  ['/settings/clinic-drugs', 'clinicDrugs'],
  ['/settings/print', 'branding'],
  ['/settings/consent-texts', 'consentTexts'],
  ['/account/print', 'myPrint'],
  ['/papers', 'papers'],
  ['/settings/patient-app', 'patientAppSettings'],
  ['/settings/public-page', 'publicPage'],
  ['/settings/poster', 'poster'],
  ['/settings/online-booking', 'onlineBooking'],
  ['/branches/$id/place', 'branchPlace'],
  ['/account/verification', 'verification'],
  ['/account/public-profile', 'myPublicProfile'],
  ['/reports', 'reportsHome'],
  ['/reports/files', 'reportFiles'],
  ['/reports/statements', 'statements'],
  ['/reports/statements/$memberId/$month', 'statement'],
  ['/reports/mine', 'myStatements'],
  ['/reports/mine/$month', 'myStatement'],
  ['/reports/$key', 'reportsOne'],
  ['/settings/whatsapp', 'whatsapp'],
  ['/settings/whatsapp/poster', 'messagingPoster'],
  ['/settings/messages', 'messagingEvents'],
  ['/messages', 'messagingTasks'],
  ['/messages/follow-ups', 'messagingFollowUps'],
];

/** The clinic routes, built with the shell's signed-in `route()` factory. */
export function clinicRoutes<R>(
  pages: ClinicPages,
  route: (path: string, component: ComponentType) => R,
): R[] {
  return PATHS.flatMap(([path, key]) => {
    const page = pages[key];
    return page ? [route(path, page)] : [];
  });
}
