// Slice A-12-06: a doctor's share on clinic web against the built API and a real database (spec A-12
// criteria 16–26 and 47 as seen on screen; drawings `A12Statements`, `A12MyStatement`). In the
// thirty-second seeded clinic, where a doctor of 40 percent collected 100 dollars last month, in
// order: (1) the owner opens the month, prints it and approves it; (2) pays part of it from their
// drawer, then the rest; (3) the doctor, on a phone, reads their own month and no page of the
// clinic's; (4) the drawer's closing says what went to the doctor. Every screen is axe clean in light
// and dark.
import { type Browser, devices, expect, type Page, test } from '@playwright/test';
import type {
  BranchList,
  Invoice,
  MemberAdded,
  PatientChart,
  PaymentResult,
  SessionView,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { joinedLastMonth, lastMonth, paidLastMonth } from '../support/past.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-الكشوف';
// A seed no other journey or seed script uses: equal seeds give equal phones (409 on consume).
const random = createRandom(2027_01_14);
const person = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });
const nameOf = (n: { given: string; family: string }) => `${n.given} ${n.family}`;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const CONTEXT = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
const DOCTOR = `د. ${nameOf(person('male'))}`;
const PATIENT = person('female');
let owner: Page;
let doctor: Page;

const now = () => ({ commandId: crypto.randomUUID(), deviceTime: new Date().toISOString() });

async function enrol(target: Page) {
  const start = await expectCall<TotpEnrolStart>(target, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(target, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** The doctor, invited by the owner, signed in on a phone; answers their member id. */
async function inviteDoctor(browser: Browser): Promise<string> {
  const added = await expectCall<MemberAdded>(owner, 201, 'POST', '/team/members', {
    name: DOCTOR,
    phone: generatePhone(random, 'SY'),
    roles: [{ role: 'doctor', branchId: null }],
  });
  const context = await browser.newContext({ ...CONTEXT, viewport: { width: 390, height: 844 } });
  doctor = await context.newPage();
  await doctor.goto(`${urls().clinic}/sign-in`);
  const token = new URL(added.link.url).hash.slice(1);
  const session: SessionView = await consumeSetupLink(doctor, token, PASSWORD);
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(doctor);
  return added.member.id;
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    ...CONTEXT,
    viewport: WIDE,
  });
  owner = await context.newPage();
  const clinic = seeded().clinics[31];
  if (!clinic) throw new Error('the thirty-second seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  const { active } = await expectCall<BranchList>(owner, 200, 'GET', '/branches');
  const [home] = active;
  if (!home) throw new Error('the clinic has no branch');
  await expectCall(owner, 200, 'POST', '/me/switch', {
    tenantId: clinic.tenantId,
    branchId: home.id,
  });
  const doctorMemberId = await inviteDoctor(browser);
  await joinedLastMonth(doctorMemberId);
  await expectCall(owner, 201, 'POST', '/billing/commission-rules', {
    memberId: doctorMemberId,
    pct: '40',
    effectiveFrom: `${lastMonth()}-01`,
    lab: 'off',
  });

  await registerDevice(owner, 'استقبال الكشوف');
  await expectCall(owner, 201, 'POST', '/billing/sessions', {
    branchId: home.id,
    float: [{ currency: 'USD', minor: '20000' }],
  });
  const service = await expectCall<{ id: string }>(owner, 201, 'POST', '/billing/services', {
    name: 'حشوة ضوئية',
    currency: 'USD',
    price: '10000',
  });
  const chart = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: PATIENT.given,
    familyName: PATIENT.family,
    contactPhone: generatePhone(random, 'SY'),
    sex: 'female',
    age: { value: 34, unit: 'years' },
  });
  const draft = await expectCall<Invoice>(owner, 201, 'POST', '/billing/invoices', {
    ...now(),
    patientId: chart.id,
    branchId: home.id,
    doctorMemberId,
  });
  const priced = await expectCall<Invoice>(owner, 200, 'PUT', `/billing/invoices/${draft.id}`, {
    expectVersion: draft.version,
    lines: [{ serviceId: service.id, quantity: 1 }],
  });
  await expectCall(owner, 200, 'POST', `/billing/invoices/${draft.id}/issue`, {
    ...now(),
    expectVersion: priced.version,
  });
  const paid = await expectCall<PaymentResult>(owner, 201, 'POST', '/billing/payments', {
    ...now(),
    kind: 'payment',
    invoiceIds: [draft.id],
    tenders: [{ currency: 'USD', amount: '10000' }],
    changeCurrencies: [],
    ratesSeen: [],
  });
  await paidLastMonth(draft.id, paid.receipt.id);
});

const WIDE = { width: 1440, height: 1000 };
/** The same screen on a tablet and on a phone too. */
async function lookEach(name: string) {
  await look(owner, name);
  await owner.setViewportSize({ width: 820, height: 1180 });
  await look(owner, `${name}-tablet`);
  await owner.setViewportSize({ width: 390, height: 844 });
  await look(owner, `${name}-phone`);
  await owner.setViewportSize(WIDE);
}

const badge = (page: Page, word: string) => page.getByRole('main').getByText(word, { exact: true });

test('(1) the owner opens the month, prints it and approves it', async () => {
  await owner.goto(`${urls().clinic}/reports`);
  await catchPrints(owner);
  // The strip of what needs attention, then the card: both lead there.
  const waiting = owner.getByRole('link', { name: 'كشف طبيب ينتظر الموافقة' });
  await expect(waiting).toHaveCount(2);
  await waiting.first().click();
  await expect(owner.getByRole('heading', { name: 'كشوف الأطباء', level: 1 })).toBeVisible();
  // The strip opens what waits for the approval (A-13-03); the month's figures are beside it.
  await expect(owner.getByRole('main').getByRole('listitem')).toContainText(DOCTOR);
  await owner.getByRole('radio', { name: 'حسب الشهر' }).click();
  const row = owner.getByTestId('statements').getByRole('listitem').filter({ hasText: DOCTOR });
  await expect(row).toContainText('100.00 دولار');
  await expect(row).toContainText('40.00 دولار');
  await expect(row).toContainText('جاهز للموافقة');
  await lookEach('a12-statements');
  await row.getByRole('link').click();
  await expect(owner.getByRole('heading', { name: DOCTOR, level: 1 })).toBeVisible();
  await expect(owner.getByTestId('lines')).toContainText(nameOf(PATIENT));
  await expect(owner.getByTestId('checks')).toContainText('يساوي ما في الكشوف');
  await lookEach('a12-statement-ready');
  await printed(owner, () => owner.getByRole('button', { name: 'اطبع' }).click());
  await owner.getByRole('button', { name: 'وافق على الكشف' }).click();
  const dialog = owner.getByRole('dialog', { name: 'الموافقة على الكشف' });
  await expect(dialog).toContainText('40.00 دولار');
  await look(owner, 'a12-approve');
  await dialog.getByRole('button', { name: 'وافق وأقفل الكشف' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(badge(owner, 'وافق عليه المالك')).toBeVisible();
});

test('(2) pays part of it from the drawer, then the rest', async () => {
  const pay = owner.getByRole('dialog', { name: 'تسجيل دفعة' });
  const amount = pay.getByRole('spinbutton', { name: 'المبلغ' });
  await owner.getByRole('button', { name: 'سجّل دفعة' }).click();
  await expect(amount).toHaveValue('40');
  await expect(pay.getByTestId('pay-says')).toContainText('يكتمل بها دفع الكشف');
  await lookEach('a12-pay');
  await amount.fill('15');
  await expect(pay.getByTestId('pay-says')).not.toContainText('يكتمل');
  await pay.getByRole('button', { name: 'سجّل الدفعة' }).click();
  await expect(pay).toHaveCount(0);
  await expect(badge(owner, 'دُفع بعضه')).toBeVisible();
  await expect(owner.getByTestId('ladder')).toContainText('25.00 دولار');
  await expect(owner.getByTestId('payouts')).toContainText('من الصندوق');
  await look(owner, 'a12-statement-partly');
  await owner.getByRole('button', { name: 'سجّل دفعة' }).click();
  await expect(amount).toHaveValue('25');
  await pay.getByRole('button', { name: 'سجّل الدفعة' }).click();
  await expect(pay).toHaveCount(0);
  await expect(badge(owner, 'مدفوع')).toBeVisible();
  await expect(owner.getByRole('button', { name: 'سجّل دفعة' })).toHaveCount(0);
});

test('(3) the doctor reads their own month, and no page of the clinic’s', async () => {
  await doctor.goto(`${urls().clinic}/reports/statements`);
  await expect(doctor).toHaveURL(/\/reports$/);
  await doctor.getByRole('link', { name: 'كشفي حصتك من كل شهر بعد موافقة المالك' }).click();
  const mine = doctor.getByTestId('mine').getByRole('listitem');
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText('40.00 دولار');
  await look(doctor, 'a12-mine-phone');
  await mine.getByRole('link').click();
  await expect(doctor.getByTestId('lines')).toContainText('حشوة ضوئية');
  await expect(doctor.getByRole('button', { name: /وافق|سجّل/ })).toHaveCount(0);
  await look(doctor, 'a12-my-statement-phone');
});

test('(4) the drawer says what went to the doctor', async () => {
  await owner.goto(`${urls().clinic}/billing/drawer`);
  await expect(owner.getByRole('main')).toContainText('حصة طبيب');
});
