// The demo of `pnpm app:up` (docs/process/run-the-app.md): three clinics as a person would find them on
// a working day, built through the real API with the journeys' own worlds. The first has two
// branches, the A-04 week, a doctor whose queue is under way today (seed-demo-day.ts) and a
// published page with online booking; the second is the A-05 world; the third a dentist's
// (seed-teeth.ts). Synthetic people only
// (@shifa/testing); the same seeds give the same phones each time, and the accounts exist in this
// throwaway database alone. Keys and sessions stay in this process's memory.
import { type Browser, devices, type Page } from '@playwright/test';
import type { BranchList, ClinicCreated, SessionView, TotpEnrolStart } from '@shifa/contracts';
import { createAuthDb, createPlatformDb } from '@shifa/db';
import { createRandom, fullName, generatePersonName, generatePhone } from '@shifa/testing';
import { seedSuperAdmin } from '../../apps/api/src/modules/identity/super-admin-seed.ts';
import { consumeSetupLink, expectCall, registerDevice, sessionOf } from '../support/page.ts';
import { nextCode } from '../support/totp.ts';
import type { SeedUrls } from './seed.ts';
import { type A04Member, seedA04World } from './seed-a04.ts';
import { addMember, command, seedA05World } from './seed-a05.ts';
import { addSlotDoctor, linkPlatform, openOnline, publish, showDoctor } from './seed-a11.ts';
import { addQueueDoctor, seedDay } from './seed-demo-day.ts';
import { seedWaiting } from './seed-demo-waiting.ts';
import { seedTeeth } from './seed-teeth.ts';

/** Every account's password: typed by a person, worth nothing outside this database. */
export const DEMO_PASSWORD = 'shifa-local-demo';
/** The first clinic's public address (`demo` alone is reserved). */
export const DEMO_ADDRESS = 'clinic-demo';
/** A patient of the first clinic, for the patient app: may receive the stand-in's messages. */
export const DEMO_PATIENT_PHONE = '+963930005627';

const CLINIC = 'عيادات حلب التجريبية';
const SECOND_CLINIC = 'عيادة إعزاز التجريبية';
const DENTAL_CLINIC = 'عيادة الأسنان التجريبية';
const SEED = 2026_12_25;
const SECOND_SEED = 2026_12_26;

export const DEMO_ROLES = [
  'admin',
  'owner',
  'doctor',
  'reception',
  'accountant',
  'owner-2',
  'dentist',
  'assistant',
  'dental-owner',
  'dental-reception',
] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];

export interface DemoAccount {
  role: DemoRole;
  app: 'admin' | 'clinic';
  clinic: string | null;
  name: string;
  phone: string;
  /** The authenticator's key: in memory only (support/totp.ts gives its codes). */
  key: string;
  /** The browser's cookies and storage once signed in, for `pnpm app:shot`. */
  session: Awaited<ReturnType<ReturnType<Page['context']>['storageState']>>;
}

export interface DemoOptions {
  browser: Browser;
  urls: SeedUrls & { clinic: string; admin: string };
  say: (line: string) => void;
}

const tokenOf = (link: string) => new URL(link).hash.slice(1);

export async function seedDemo({ browser, urls, say }: DemoOptions): Promise<DemoAccount[]> {
  const random = createRandom(SEED);
  const person = () =>
    fullName(generatePersonName(random, { sex: 'female', adult: true, region: 'aleppo' }));
  const accounts: DemoAccount[] = [];

  /** A page of its own browser context on an empty document of the app's origin. */
  const open = async (origin: string): Promise<Page> => {
    const context = await browser.newContext({
      ...devices['Desktop Chrome'],
      locale: 'ar-SY',
      serviceWorkers: 'block',
    });
    // The dev server draws a whole app for any address: the seed only needs its origin.
    await context.route(`${origin}/seed`, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }),
    );
    const page = await context.newPage();
    await page.goto(`${origin}/seed`);
    return page;
  };
  /** Opens the one-time link, sets the password and enrols the authenticator. */
  const join = async (page: Page, link: string): Promise<{ key: string; session: SessionView }> => {
    await consumeSetupLink(page, tokenOf(link), DEMO_PASSWORD);
    const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
    await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
      code: await nextCode(start.manualKey),
    });
    return { key: start.manualKey, session: await sessionOf(page) };
  };
  const keep = async (
    page: Page,
    account: Omit<DemoAccount, 'session' | 'app'> & { app?: 'admin' },
  ) => {
    const session = await page.context().storageState();
    accounts.push({ app: 'clinic', ...account, session });
  };
  /** A member's page, signed in; most are closed at once. */
  const member = async (who: A04Member) => {
    const page = await open(urls.clinic);
    return { page, key: (await join(page, who.link)).key };
  };
  const activate = async (who: A04Member) => {
    const { page } = await member(who);
    await page.context().close();
  };

  const authDb = createAuthDb(urls.auth);
  const platformDb = createPlatformDb(urls.platform);
  const adminName = person();
  const adminPhone = generatePhone(random, 'SY');
  let adminLink: string;
  try {
    const seeded = await seedSuperAdmin({
      authDb,
      platformDb,
      phone: adminPhone,
      name: adminName,
      clinicWebUrl: urls.clinicWebUrl,
    });
    adminLink = seeded.setupUrl;
  } finally {
    await authDb.close();
    await platformDb.close();
  }
  const admin = await open(urls.admin);
  const adminKey = (await join(admin, adminLink)).key;

  const createClinic = async (name: string, type: 'multi_branch' | 'multi_doctor') => {
    const owner = { name: person(), phone: generatePhone(random, 'SY') };
    const created = await expectCall<ClinicCreated>(admin, 201, 'POST', '/platform/clinics', {
      name,
      type,
      status: 'active',
      ownerName: owner.name,
      ownerPhone: owner.phone,
    });
    const page = await open(urls.clinic);
    const { key } = await join(page, created.ownerLink.url);
    const { active } = await expectCall<BranchList>(page, 200, 'GET', '/branches');
    await expectCall(page, 200, 'POST', '/me/switch', {
      tenantId: created.clinic.id,
      branchId: active[0]?.id,
    });
    await registerDevice(page, 'مكتب المالك');
    return { page, key, clinicId: created.clinic.id, ...owner };
  };

  say('first clinic: branches, doctors and the week');
  const first = await createClinic(CLINIC, 'multi_branch');
  const world = await seedA04World(first.page, activate);
  // The accounts work today; the week's doctors above have their patients from tomorrow.
  const today = await addQueueDoctor(first.page, world.branchId);
  const doctor = await member(today);
  const online = await addSlotDoctor(first.page, world.branchId);
  const onlinePage = await member(online);
  const reception = await member(world.receptionist);
  await registerDevice(reception.page, 'جهاز الاستقبال');
  const accountant = await member(world.accountant);

  say('today: the queue, visits and money');
  const day = {
    owner: first.page,
    doctor: doctor.page,
    branchId: world.branchId,
    doctorId: today.id,
    onlineDoctorId: online.id,
    typeId: world.followUp.id,
    patientPhone: DEMO_PATIENT_PHONE,
  };
  const prices = await seedDay(day);
  say('what waits for each role');
  await seedWaiting(day, reception.page, prices);

  say('the public page and online booking');
  await linkPlatform(admin);
  await showDoctor(onlinePage.page, admin, online);
  await publish(first.page, DEMO_ADDRESS);
  await openOnline(first.page, world.branchId, online.id, world.followUp.id, false);

  say('second clinic');
  const second = await createClinic(SECOND_CLINIC, 'multi_doctor');
  const small = await seedA05World(second.page, activate, SECOND_SEED);
  for (const booking of small.bookings.slice(0, 2)) {
    await expectCall(second.page, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
  }

  say('dental clinic: a dentist, an assistant, a reception and four mouths');
  const third = await createClinic(DENTAL_CLINIC, 'multi_doctor');
  const keys = new Map<string, string>();
  const dental = await seedTeeth({
    owner: third.page,
    admin,
    clinicId: third.clinicId,
    join: async (who) => {
      const { page, key } = await member(who);
      keys.set(who.id, key);
      return page;
    },
  });
  const desk = await addMember(third.page, 'receptionist', dental.branchId);
  const dentalDesk = await member(desk);
  await registerDevice(dentalDesk.page, 'جهاز الاستقبال');

  const clinic = CLINIC;
  await keep(admin, {
    role: 'admin',
    app: 'admin',
    clinic: null,
    name: adminName,
    phone: adminPhone,
    key: adminKey,
  });
  await keep(first.page, { role: 'owner', clinic, ...first });
  await keep(doctor.page, { role: 'doctor', clinic, ...today, key: doctor.key });
  await keep(reception.page, {
    role: 'reception',
    clinic,
    ...world.receptionist,
    key: reception.key,
  });
  await keep(accountant.page, {
    role: 'accountant',
    clinic,
    ...world.accountant,
    key: accountant.key,
  });
  await keep(second.page, { role: 'owner-2', clinic: SECOND_CLINIC, ...second });
  for (const [role, who, page] of [
    ['dentist', dental.dentist, dental.dentistPage],
    ['assistant', dental.assistant, dental.assistantPage],
  ] as const) {
    const key = keys.get(who.id) ?? '';
    await keep(page, { role, clinic: DENTAL_CLINIC, name: who.name, phone: who.phone, key });
  }
  await keep(third.page, { role: 'dental-owner', clinic: DENTAL_CLINIC, ...third });
  await keep(dentalDesk.page, {
    role: 'dental-reception',
    clinic: DENTAL_CLINIC,
    ...desk,
    key: dentalDesk.key,
  });
  return accounts;
}
