// Helpers of the consents' tests (slice B-02-09): the clinic of the plans' tests with a text of its own,
// consents written through the API with answers checked against their contracts, a tablet of its own for
// the patient, and the rows behind them read as the superuser.
import { randomUUID } from 'node:crypto';
import {
  Consent,
  type ConsentKind,
  ConsentKindTexts,
  ConsentPage,
  ConsentSigned,
  ConsentTexts,
  DeviceReturned,
  PatientConsents,
} from '@shifa/contracts';
import { dentalConsent, dentalDoneConsent, membership, session, user } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { attachNow } from '../clinical/attachments-support.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { put } from '../entitlements/support.ts';
import { PASSWORD, sessionCookie, signIn } from '../identity/support.ts';
import { DAY, type DayWorld, get, type Member, post } from '../queue/support.ts';
import { type Body, mouthWith, type PlanWorld, planned } from './support.ts';

export const db = () => superuserDb(workerDatabaseName());

export const TEXT = {
  title: 'موافقة على قلع سن',
  parts: {
    what: 'نخدّر المكان ثم نقلع السن.',
    benefits: 'يزول الألم والالتهاب.',
    risks: 'نزف بسيط\nتورّم لأيام',
    alternatives: 'سحب العصب إن أمكن.',
    without: 'قد ينتشر الالتهاب.',
  },
  statement: 'قرأت هذا النص وفهمته، وأوافق على القلع.',
};
export const textsRaw = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/clinical/consent-texts', cookie);
export const textsOf = async (w: DayWorld, cookie: string) =>
  ConsentTexts.parse(okBody(await textsRaw(w, cookie)));
export const saveTextRaw = (
  w: DayWorld,
  cookie: string,
  kind: ConsentKind,
  expectVersion: number,
  body: Body = {},
) =>
  put(
    w.world.app,
    `/clinical/consent-texts/${kind}`,
    { commandId: randomUUID(), expectVersion, ...TEXT, ...body },
    cookie,
  );
export const archiveTextRaw = (
  w: DayWorld,
  cookie: string,
  kind: ConsentKind,
  expectVersion: number,
) =>
  post(
    w.world.app,
    `/clinical/consent-texts/${kind}/archive`,
    { commandId: randomUUID(), expectVersion },
    cookie,
  );
export const kindTexts = (res: LightMyRequestResponse) => ConsentKindTexts.parse(okBody(res));

export const consentsRaw = (w: DayWorld, cookie: string, patientId: string) =>
  get(w.world.app, `/clinical/patients/${patientId}/consents`, cookie);
export const consentsOf = async (w: DayWorld, cookie: string, patientId: string) =>
  PatientConsents.parse(okBody(await consentsRaw(w, cookie, patientId)));

export const startRaw = (w: DayWorld, cookie: string, patientId: string, body: Body = {}) =>
  post(
    w.world.app,
    `/clinical/patients/${patientId}/consents`,
    {
      ...{ commandId: randomUUID(), planItemIds: [], recordIds: [], kind: 'extraction' },
      ...{ line: null, ...body },
    },
    cookie,
  );
export const consentIn = (res: LightMyRequestResponse) => Consent.parse(okBody(res));
export const started = async (...asked: Parameters<typeof startRaw>) =>
  consentIn(await startRaw(...asked));
/** A chart with a planned extraction, and a consent started for it by the clinic's dentist. */
export async function pulling(w: PlanWorld, tooth = 48, body: Body = {}) {
  const pull = planned('extracted', tooth);
  const patientId = await mouthWith(w, [pull]);
  const consent = await started(w, w.dentist.cookie, patientId, {
    recordIds: [pull.recordId],
    ...body,
  });
  return { patientId, recordId: pull.recordId, consent };
}

export const oneRaw = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, `/clinical/consents/${id}`, cookie);
export const consentNow = async (w: DayWorld, cookie: string, id: string) =>
  consentIn(await oneRaw(w, cookie, id));

const doneTo =
  (what: string, always: Body = {}) =>
  (w: DayWorld, cookie: string, consent: Pick<Consent, 'id' | 'version'>, body: Body = {}) =>
    post(
      w.world.app,
      `/clinical/consents/${consent.id}/${what}`,
      { commandId: randomUUID(), expectVersion: consent.version, ...always, ...body },
      cookie,
    );
export const handOverRaw = doneTo('hand-over');
export const paperRaw = doneTo('paper', { signedOn: DAY, signer: null });
export const refuseRaw = doneTo('refuse', {
  ...{ on: DAY, reason: null, signature: null, signer: null },
});
export const withdrawRaw = doneTo('withdraw', { on: DAY, reason: null });
export const cancelRaw = doneTo('cancel', { reason: 'بدأتها لمريض آخر' });
export const printRaw = (w: DayWorld, cookie: string, id: string) =>
  post(w.world.app, `/clinical/consents/${id}/print`, {}, cookie);

/** Signed on paper today, with a photo of it. */
export async function onPaper(w: DayWorld, cookie: string, consent: Consent, body: Body = {}) {
  const photo = await attachNow(w, cookie, consent.patientId);
  const sent = { attachmentId: photo.id, ...body };
  return { photo, consent: consentIn(await paperRaw(w, cookie, consent, sent)) };
}

/** The member signed in on another device: their own cookie stays as it is. */
export async function tabletOf(w: DayWorld, { membershipId }: Pick<Member, 'membershipId'>) {
  const [found] = await db()
    .select({ phone: user.phoneNumber })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(eq(membership.id, membershipId));
  if (!found?.phone) throw new Error('a member without a phone');
  const ip = `198.51.100.${String(1 + Math.floor(Math.random() * 250))}`;
  const res = await signIn(w.world.app, found.phone, PASSWORD, { ip });
  if (res.statusCode !== 200) throw new Error(`tablet: ${String(res.statusCode)} ${res.body}`);
  return sessionCookie(res);
}
/** Handed to the patient on `cookie`. */
export async function handedOver(w: DayWorld, cookie: string, consent: Consent) {
  const res = await handOverRaw(w, cookie, consent);
  if (res.statusCode !== 204) throw new Error(`hand over: ${String(res.statusCode)} ${res.body}`);
}

export const STROKES = { strokes: [{ points: [40, 90, 160, 40, 280, 120, 420, 60] }] };
export const pageRaw = (w: DayWorld, cookie: string) => get(w.world.app, '/consent-page', cookie);
export const pageOf = async (w: DayWorld, cookie: string) =>
  ConsentPage.parse(okBody(await pageRaw(w, cookie)));
export const signRaw = (w: DayWorld, cookie: string, body: Body = {}) =>
  post(
    w.world.app,
    '/consent-page/sign',
    {
      ...{ commandId: randomUUID(), name: 'سامر التجريبي', relation: null, whyNotPatient: null },
      ...{ signature: STROKES, ...body },
    },
    cookie,
  );
export const signedAs = (res: LightMyRequestResponse) => ConsentSigned.parse(okBody(res));
export const leaveRaw = (w: DayWorld, cookie: string) =>
  post(w.world.app, '/consent-page/leave', {}, cookie);
export const returnRaw = (w: DayWorld, cookie: string, password: string = PASSWORD) =>
  post(w.world.app, '/consent-page/return', { password }, cookie);
export const returned = (res: LightMyRequestResponse) => DeviceReturned.parse(okBody(res));

export const consentRow = async (id: string) => {
  const [row] = await db().select().from(dentalConsent).where(eq(dentalConsent.id, id));
  if (!row) throw new Error('no such consent');
  return row;
};
export const goneOnRows = (commandId: string) =>
  db().select().from(dentalDoneConsent).where(eq(dentalDoneConsent.commandId, commandId));
export const lockedSessions = (userId: string) =>
  db()
    .select({ id: session.id, withPatientId: session.withPatientId })
    .from(session)
    .where(eq(session.userId, userId));
export async function archived(w: DayWorld, id: string): Promise<void> {
  const { updatedAt } = okBody(await get(w.world.app, `/patients/${id}`, w.owner)) as {
    updatedAt: string;
  };
  const sent = { expectedUpdatedAt: updatedAt };
  okBody(await post(w.world.app, `/patients/${id}/archive`, sent, w.owner));
}
