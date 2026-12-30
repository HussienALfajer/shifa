// The journeys' people: super admins through seedSuperAdmin() and clinics with their owners through
// createClinic(), on the platform path like the real commands. Names and phones come from
// @shifa/testing only. The one-time tokens stay in memory.
//
// This file is the list of who belongs to which journey: every journey has its own clinic and, when
// it needs one, its own super admin; the comment above each says whose it is. The seed draws in
// order, so a new clinic goes at the end of the list of clinics and a new super admin after the
// last one: added earlier, it changes the phone of everybody after it.
import { createAuthDb, createClinic, createPlatformDb } from '@shifa/db';
import { createRandom, fullName, generatePersonName, generatePhone } from '@shifa/testing';
import { newLinkToken } from '../../apps/api/src/modules/identity/links.ts';
import { seedSuperAdmin } from '../../apps/api/src/modules/identity/super-admin-seed.ts';
import { MESSAGING_OWNER_PHONE, type Seeded } from '../support/run.ts';

const SEED = 2026_11_24;
const MESSAGING_CLINIC = 'عيادة رحلات الرسائل';
const HOUR = 3_600_000;

export interface SeedUrls {
  auth: string;
  platform: string;
  clinicWebUrl: string;
}

export async function seed(urls: SeedUrls): Promise<Seeded> {
  const random = createRandom(SEED);
  const person = () =>
    fullName(generatePersonName(random, { sex: 'female', adult: true, region: 'aleppo' }));
  const authDb = createAuthDb(urls.auth);
  const platformDb = createPlatformDb(urls.platform);
  try {
    // smoke.spec.ts's super admin, who also creates every clinic below.
    const adminPhone = generatePhone(random, 'SY');
    const admin = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: adminPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const adminToken = new URL(admin.setupUrl).hash.slice(1);
    // The A-01-07 journeys' super admin: its link is opened in the page, not consumed by the API.
    const journeyPhone = generatePhone(random, 'SY');
    const journey = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: journeyPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const journeyToken = new URL(journey.setupUrl).hash.slice(1);
    // The A-01-10 journeys' super admin: enrols through the screens, then creates a clinic there.
    const accountPhone = generatePhone(random, 'SY');
    const account = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: accountPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const accountToken = new URL(account.setupUrl).hash.slice(1);
    // The A-01-08 journeys' super admin: creates the team journeys' clinics through the API.
    const teamPhone = generatePhone(random, 'SY');
    const team = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: teamPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const teamToken = new URL(team.setupUrl).hash.slice(1);
    // The A-02-08 journeys' super admin: the clinic page tabs on a clinic of their own.
    const tabsPhone = generatePhone(random, 'SY');
    const tabs = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: tabsPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const tabsToken = new URL(tabs.setupUrl).hash.slice(1);
    // The A-02-09 journeys' super admin: flags, announcements, cities and areas on admin web.
    const consolePhone = generatePhone(random, 'SY');
    const consoleAdmin = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: consolePhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const consoleToken = new URL(consoleAdmin.setupUrl).hash.slice(1);
    // The A-02-10 journeys' super admin: a limit raised, support access, an announcement, each
    // seen in clinic web.
    const clinicWebPhone = generatePhone(random, 'SY');
    const clinicWebAdmin = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: clinicWebPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const clinicWebToken = new URL(clinicWebAdmin.setupUrl).hash.slice(1);
    // The A-10-04 journeys' super admin: publishes a voice pack of tones.
    const voicePhone = generatePhone(random, 'SY');
    const voiceAdmin = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: voicePhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const clinics: Seeded['clinics'] = [];
    // The first two clinics are smoke.spec.ts's.
    // The third clinic's owner walks the screens by keyboard (keyboard-axe.spec.ts); the fourth's
    // link checks the browser history and the used-link page (refusals.spec.ts); the fifth's owner
    // registers, finds, archives and restores charts (A-03-09, clinic-web-a03.spec.ts); the
    // sixth's owner merges, turns "my patients only" on for a doctor and manages the patient
    // fields (A-03-10, clinic-web-a03-owner.spec.ts), so it has several doctors. The seventh is
    // A-04-07's (its synthetic week of appointments, added there; the same line on both branches);
    // the eighth's owner sets working hours and exceptions in two branches (A-04-08,
    // clinic-web-a04-settings.spec.ts). Both hold several doctors and branches. The ninth runs
    // today's queue on «الدور اليوم» (A-05-11, clinic-web-a05-board.spec.ts). The tenth's doctor
    // calls from «دوري» and its owner sets the queue and pairs a screen (A-05-15,
    // clinic-web-a05-doctor.spec.ts). The eleventh runs the queue offline on two reception
    // devices (A-05-13, clinic-web-a05-offline.spec.ts). The twelfth prints offline and reviews
    // «بعد المزامنة» (A-05-16, clinic-web-a05-after-sync.spec.ts). The thirteenth's owner sets
    // rates, billing settings, prices and commission in two branches (A-06-10,
    // clinic-web-a06-setup.spec.ts). The fourteenth's owner issues invoices and takes mixed
    // payments (A-06-11a, clinic-web-a06-pay.spec.ts). The fifteenth's owner sets an installment
    // plan, refunds and voids, and reads the patient's balance (A-06-11b,
    // clinic-web-a06-account.spec.ts). The sixteenth's cashier opens a drawer, sells, records an
    // expense and closes blind; its owner approves the difference (A-06-12,
    // clinic-web-a06-drawer.spec.ts). The seventeenth's owner sells offline at reception while its
    // receptionist takes a payment online on the same invoice, then reviews «بعد المزامنة» (A-06-13,
    // clinic-web-a06-offline.spec.ts). The eighteenth's doctor writes and signs a visit, and a
    // second doctor adds an addendum (A-07-11, clinic-web-a07-visit.spec.ts). The nineteenth's
    // assistant records vitals from the queue card, its doctor adds a diagnosis, a service and a
    // follow-up and works through «بانتظار التوقيع» (A-07-12, clinic-web-a07-care.spec.ts). The
    // twentieth's assistant records a chart's history, its doctor reads the clinical record and its
    // receptionist does not (A-07-13, clinic-web-a07-chart.spec.ts). The twenty-first's reception
    // attaches papers over a cut line and an expense's receipt, its doctor opens, hides and
    // restores them (A-07-14, clinic-web-a07-files.spec.ts). The twenty-second's doctor writes a
    // visit without a connection, loses the page and signs out with words not sent (A-07-16,
    // clinic-web-a07-offline.spec.ts). The twenty-third's doctor writes a prescription that meets an
    // allergy (A-08-06, clinic-web-a08-prescription.spec.ts). The clinic of printing: its owner sets
    // the letterhead, its doctor a signature, its reception prints what the doctor issued, and
    // lines typed without a connection survive (A-08-08, clinic-web-a08-printing.spec.ts). The
    // next two (A-08-07): a doctor's templates, bundles and clinic drugs
    // (clinic-web-a08-bundles.spec.ts), and their reports (clinic-web-a08-reports.spec.ts). The
    // twenty-seventh's owner reads the month's money and takes it as a file, and its reception logs
    // a call about an installment (A-12-05, clinic-web-a12-reports.spec.ts). The
    // twenty-eighth calls by voice (A-10-04, clinic-web-a10-voice.spec.ts). The twenty-ninth links
    // its WhatsApp, and a member's password is forgotten (A-09-05, clinic-web-a09-messages.spec.ts).
    // The thirtieth has the public page: its doctor is verified, its owner publishes, a stranger
    // reads (A-11a-03, public-site-a11.spec.ts).
    // The thirty-first's owner sets what the voice says (A-10-05, clinic-web-a10-settings.spec.ts).
    // In the next two (A-12-06) the owner approves a doctor's month and pays it
    // (clinic-web-a12-statements.spec.ts), and takes the clinic's data, then again once it is
    // suspended (clinic-web-a12-export.spec.ts).
    // The thirty-fourth's reception tells of a delay, sends by hand and answers its patients'
    // replies (A-09-06, clinic-web-a09-reception.spec.ts). The thirty-fifth is booked from a phone, and
    // its reception answers the requests (A-11a-05, public-booking-a11.spec.ts).
    // The patients of «عيادة رحلات مواعيد التطبيق» book and follow their turn in the app (A-11b-05,
    // patient-app-a11b05.spec.ts). The next one's patient reads their papers in the app, and deletes
    // the account on the web (A-11b-06, patient-app-a11.spec.ts). In the one after a person works in
    // two branches, with another role in each (A-13-04, clinic-web-a13-branch.spec.ts). In the next one the
    // owner goes from the home page of every branch to a list of one, and its reception opens home
    // without a connection (A-13-03, clinic-web-a13-home.spec.ts). In the next one a dentist and
    // their assistant record on the teeth (B-01-05, clinic-web-b01-teeth.spec.ts); the next one's dentist
    // reads the mouth, explains it and sends it (B-01-07, clinic-web-b01-reading.spec.ts). The next
    // one's writes, offers and prints treatment plans (B-02-03, clinic-web-b02-plans.spec.ts), the next
    // one's sends them to the app (B-02-05, clinic-web-b02-desk.spec.ts), and the last one charges what is
    // done and agreed (B-02-08, clinic-web-b02-charging.spec.ts).
    const types: Record<string, 'multi_doctor' | 'multi_branch'> = {
      'عيادة الرحلات السادسة': 'multi_doctor',
      'عيادة الرحلات السابعة': 'multi_branch',
      'عيادة الرحلات الثامنة': 'multi_branch',
      'عيادة الرحلات التاسعة': 'multi_doctor',
      'عيادة الرحلات العاشرة': 'multi_doctor',
      'عيادة الرحلات الحادية عشرة': 'multi_doctor',
      'عيادة رحلات ما بعد المزامنة': 'multi_doctor',
      'عيادة رحلات الحسابات': 'multi_branch',
      'عيادة رحلات الصندوق': 'multi_doctor',
      'عيادة رحلات البيع دون اتصال': 'multi_doctor',
      'عيادة رحلات الزيارة': 'multi_doctor',
      'عيادة رحلات العلامات': 'multi_doctor',
      'عيادة رحلات السجل السريري': 'multi_doctor',
      'عيادة رحلات المرفقات': 'multi_doctor',
      'عيادة رحلات الوصفات': 'multi_doctor',
      'عيادة رحلات الطباعة': 'multi_doctor',
      'عيادة رحلات الباقات': 'multi_doctor',
      'عيادة رحلات التقارير': 'multi_doctor',
      'عيادة رحلات أرقام العيادة': 'multi_doctor',
      'عيادة رحلات النداء الصوتي': 'multi_doctor',
      [MESSAGING_CLINIC]: 'multi_doctor',
      'عيادة رحلات الصفحة العامة': 'multi_doctor',
      'عيادة رحلات إعدادات الصوت': 'multi_doctor',
      'عيادة رحلات الكشوف': 'multi_doctor',
      'عيادة رحلات التصدير': 'multi_doctor',
      'عيادة رحلات رسائل الاستقبال': 'multi_doctor',
      'عيادة رحلات الحجز من الهاتف': 'multi_doctor',
      'عيادة رحلات مواعيد التطبيق': 'multi_doctor',
      'عيادة رحلات تطبيق المريض': 'multi_doctor',
      'عيادة رحلات الفرعين': 'multi_branch',
      'عيادة رحلات الرئيسية': 'multi_branch',
      'عيادة رحلات الأسنان': 'multi_doctor',
    };
    for (const name of [
      'عيادة الرحلات الأولى',
      'عيادة الرحلات الثانية',
      'عيادة الرحلات الثالثة',
      'عيادة الرحلات الرابعة',
      'عيادة الرحلات الخامسة',
      'عيادة الرحلات السادسة',
      'عيادة الرحلات السابعة',
      'عيادة الرحلات الثامنة',
      'عيادة الرحلات التاسعة',
      'عيادة الرحلات العاشرة',
      'عيادة الرحلات الحادية عشرة',
      'عيادة رحلات ما بعد المزامنة',
      'عيادة رحلات الحسابات',
      'عيادة رحلات الدفع',
      'عيادة رحلات حساب المريض',
      'عيادة رحلات الصندوق',
      'عيادة رحلات البيع دون اتصال',
      'عيادة رحلات الزيارة',
      'عيادة رحلات العلامات',
      'عيادة رحلات السجل السريري',
      'عيادة رحلات المرفقات',
      'عيادة رحلات الانقطاع السريري',
      'عيادة رحلات الوصفات',
      'عيادة رحلات الطباعة',
      'عيادة رحلات الباقات',
      'عيادة رحلات التقارير',
      'عيادة رحلات أرقام العيادة',
      'عيادة رحلات النداء الصوتي',
      MESSAGING_CLINIC,
      'عيادة رحلات الصفحة العامة',
      'عيادة رحلات إعدادات الصوت',
      'عيادة رحلات الكشوف',
      'عيادة رحلات التصدير',
      'عيادة رحلات رسائل الاستقبال',
      'عيادة رحلات الحجز من الهاتف',
      'عيادة رحلات مواعيد التطبيق',
      'عيادة رحلات تطبيق المريض',
      'عيادة رحلات الفرعين',
      'عيادة رحلات الرئيسية',
      'عيادة رحلات الأسنان',
      'عيادة رحلات شرح الأسنان',
      'عيادة رحلات خطط العلاج',
      'عيادة رحلات إرسال الخطط',
      'عيادة رحلات التحصيل',
      'عيادة رحلات الموافقات',
    ]) {
      const phone = name === MESSAGING_CLINIC ? MESSAGING_OWNER_PHONE : generatePhone(random, 'SY');
      const { token, hash } = newLinkToken();
      const created = await platformDb.withPlatformAdmin(
        { actorId: admin.userId, event: 'clinic.created' },
        (tx) =>
          createClinic(tx, {
            name,
            type: types[name] ?? 'solo',
            owner: {
              displayName: person(),
              phoneE164: phone,
              link: {
                purpose: 'owner_setup',
                tokenHash: hash,
                expiresAt: new Date(Date.now() + HOUR),
              },
            },
          }),
      );
      clinics.push({ tenantId: created.tenantId, owner: { phone, token } });
    }
    // The A-09-05 journeys' super admin, after everyone else: nobody's number changes.
    const messagingPhone = generatePhone(random, 'SY');
    const messaging = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: messagingPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const messagingToken = new URL(messaging.setupUrl).hash.slice(1);
    // The A-11a-03 journey's super admin: verifies a doctor, then moves the clinic's address.
    const verifyPhone = generatePhone(random, 'SY');
    const verifyAdmin = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: verifyPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const verifyToken = new URL(verifyAdmin.setupUrl).hash.slice(1);
    // The A-10-05 journeys' super admin: uploads, hears and publishes a voice pack. Made last, so
    // the phones of everyone before stay as they were.
    const packsPhone = generatePhone(random, 'SY');
    const packs = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: packsPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const packsToken = new URL(packs.setupUrl).hash.slice(1);
    // The A-12-06 export journey's super admin: suspends that journey's clinic.
    const exportPhone = generatePhone(random, 'SY');
    const exportAdmin = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: exportPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const exportToken = new URL(exportAdmin.setupUrl).hash.slice(1);
    // The A-11a-05 journeys' super admin: verifies two doctors and links the platform's number.
    const bookingPhone = generatePhone(random, 'SY');
    const booking = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: bookingPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const bookingToken = new URL(booking.setupUrl).hash.slice(1);
    // The A-11b-05 journeys' super admin: verifies the doctor, links the platform's number.
    const turnsPhone = generatePhone(random, 'SY');
    const turns = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: turnsPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const turnsToken = new URL(turns.setupUrl).hash.slice(1);
    // The A-11b-06 journeys' super admin: links the platform's number.
    const patientsPhone = generatePhone(random, 'SY');
    const patients = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: patientsPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const patientsToken = new URL(patients.setupUrl).hash.slice(1);
    // The B-01-05 journeys' super admin: gives the clinic the dental chart, verifies its dentist.
    const dentalPhone = generatePhone(random, 'SY');
    const dental = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: dentalPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const dentalToken = new URL(dental.setupUrl).hash.slice(1);
    // The B-01-07 journeys' super admin: the same of another clinic, and links the platform's number.
    const explainPhone = generatePhone(random, 'SY');
    const explain = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: explainPhone,
      name: person(),
      clinicWebUrl: urls.clinicWebUrl,
    });
    const explainToken = new URL(explain.setupUrl).hash.slice(1);
    // The B-02-03 journeys' super admin: gives a clinic the dental chart.
    const plansPhone = generatePhone(random, 'SY');
    const plans = await seedSuperAdmin({
      ...{ authDb, platformDb, phone: plansPhone, name: person() },
      clinicWebUrl: urls.clinicWebUrl,
    });
    const plansToken = new URL(plans.setupUrl).hash.slice(1);
    // The B-02-05 journeys' super admin: the same of another clinic, and links the platform's number.
    const deskPhone = generatePhone(random, 'SY');
    const desk = await seedSuperAdmin({
      ...{ authDb, platformDb, phone: deskPhone, name: person() },
      clinicWebUrl: urls.clinicWebUrl,
    });
    const deskToken = new URL(desk.setupUrl).hash.slice(1);
    // The B-02-08 journeys' super admin: gives a clinic the dental chart.
    const chargesPhone = generatePhone(random, 'SY');
    const charges = await seedSuperAdmin({
      ...{ authDb, platformDb, phone: chargesPhone, name: person() },
      clinicWebUrl: urls.clinicWebUrl,
    });
    const chargesToken = new URL(charges.setupUrl).hash.slice(1);
    // The B-02-10 journeys' super admin: the same, and records the two reviews of Shifa's consent texts.
    const consentsPhone = generatePhone(random, 'SY');
    const consents = await seedSuperAdmin({
      ...{ authDb, platformDb, phone: consentsPhone, name: person() },
      clinicWebUrl: urls.clinicWebUrl,
    });
    const consentsToken = new URL(consents.setupUrl).hash.slice(1);
    return {
      consentsAdmin: { phone: consentsPhone, token: consentsToken },
      chargesAdmin: { phone: chargesPhone, token: chargesToken },
      deskAdmin: { phone: deskPhone, token: deskToken },
      plansAdmin: { phone: plansPhone, token: plansToken },
      explainAdmin: { phone: explainPhone, token: explainToken },
      dentalAdmin: { phone: dentalPhone, token: dentalToken },
      turnsAdmin: { phone: turnsPhone, token: turnsToken },
      messagingAdmin: { phone: messagingPhone, token: messagingToken },
      exportAdmin: { phone: exportPhone, token: exportToken },
      bookingAdmin: { phone: bookingPhone, token: bookingToken },
      patientsAdmin: { phone: patientsPhone, token: patientsToken },
      superAdmin: { phone: adminPhone, token: adminToken },
      journeyAdmin: { phone: journeyPhone, token: journeyToken },
      accountAdmin: { phone: accountPhone, token: accountToken },
      teamAdmin: { phone: teamPhone, token: teamToken },
      tabsAdmin: { phone: tabsPhone, token: tabsToken },
      consoleAdmin: { phone: consolePhone, token: consoleToken },
      clinicWebAdmin: { phone: clinicWebPhone, token: clinicWebToken },
      voiceAdmin: { phone: voicePhone, token: new URL(voiceAdmin.setupUrl).hash.slice(1) },
      verifyAdmin: { phone: verifyPhone, token: verifyToken },
      packsAdmin: { phone: packsPhone, token: packsToken },
      clinics,
    };
  } finally {
    await authDb.close();
    await platformDb.close();
  }
}
