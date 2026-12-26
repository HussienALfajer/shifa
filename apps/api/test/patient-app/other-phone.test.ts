// A link of the patient's own whose account has another number than the chart (ADR-0069; spec A-11b
// criteria 11, 65, 74): after an account came back by a paper on a new number, the other clinics' files
// are closed, and a reception opens its own only once the chart has that number too.
import { randomUUID } from 'node:crypto';
import { AccountRecovery, AccountRecoveryRead, AppLinks } from '@shifa/contracts';
import { chartLink } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { call } from '../messaging/support.ts';
import { candidatesOf, edit, registered } from '../patients/support.ts';
import {
  byWhatsApp,
  chartAt,
  closeDesks,
  here,
  holderOf,
  pass,
  showPaper,
  startDesks,
  there,
  w,
} from './signing-in.ts';
import { type App, db, LAILA, linkRows, ok, said } from './support.ts';

beforeAll(() => startDesks(2028_03_07), 180_000);
afterAll(closeDesks);

const cardAt = async (id: string, desk = there) => {
  const { card } = AppLinks.parse(ok(await call(w.app, 'GET', url(id), desk.cookie)));
  if (!card) throw new Error('no card');
  return card;
};
const url = (id: string) => `/patients/${id}/app-links`;
const consentRaw = async (id: string) => {
  const [item] = (await cardAt(id)).items;
  const body = {
    commandId: randomUUID(),
    present: true,
    agreed: true,
    expectVersion: item?.version,
  };
  return call(w.app, 'POST', `${url(id)}/${item?.id ?? ''}/consent`, there.cookie, body);
};
const fileThere = async (app: App) =>
  (await app.persons()).flatMap((p) => p.links).find((l) => l.clinic.id === there.clinic.clinicId)
    ?.file;

/** An account with its file at both desks. */
async function ownFile(before: App) {
  await chartAt(here, before.phone);
  const chart = await chartAt(there, before.phone);
  const me = await before.self();
  for (const found of await before.found()) await before.link(found, me.id, 1984);
  return chart;
}

/** An account with the file of its holder's child there. */
async function childsFile(before: App) {
  const sami = { ...LAILA, given: 'سامي' };
  const chart = await registered(w, there.cookie, {
    contactPhone: before.phone,
    givenName: sami.given,
    fatherName: sami.father,
    familyName: sami.family,
    birthDate: '2018-03-03',
    sex: 'male',
  });
  const child = await before.add('child', '2018-03-03', { name: sami });
  expect((await before.linkNamed(sami.given, child.id, 2018)).file).toBe('open');
  return chart;
}

/** An account with `file`, taken back on another number by the paper `here` read. */
async function cameBack(file: (before: App) => ReturnType<typeof ownFile> = ownFile) {
  const { app: before } = await holderOf();
  const chart = await file(before);
  await pass(2);
  const signing = await byWhatsApp(w.phone());
  await signing.read();
  const app = await signing.app();
  const asked = await app.call('POST', '/patient/account/recovery', { oldPhone: before.phone });
  const { id, code } = AccountRecovery.parse(asked);
  await showPaper(here, code);
  await pass(24);
  const url = `/patient/account/recovery/${id}`;
  app.browser.token = AccountRecoveryRead.parse(await app.call('GET', url)).token ?? undefined;
  expect(await fileThere(app)).toBe('closed');
  return { app, chart, accountId: before.accountId };
}

it('is not opened by a consent while the chart has another number, and the card says so', async () => {
  const { app, chart } = await cameBack();
  const card = await cardAt(chart.id);
  expect(card).toMatchObject({
    // No number to write into the chart: it may be somebody else's.
    provenPhone: null,
    items: [{ relation: 'self', why: null, otherPhone: true, phoneTail: app.phone.slice(-3) }],
  });
  expect(said(await consentRaw(chart.id))).toEqual([409, 'other_phone']);
  expect((await linkRows(chart.id))[0]).toMatchObject({ access: 'appointments', consentAt: null });
  expect(await fileThere(app)).toBe('closed');
});

it('the desk that read the paper keeps the file open, and is offered the new number', async () => {
  const { app, accountId } = await cameBack();
  const [link] = await db()
    .select({ chartId: chartLink.patientId })
    .from(chartLink)
    .where(and(eq(chartLink.accountId, accountId), eq(chartLink.why, 'holder')));
  expect(await cardAt(link?.chartId ?? '', here)).toMatchObject({
    provenPhone: app.phone,
    items: [{ why: 'holder', otherPhone: true, phoneChangedAt: null }],
  });
});

it('opens once the reception has given the chart that number', async () => {
  const { app, chart } = await cameBack();
  const added = { expectedUpdatedAt: chart.updatedAt, secondPhone: app.phone };
  ok(await edit(w, there.cookie, chart.id, added));
  expect((await cardAt(chart.id)).items).toMatchObject([{ otherPhone: false }]);
  ok(await consentRaw(chart.id));
  expect(await fileThere(app)).toBe('open');
});

it('a child’s file is held to the chart’s number as well', async () => {
  const { app, chart } = await cameBack(childsFile);
  expect((await cardAt(chart.id)).items).toMatchObject([
    { relation: 'child', why: null, otherPhone: true, phoneTail: app.phone.slice(-3) },
  ]);
  expect(said(await consentRaw(chart.id))).toEqual([409, 'other_phone']);
  expect((await linkRows(chart.id))[0]).toMatchObject({ access: 'appointments', consentAt: null });
  expect(await fileThere(app)).toBe('closed');
});

it('and opens to the parent whose new number reception wrote on the chart first', async () => {
  const { app, chart } = await cameBack(childsFile);
  const added = { expectedUpdatedAt: chart.updatedAt, secondPhone: app.phone };
  ok(await edit(w, there.cookie, chart.id, added));
  expect((await cardAt(chart.id)).items).toMatchObject([{ otherPhone: false }]);
  ok(await consentRaw(chart.id));
  expect((await linkRows(chart.id))[0]).toMatchObject({ access: 'file', why: 'child' });
  expect(await fileThere(app)).toBe('open');
});

it('opens after the number was replaced too,when the patient adds the file again', async () => {
  const { app, chart } = await cameBack();
  const corrected = { expectedUpdatedAt: chart.updatedAt, contactPhone: app.phone };
  // The other tests' charts have her name.
  const like = candidatesOf(await edit(w, there.cookie, chart.id, corrected));
  const acknowledgedCandidateIds = like.map((c) => c.card?.id ?? '');
  ok(await edit(w, there.cookie, chart.id, { ...corrected, acknowledgedCandidateIds }));
  const [me] = await app.persons();
  for (const found of await app.found()) await app.link(found, me?.id ?? '', 1984);
  // The refusal is remembered: the patient's own word does not open it.
  expect(await fileThere(app)).toBe('closed');
  ok(await consentRaw(chart.id));
  expect(await fileThere(app)).toBe('open');
});
