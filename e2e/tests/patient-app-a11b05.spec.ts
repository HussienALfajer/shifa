// Slice A-11b-05: what the patient app's screens of the account, the booking and the turn ask for, on the
// real backend (spec A-11b criteria 1 to 11, 15 to 20, 28). The phone asks as the Flutter app does
// (support/app.ts), and the clinic's owner works on clinic web. In order: (1) Reem signs in, links her
// chart by her birth year, takes a number, is told that her turn is near, and is called to the right
// room; (2) she books for her daughter; (3) her husband sees her file by a code, until she ends it.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type {
  AccountPerson,
  BookedAppointment,
  BookingReview,
  ChartLink,
  ConsentCode,
  FileViewerList,
  FoundChartList,
  Hold,
  InboxList,
  MyTurn,
  PatientChart,
  PatientHome,
  PersonList,
  PrivacyText,
  PublicClinic,
  PublicFreeTime,
  PublicTypeList,
  QueueCard,
  QueueToday,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { type A05World, command, seedA05World } from '../scripts/seed-a05.ts';
import { linkPlatform, openOnline, publish, showDoctor } from '../scripts/seed-a11.ts';
import { AppPhone, commandId } from '../support/app.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الدور';
const ADDRESS = 'app-turns';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1280, height: 900 },
};

const random = createRandom(2027_06_02);
const adult = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });
const PHONE = generatePhone(random, 'SY');
const HUSBAND_PHONE = generatePhone(random, 'SY');
const REEM = { ...adult('female'), birthDate: '1990-03-12' };
const DAUGHTER = { ...adult('female'), birthDate: '2019-08-05' };
const HUSBAND = { ...adult('male'), birthDate: '1986-11-20' };
const nameOf = (who: typeof REEM) => ({
  given: who.given,
  father: who.father,
  family: who.family,
});

const contexts: BrowserContext[] = [];
let owner: Page;
let world: A05World;
let chart: PatientChart;
const reem = new AppPhone();
let herself: AccountPerson;

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** The doctor's queue as the clinic sees it now. */
async function queue(): Promise<QueueCard> {
  const day = await expectCall<QueueToday>(
    owner,
    200,
    'GET',
    `/queue/today?branchId=${world.branchId}`,
  );
  const card = day.cards.find((one) => one.doctor.memberId === world.doctor.id);
  if (!card) throw new Error('the doctor has no queue today');
  return card;
}
const arrive = (id: string) =>
  expectCall(owner, 200, 'POST', `/appointments/${id}/arrive`, command());
async function next() {
  const { queueId, version } = await queue();
  await expectCall(owner, 200, 'POST', `/queue/${queueId}/next`, {
    ...command(),
    expectVersion: version,
  });
}

/** The steps of booking as the app takes them: the doctor, the visit, a number, the review, the yes. */
async function bookNumber(personId: string): Promise<BookedAppointment> {
  const clinic = await reem.call<PublicClinic>(200, 'GET', `/public/clinics/${ADDRESS}`);
  const doctor = clinic.doctors?.[0];
  if (!doctor) throw new Error('no doctor on the clinic’s page');
  const at = `/public/clinics/${ADDRESS}/doctors/${doctor.slug}`;
  const type = (await reem.call<PublicTypeList>(200, 'GET', `${at}/types`)).items[0];
  if (!type) throw new Error('no visit to book online');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Damascus' });
  const { nearest } = await reem.call<PublicFreeTime>(
    200,
    'GET',
    `${at}/free-time?typeId=${type.id}&from=${today}`,
  );
  expect(nearest.kind).toBe('queue');
  const hold = await reem.call<Hold>(201, 'POST', '/public/holds', {
    address: ADDRESS,
    doctorSlug: doctor.slug,
    typeId: type.id,
    queue: { date: nearest.date, shiftId: nearest.shiftId },
  });
  expect(hold.state).toBe('held');
  const review = await reem.call<BookingReview>(200, 'POST', '/patient/bookings/review', {
    holdId: hold.id,
    personId,
  });
  expect([review.person.id, review.needsApproval]).toEqual([personId, false]);
  const { version } = await reem.call<PrivacyText>(200, 'GET', '/public/privacy');
  const request = {
    id: commandId(),
    holdId: hold.id,
    personId,
    booker: personId === herself.id ? null : `${REEM.given} ${REEM.family}`,
    privacyVersion: version,
  };
  const booked = await reem.call<BookedAppointment>(201, 'POST', '/patient/bookings', request);
  // The answer was lost and the app asks again: the same booking, not a second one.
  const again = await reem.call<BookedAppointment>(201, 'POST', '/patient/bookings', request);
  expect(again.id).toBe(booked.id);
  return booked;
}

const turnOf = (id: string) => reem.call<MyTurn>(200, 'GET', `/patient/appointments/${id}/turn`);
const heard = async (event: string) => {
  const { items } = await reem.call<InboxList>(200, 'GET', '/patient/inbox');
  return items.find((line) => line.event === event);
};

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    context.setDefaultTimeout(30_000);
    return context.newPage();
  };
  owner = await open();
  const [doctor, admin] = [await open(), await open()];
  const clinic = seeded().clinics[36]?.owner;
  if (!clinic) throw new Error('the clinic of the app’s turns is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (member) => {
      await doctor.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(doctor, new URL(member.link).hash.slice(1), PASSWORD);
      await enrol(doctor);
    },
    2027_06_01,
  );
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().turnsAdmin.token, PASSWORD);
  await enrol(admin);
  await linkPlatform(admin);
  await showDoctor(doctor, admin, world.doctor);
  await publish(owner, ADDRESS);
  await openOnline(owner, world.branchId, world.doctor.id, world.type.id, false);
  chart = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: REEM.given,
    fatherName: REEM.father,
    familyName: REEM.family,
    contactPhone: PHONE,
    sex: 'female',
    birthDate: REEM.birthDate,
    acknowledgedCandidateIds: [],
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) Reem signs in, links her chart, takes a number, is near, and is called', async () => {
  expect(await reem.signIn(PHONE)).toBe('open');
  herself = await reem.call<AccountPerson>(200, 'PUT', '/patient/persons/self', {
    name: nameOf(REEM),
    sex: 'female',
    birthDate: REEM.birthDate,
    expectVersion: 0,
  });
  const found = await reem.call<FoundChartList>(200, 'GET', '/patient/charts/found');
  expect(found.items.map((item) => [item.givenName, item.state])).toEqual([[REEM.given, 'free']]);
  const to = `/patient/charts/found/${found.items[0]?.id ?? ''}/link`;
  // A wrong year opens nothing; the right one does.
  await reem.call(409, 'POST', to, {
    commandId: commandId(),
    personId: herself.id,
    birthYear: 1991,
  });
  const link = await reem.call<ChartLink>(200, 'POST', to, {
    commandId: commandId(),
    personId: herself.id,
    birthYear: 1990,
  });
  expect([link.file, link.why]).toEqual(['open', 'holder']);

  const booked = await bookNumber(herself.id);
  expect(booked.queue?.number).toBe(5);
  const home = await reem.call<PatientHome>(200, 'GET', '/patient/home');
  expect(home.turns.map((one) => one.appointment.id)).toEqual([booked.id]);
  expect(await turnOf(booked.id)).toMatchObject({ state: 'before_arrival', yours: 5 });
  await reem.call(200, 'PUT', `/patient/appointments/${booked.id}/alerts`, {
    near: 2,
    travelMinutes: null,
  });

  // It is the patient's own chart in the clinic, not a second one.
  const { waiting } = await (async () => {
    for (const { id } of world.bookings) await arrive(id);
    await arrive(booked.id);
    return queue();
  })();
  expect(waiting.map((entry) => entry.ticketNumber)).toEqual([1, 2, 3, 4, 5]);
  expect(waiting.at(-1)?.patient.id).toBe(chart.id);
  expect(await turnOf(booked.id)).toMatchObject({
    state: 'waiting',
    ahead: 4,
    arrival: 'staff',
  });
  expect(await heard('turn_near')).toBeUndefined();

  await next();
  await next();
  expect(await turnOf(booked.id)).toMatchObject({ state: 'waiting', now: 2, ahead: 2 });
  await expect(async () => {
    const line = await heard('turn_near');
    expect([line?.personId, line?.subject?.number, line?.target?.id]).toEqual([
      herself.id,
      5,
      booked.id,
    ]);
  }).toPass({ timeout: 60_000 });

  for (let i = 0; i < 3; i += 1) await next();
  const called = await turnOf(booked.id);
  expect(called).toMatchObject({ state: 'called', now: 5 });
  expect(called.calls).toHaveLength(1);
  await expect(async () => {
    const line = await heard('turn_called');
    expect(line?.subject?.destination).toBe(called.room);
  }).toPass({ timeout: 60_000 });
});

test('(2) she books for her daughter, whom the clinic has never seen', async () => {
  const child = await reem.call<AccountPerson>(201, 'POST', '/patient/persons', {
    commandId: commandId(),
    name: nameOf(DAUGHTER),
    sex: 'female',
    birthDate: DAUGHTER.birthDate,
    relation: 'child',
  });
  expect([child.minor, child.links.length]).toEqual([true, 0]);
  const booked = await bookNumber(child.id);
  expect([booked.person.id, booked.queue?.number]).toEqual([child.id, 6]);

  // A chart of her own, on her mother's phone, and her file is her mother's to read.
  const { items } = await reem.call<PersonList>(200, 'GET', '/patient/persons');
  const now = items.find((one) => one.id === child.id);
  expect(now?.appointments).toBe(1);
  expect(now?.links.map((one) => [one.file, one.why])).toEqual([['open', 'child']]);
  const hers = (await queue()).notArrived.at(-1)?.patient;
  expect(hers?.id).not.toBe(chart.id);
  expect(hers?.displayName).toContain(DAUGHTER.given);
});

test('(3) her husband sees her file by a code from her phone, until she ends it', async () => {
  const husband = new AppPhone();
  expect(await husband.signIn(HUSBAND_PHONE)).toBe('open');
  await husband.call(200, 'PUT', '/patient/persons/self', {
    name: nameOf(HUSBAND),
    sex: 'male',
    birthDate: HUSBAND.birthDate,
    expectVersion: 0,
  });
  const wife = await husband.call<AccountPerson>(201, 'POST', '/patient/persons', {
    commandId: commandId(),
    name: nameOf(REEM),
    sex: 'female',
    birthDate: REEM.birthDate,
    relation: 'spouse',
  });
  const path = `/patient/persons/${wife.id}/consent`;
  const { code } = await reem.call<ConsentCode>(201, 'POST', '/patient/consents/codes', {
    commandId: commandId(),
  });
  const wrong = code === '000000' ? '000001' : '000000';
  await husband.call(409, 'POST', path, { commandId: commandId(), code: wrong });
  const opened = await husband.call<AccountPerson>(200, 'POST', path, {
    commandId: commandId(),
    code,
  });
  expect(opened.links.map((one) => [one.file, one.why])).toEqual([['open', 'consent']]);

  const { items } = await reem.call<FileViewerList>(200, 'GET', '/patient/consents');
  expect(items.map((one) => [one.relation, one.way])).toEqual([['spouse', 'own_phone']]);
  const left = await reem.call<FileViewerList>(
    200,
    'POST',
    `/patient/consents/${items[0]?.id ?? ''}/end`,
    { commandId: commandId() },
  );
  expect(left.items).toEqual([]);
  const after = await husband.call<PersonList>(200, 'GET', '/patient/persons');
  const now = after.items.find((one) => one.id === wife.id);
  expect(now?.links.map((one) => [one.file, one.why])).toEqual([['closed', null]]);
});
