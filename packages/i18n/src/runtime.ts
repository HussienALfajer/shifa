// @shifa/i18n/runtime: the web apps' translator (slice A-01-06). One i18next instance per call,
// with ICU MessageFormat (i18next-icu, tags left as text), Arabic by default, every namespace of
// src/locales loaded synchronously, numbers in Western digits (OD-20).
import i18next, { type i18n } from 'i18next';
import ICU from 'i18next-icu';
import type { CommonKey, Namespace } from '../generated/keys.ts';
import { FORMAT_LOCALE } from './format-locale.ts';
// A-04-07: the appointment screens' words.
import appointments from './locales/ar/appointments.json' with { type: 'json' };
// A-06-10: the billing screens' words.
import billing from './locales/ar/billing.json' with { type: 'json' };
// A-07-11: the visit, its addenda and «عباراتي».
// B-02-08: charging what was done, agreements, a plan's account, stopping and the review list.
import charging from './locales/ar/charging.json' with { type: 'json' };
// A-11b-06: the clinic's side of the patient app: «حساب المريض», what a patient sees, its settings.
import clinicApp from './locales/ar/clinicApp.json' with { type: 'json' };
import clinical from './locales/ar/clinical.json' with { type: 'json' };
// A-07-15: «الإعدادات السريرية» and admin web's «القوائم السريرية».
import clinicalSetup from './locales/ar/clinicalSetup.json' with { type: 'json' };
// A-12-06: «تصدير بيانات العيادة».
import clinicExport from './locales/ar/clinicExport.json' with { type: 'json' };
import common from './locales/ar/common.json' with { type: 'json' };
// B-02-10: consents to treatment, the page a patient signs, and «نصوص الموافقات».
import consents from './locales/ar/consents.json' with { type: 'json' };
// B-01-04: the dental chart: teeth, surfaces, what is recorded.
import dental from './locales/ar/dental.json' with { type: 'json' };
// B-02-03: a clinic's dental treatments and their prices, and a patient's plans.
import dentalPlans from './locales/ar/dentalPlans.json' with { type: 'json' };
// A-08-06: issuing, printing and reading an issued document.
import documents from './locales/ar/documents.json' with { type: 'json' };
import errors from './locales/ar/errors.json' with { type: 'json' };
// A-13-03: the clinic's home page.
import home from './locales/ar/home.json' with { type: 'json' };
// A-09-05: the clinic's WhatsApp, its messages, proving a phone, and admin web's two screens.
import messaging from './locales/ar/messaging.json' with { type: 'json' };
// A-05-15: «دوري», the doctor's own queue.
import myQueue from './locales/ar/myQueue.json' with { type: 'json' };
// A-11a-05: «طلبات الحجز», comparing two charts and the marks of online bookings.
import onlineRequests from './locales/ar/onlineRequests.json' with { type: 'json' };
// B-02-06: a plan in the patient app, also in what the dentist looks at before sending it (B-02-05).
import patientPlan from './locales/ar/patientPlan.json' with { type: 'json' };
// A-03-09: the patient screens' words, apart from the shell's `common`.
import patients from './locales/ar/patients.json' with { type: 'json' };
// B-02-05: «ردود جديدة من التطبيق».
import planAnswers from './locales/ar/planAnswers.json' with { type: 'json' };
// A-08-06: the prescription, its card in a visit and the question at signing.
import prescriptions from './locales/ar/prescriptions.json' with { type: 'json' };
// A-08-08: «هوية العيادة والطباعة», «طباعتي» and «أوراق اليوم».
import printing from './locales/ar/printing.json' with { type: 'json' };
// A-11a-03: «الصفحة العامة», the poster, «الحجز عبر الإنترنت» and the branch's place.
import publicPage from './locales/ar/publicPage.json' with { type: 'json' };
// A-11a-03: the public site's words (apps/booking-web), also in the owner's preview.
import publicSite from './locales/ar/publicSite.json' with { type: 'json' };
// A-05-11: the queue screens' words.
import queue from './locales/ar/queue.json' with { type: 'json' };
// A-05-15: «إعدادات الدور» and «الشاشات».
import queueSetup from './locales/ar/queueSetup.json' with { type: 'json' };
// A-12-05: the clinic's reports, their rows and files.
import reporting from './locales/ar/reporting.json' with { type: 'json' };
// A-08-07: writing and issuing a medical report.
import reports from './locales/ar/reports.json' with { type: 'json' };
// A-04-08: the scheduling settings' words.
import scheduling from './locales/ar/scheduling.json' with { type: 'json' };
// A-12-06: «كشوف الأطباء» and «كشفي».
import statements from './locales/ar/statements.json' with { type: 'json' };
// A-08-07: «قوالبي وباقاتي», a bundle on a visit, and «أدوية العيادة».
import templates from './locales/ar/templates.json' with { type: 'json' };
// A-11a-03: «توثيق حسابي», «ظهوري للمرضى» and admin web's «توثيق الأطباء».
import verification from './locales/ar/verification.json' with { type: 'json' };
// A-10-05: «الصوت» and «سجل النداءات».
import voice from './locales/ar/voice.json' with { type: 'json' };
// A-10-05: admin web's «حزم الصوت».
import voicePacks from './locales/ar/voicePacks.json' with { type: 'json' };
// A-05-12: the waiting-room screen and the public QR page.
import waitingRoom from './locales/ar/waitingRoom.json' with { type: 'json' };

export type { i18n as I18n } from 'i18next';

export { FORMAT_LOCALE };

const RESOURCES = {
  ar: {
    appointments,
    billing,
    clinicApp,
    clinicExport,
    charging,
    clinical,
    clinicalSetup,
    common,
    consents,
    dental,
    dentalPlans,
    documents,
    errors,
    home,
    messaging,
    myQueue,
    onlineRequests,
    patientPlan,
    patients,
    planAnswers,
    prescriptions,
    printing,
    publicPage,
    publicSite,
    queue,
    queueSetup,
    reporting,
    reports,
    scheduling,
    statements,
    templates,
    verification,
    voice,
    voicePacks,
    waitingRoom,
  },
  // Left out: `patientApp` and `patientFile`, which only the Flutter app reads, from the generated ARB
  // (A-11b-02), and `publicBooking`, which a patient's browser reads alone (browser.ts, A-11a-05).
} satisfies Record<
  string,
  Record<Exclude<Namespace, 'patientApp' | 'patientFile' | 'publicBooking'>, object>
>;

/** Keys of `common` the web shell renders (slice A-01-06); the test checks each exists. */
export const SHELL_KEYS = [
  'signInTitle',
  'signInPending',
  'mfaTitle',
  'mfaPending',
  'setupTitle',
  'setupPending',
  'homeTitle',
  'aboutTitle',
  'aboutVersion',
  'aboutIcons',
  'aboutLicence',
  'adminWebTitle',
  'adminWebBody',
  'signOut',
  'mfaStateNone',
  'mfaStatePending',
  'mfaStateVerified',
  'mfaRequiredNote',
  'reasonSessionExpired',
  'reasonIdle',
  'reasonNotAdmin',
  'reasonSignedOut',
  'reasonSignOutFailed',
  'idleWarning',
  'theme',
  'themeLight',
  'themeDark',
  'themeSystem',
  'notFound',
] as const satisfies readonly CommonKey[];

export function createI18n(): i18n {
  const instance = i18next.createInstance();
  void instance.use(ICU).init({
    lng: 'ar',
    fallbackLng: 'ar',
    supportedLngs: ['ar'],
    ns: [
      'appointments',
      'billing',
      'charging',
      'clinical',
      'clinicalSetup',
      'common',
      'consents',
      'dental',
      'dentalPlans',
      'documents',
      'errors',
      'messaging',
      'myQueue',
      'onlineRequests',
      'patients',
      'prescriptions',
      'printing',
      'publicPage',
      'publicSite',
      'queue',
      'queueSetup',
      'reporting',
      'reports',
      'scheduling',
      'templates',
      'verification',
      'voice',
      'voicePacks',
      'waitingRoom',
    ],
    defaultNS: 'common',
    resources: RESOURCES,
    initAsync: false,
    // React escapes; ICU never sees HTML.
    interpolation: { escapeValue: false },
    i18nFormat: { parseLngForICU: () => FORMAT_LOCALE },
    returnNull: false,
  });
  return instance;
}
