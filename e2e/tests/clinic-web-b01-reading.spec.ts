// Slice B-01-07: the mouth is read, written into the note, explained, printed and sent, against the built
// API and a real database (spec B-01b as seen on screen). The forty-first seeded clinic holds the
// dental world of seed-teeth.ts and one more patient, Salma, whose tooth 36 has a past of three signed visits.
// (1) the filter, and an old day that is only read; (2) the history of tooth 36 across four visits,
// with a photo of today; (3) the note's lines beside what was typed, only what is new after that, a line
// that no longer holds, and signing that adds what is missing; (4) the mouth explained from the choice to the
// summary, which writes nothing; (5) printed; (6) sent as the preview showed it, read on the phone, changed
// by a later visit, sent again and taken back; (7) a phone's width. In order. Every screen looked
// at is axe clean in light and dark. The flat mouth is pressed: it draws at once.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type {
  AccountPerson,
  ChartLink,
  FoundChartList,
  Mouth,
  PaperDetail,
  PaperList,
  PatientChart,
  TotpEnrolStart,
  Visit,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { linkPlatform } from '../scripts/seed-a11.ts';
import { type DentalWorld, seedTeeth, teethOf } from '../scripts/seed-teeth.ts';
import { AppPhone, commandId } from '../support/app.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { drawPicture } from '../support/papers.ts';
import { teethInThePast } from '../support/past.ts';
import { catchPrints, expectPrints } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الشرح';
const TYPED = 'اللثة سليمة، ولا ألم اليوم.';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1366, height: 900 },
};
const random = createRandom(2027_07_02);
const SALMA = {
  ...generatePersonName(random, { sex: 'female', adult: true, region: 'aleppo' }),
  birthDate: '1990-05-14',
};
const PHONE = generatePhone(random, 'SY');

const contexts: BrowserContext[] = [];
let world: DentalWorld;
let dentist: Page;
let salma: PatientChart;
/** Salma's fourth visit, today's. */
let visitId: string;
const app = new AppPhone();

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

const tooth = (n: number) => dentist.locator(`[data-tooth="${String(n)}"]`).first();
const teeth = () => dentist.getByTestId('teeth');
const bar = () => dentist.getByTestId('visit-bar');
const dialog = () => dentist.locator('[role="alertdialog"][data-open], [role="dialog"][data-open]');
const room = () => dentist.getByTestId('told-room');
const show = (name: string) =>
  dentist
    .getByRole('radiogroup', { name: 'ما يظهر على الرسم' })
    .getByText(name, { exact: true })
    .click();
const readVisit = (id: string) => expectCall<Visit>(dentist, 200, 'GET', `/clinical/visits/${id}`);
const mouthOf = (patientId: string) =>
  expectCall<Mouth>(dentist, 200, 'GET', `/clinical/patients/${patientId}/teeth`);

async function open(id: string) {
  await dentist.goto(`${urls().clinic}/visits/${id}`);
  // A signed visit opens on its note.
  await dentist.getByRole('tab', { name: 'الأسنان' }).click();
  await expect(teeth()).toBeVisible();
  await expect(tooth(11)).toBeVisible();
}
const startVisit = async () =>
  (
    await expectCall<Visit>(dentist, 200, 'POST', '/clinical/visits', {
      commandId: crypto.randomUUID(),
      patientId: salma.id,
      branchId: world.branchId,
      visitTypeId: world.typeId,
    })
  ).id;
async function sign(id: string) {
  const read = await readVisit(id);
  await expectCall(dentist, 200, 'POST', `/clinical/visits/${id}/sign`, {
    expectVersion: read.version,
    expectServices: read.servicesVersion,
  });
}
/** A visit of an earlier day: recorded and signed now, then moved there. */
async function visitOn(date: string, record: (t: Awaited<ReturnType<typeof teethOf>>) => unknown) {
  const id = await startVisit();
  await record(await teethOf(dentist, salma.id, id));
  await sign(id);
  await teethInThePast(id, date);
}

test.beforeAll(async ({ browser }) => {
  const page = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    context.setDefaultTimeout(30_000);
    await context.addInitScript(() => {
      if (localStorage.getItem('shifa.mouth.drawing') === null)
        localStorage.setItem('shifa.mouth.drawing', 'flat');
    });
    return context.newPage();
  };
  const clinic = seeded().clinics[40];
  if (!clinic) throw new Error('the forty-first seeded clinic is missing');
  const [owner, admin] = [await page(), await page()];
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().explainAdmin.token, PASSWORD);
  await enrol(admin);
  await linkPlatform(admin);
  world = await seedTeeth({
    owner,
    admin,
    clinicId: clinic.tenantId,
    seed: 2027_07_01,
    join: async (member) => {
      const own = await page();
      await own.goto(`${urls().clinic}/sign-in`);
      const session = await consumeSetupLink(own, new URL(member.link).hash.slice(1), PASSWORD);
      if (session.mfaRequired && session.mfa !== 'verified') await enrol(own);
      return own;
    },
  });
  dentist = world.dentistPage;
  salma = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: SALMA.given,
    fatherName: SALMA.father,
    familyName: SALMA.family,
    contactPhone: PHONE,
    sex: 'female',
    birthDate: SALMA.birthDate,
    acknowledgedCandidateIds: [],
  });
  await visitOn('2024-06-19', (t) => t.add('caries', 36, { surfaces: ['O'] }));
  const [decay] = (await mouthOf(salma.id)).records;
  await visitOn('2024-07-03', (t) =>
    t.add('filling', 36, {
      surfaces: ['O'],
      status: 'done_here',
      detail: 'composite',
      ends: [decay?.id],
    }),
  );
  await visitOn('2025-02-11', (t) => t.add('fracture', 36));
  visitId = await startVisit();
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the filter tells apart what is there and the plan; an old day is only read', async () => {
  await open(world.records.visitId);
  await show('الخطة');
  await expect(tooth(46)).toHaveAccessibleName(/تاج/);
  await expect(tooth(23)).not.toHaveAccessibleName(/نخر/);
  await look(dentist, 'b01-filter-plan');
  await show('الكل');

  await open(visitId);
  await dentist.getByRole('button', { name: 'المخطط في تاريخ سابق' }).click();
  await look(dentist, 'b01-old-day-choice');
  await dialog()
    .getByRole('button', { name: /19\/06\/2024/ })
    .click();
  await expect(dentist.getByTestId('day-bar')).toContainText('19/06/2024');
  await tooth(36).click();
  await expect(tooth(36)).toHaveAccessibleName(/نخر/);
  await expect(tooth(36)).not.toHaveAccessibleName(/حشوة/);
  await expect(dentist.locator('[data-slot="item-picker"]')).toHaveCount(0);
  await look(dentist, 'b01-old-day');
  await dentist.getByRole('button', { name: 'عد إلى اليوم' }).first().click();
  await expect(tooth(36)).toHaveAccessibleName(/حشوة/);
});

test('(2) the history of tooth 36 across four visits, with today’s photo of it', async () => {
  await tooth(36).click();
  await dentist
    .locator('[data-slot="item-picker"]')
    .getByText('معالجة لبّية', { exact: true })
    .click();
  await expect(dentist.getByTestId('teeth-state')).toHaveAttribute('data-state', 'saved');

  await dentist.getByRole('button', { name: 'أضف صورة', exact: true }).click();
  await dialog()
    .locator('input[type="file"]')
    .first()
    .setInputFiles(await drawPicture(dentist, 'film.jpg', '#5b7f95'));
  await look(dentist, 'b01-photo');
  await dialog().getByRole('button', { name: 'أضف الصورة' }).click();
  await expect(dialog()).toHaveCount(0);

  await dentist.getByRole('button', { name: 'تاريخ السن', exact: true }).click();
  const history = dentist.getByTestId('tooth-history');
  await expect(
    history.getByRole('heading', { level: 3 }).filter({ hasText: /\d{4}$/ }),
  ).toHaveCount(4);
  for (const day of ['19/06/2024', '03/07/2024', '11/02/2025'])
    await expect(history).toContainText(day);
  for (const word of ['نخر', 'حشوة', 'كسر', 'معالجة لبّية', 'صورة شعاعية'])
    await expect(history).toContainText(word);
  await expect(history.locator('img').first()).toBeVisible({ timeout: 20_000 });
  await look(dentist, 'b01-tooth-history');
  await dentist.keyboard.press('Escape');
  await expect(history).toHaveCount(0);
});

test('(3) the note: lines beside what was typed, what is new, and signing adds what is missing', async () => {
  await dentist.getByRole('tab', { name: 'الملاحظة' }).click();
  const field = dentist.getByRole('textbox', { name: 'الفحص' });
  await field.fill(TYPED);
  await dentist.getByRole('button', { name: 'أضف سجلات الأسنان (1)' }).click();
  await expect(dentist.getByTestId('note-lines')).toContainText('السن 36: علاج سابق: معالجة لبّية');
  await look(dentist, 'b01-note-lines');
  await dialog().getByRole('button', { name: 'أضف إلى الملاحظة' }).click();
  await expect(field).toHaveValue(new RegExp(`^${TYPED}\nالسن 36: علاج سابق: معالجة لبّية`));
  await expect(dentist.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', {
    timeout: 15_000,
  });
  expect((await readVisit(visitId)).dentalInNote).toHaveLength(1);

  // A plan, and the record of the note taken off: the first is new, the second no longer holds.
  await dentist.getByRole('tab', { name: 'الأسنان' }).click();
  await tooth(36).click();
  await dentist.getByRole('button', { name: 'حذف معالجة لبّية' }).click();
  await dentist
    .getByRole('radiogroup', { name: 'ماذا تسجّل' })
    .getByText('علاج مخطط له', { exact: true })
    .click();
  await dentist.locator('[data-slot="item-picker"]').getByText('تاج', { exact: true }).click();
  await expect(dentist.getByTestId('teeth-state')).toHaveAttribute('data-state', 'saved');
  await dentist.getByRole('tab', { name: 'الملاحظة' }).click();
  await expect(dentist.getByTestId('note-stale')).toContainText('السن 36');
  await look(dentist, 'b01-note-stale');
  await field.fill(TYPED);
  await expect(dentist.getByTestId('note-stale')).toHaveCount(0);

  await bar().getByRole('button', { name: 'توقيع' }).click();
  await expect(dialog()).toContainText('سجلات لم تُضف إلى الملاحظة: 1');
  await look(dentist, 'b01-sign-with');
  await dialog().getByRole('button', { name: 'أضفها ووقّع' }).click();
  await expect(dentist.getByTestId('visit')).toHaveAttribute('data-state', 'signed');
  const { sections } = await readVisit(visitId);
  expect(sections.find((s) => s.linkId === 'examination')?.text).toMatch(
    new RegExp(`^${TYPED}\nالسن 36: الخطة تاج`),
  );
});

test('(4) the mouth is explained from the choice to the summary, and nothing is written', async () => {
  await open(world.records.visitId);
  const before = await mouthOf(world.records.chart.id);
  await dentist.getByRole('button', { name: 'شرح للمريض' }).click();
  await look(dentist, 'b01-told-choice');
  await dialog()
    .getByRole('button', { name: /^(ابدأ|اعرض)/ })
    .click();
  await expect(room()).toBeVisible();
  // Nothing of the clinic: no name of the patient, no price, no note.
  for (const words of [world.records.chart.givenName, 'ل.س', 'حساس للبارد'])
    await expect(room()).not.toContainText(words);
  await look(dentist, 'b01-told-whole');
  for (let i = 0; i < 12 && !(await dentist.getByTestId('told-summary').isVisible()); i++) {
    if (i === 1) await look(dentist, 'b01-told-tooth');
    await room()
      .getByRole('button', { name: /^(التالي|ابدأ الشرح|انتهى)$/ })
      .first()
      .click();
  }
  await expect(dentist.getByTestId('told-summary')).toBeVisible();
  await look(dentist, 'b01-told-summary');
  await dentist.keyboard.press('Escape');
  await expect(room()).toHaveCount(0);
  await expect(teeth()).toBeVisible();
  const after = await mouthOf(world.records.chart.id);
  expect(after.records).toEqual(before.records);
  expect(after.versions).toEqual(before.versions);
});

test('(5) the page is seen in colour and in grey, issued with a number, and printed again', async () => {
  await catchPrints(dentist);
  await open(visitId);
  await teeth().getByRole('button', { name: 'طباعة' }).click();
  await expect(dialog().locator('iframe').first()).toBeVisible();
  await look(dentist, 'b01-print');
  await dialog().getByText('أبيض وأسود', { exact: true }).click();
  await look(dentist, 'b01-print-grey');
  await dialog().getByRole('button', { name: 'أصدر واطبع' }).click();
  await expectPrints(dentist, 1);
  await dialog().getByRole('button', { name: 'اطبع نسخة أخرى' }).click();
  await expectPrints(dentist, 2);
});

test('(6) sent as the preview showed it, read, changed, sent again and taken back', async () => {
  expect(await app.signIn(PHONE)).toBe('open');
  const self = await app.call<AccountPerson>(200, 'PUT', '/patient/persons/self', {
    name: { given: SALMA.given, father: SALMA.father, family: SALMA.family },
    sex: 'female',
    birthDate: SALMA.birthDate,
    expectVersion: 0,
  });
  const found = await app.call<FoundChartList>(200, 'GET', '/patient/charts/found');
  await app.call<ChartLink>(200, 'POST', `/patient/charts/found/${found.items[0]?.id ?? ''}/link`, {
    commandId: commandId(),
    personId: self.id,
    birthYear: 1990,
  });
  const papers = async () =>
    (await app.call<PaperList>(200, 'GET', '/patient/papers')).items.filter(
      (p) => p.kind === 'teeth',
    );

  await open(visitId);
  await bar().getByRole('button', { name: 'أرسل المخطط إلى المريض' }).click();
  const shown = dentist.getByTestId('patient-mouth');
  await expect(shown).toContainText('مخطط أسناني');
  await expect(shown.locator('.patient-jaw[data-ready]')).toHaveCount(2);
  await shown.locator('[data-tooth="36"]').click();
  await expect(shown.locator('[aria-live]')).toContainText('السن 36');
  await look(dentist, 'b01-send-preview');
  expect(await papers()).toEqual([]);
  await dialog().getByRole('button', { name: 'أرسله إلى المريض' }).click();
  await expect(dialog()).toHaveCount(0);
  await expect(bar()).toContainText('أُرسل المخطط إلى المريض');
  const [paper] = await papers();
  if (!paper) throw new Error('the mouth did not reach the phone');
  const { mouth } = await app.call<PaperDetail>(200, 'GET', `/patient/papers/${paper.id}`);
  expect(mouth?.teeth.find((t) => t.tooth === 36)?.plan).toEqual(['تاج']);
  // What the note says stays in the clinic.
  expect(app.heard(TYPED)).toBe(false);

  const later = await startVisit();
  await (await teethOf(dentist, salma.id, later)).add('caries', 26, { surfaces: ['O'] });
  await sign(later);
  await open(later);
  await dentist.getByRole('tab', { name: 'الملاحظة' }).click();
  const card = dentist.getByTestId('release-teeth');
  await expect(card).toContainText('فُتح');
  await expect(dentist.getByTestId('teeth-changes')).toContainText('السن 26');
  await look(dentist, 'b01-send-changed');
  await card.getByRole('button', { name: /^أرسله? .*من جديد/ }).click();
  await dialog().getByRole('button', { name: 'أرسله إلى المريض' }).click();
  await expect(dentist.getByTestId('teeth-changes')).toHaveCount(0);
  await expect(card).toContainText('نسخة سابقة');
  await expect(card).toContainText('لم تُفتح هذه بعد');
  await card.getByRole('button', { name: 'اسحبه' }).click();
  await look(dentist, 'b01-send-withdraw');
  await dialog().getByRole('button', { name: 'اسحبه' }).click();
  await expect(card).toContainText('مسحوب');
  expect(await papers()).toEqual([]);
});

test('(7) at a phone’s width: the tooth’s history, the explanation and what the patient sees', async () => {
  await dentist.setViewportSize({ width: 390, height: 844 });
  await open(world.records.visitId);
  await look(dentist, 'b01-reading-phone');
  await dentist.getByRole('button', { name: 'شرح للمريض' }).click();
  await look(dentist, 'b01-told-choice-phone');
  await dialog()
    .getByRole('button', { name: /^(ابدأ|اعرض)/ })
    .click();
  await expect(room()).toBeVisible();
  await look(dentist, 'b01-told-phone');
  await dentist.keyboard.press('Escape');
  await expect(room()).toHaveCount(0);
});
