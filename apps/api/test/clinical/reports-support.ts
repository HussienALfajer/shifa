// Helpers of the A-08-05 report tests: the report routes checked against their contracts, and the
// rows read as the superuser.
import { randomUUID } from 'node:crypto';
import { DocumentHead, ReportAddressees, ReportDraft, ReportPage } from '@shifa/contracts';
import { reportDraft } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { type DayWorld, get, post } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { okBody } from './drugs-support.ts';
import type { Body } from './prescriptions-support.ts';

export type Kind = 'sick_leave' | 'medical_report' | 'referral';

export const addReport = (w: DayWorld, cookie: string, patientId: string, body: Body) =>
  post(
    w.world.app,
    `/clinical/patients/${patientId}/reports`,
    { commandId: randomUUID(), ...body },
    cookie,
  );
export const report = (res: LightMyRequestResponse) => ReportDraft.parse(okBody(res));

const path = (id: string, part = '') => `/clinical/reports/${id}${part}`;
export const reportRaw = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, path(id), cookie);
export const reportOf = async (w: DayWorld, cookie: string, id: string) =>
  ReportPage.parse(okBody(await reportRaw(w, cookie, id)));

/** Fields by their linkId, as they are sent. */
export const fields = (answers: Readonly<Record<string, string>>) =>
  Object.entries(answers).map(([linkId, text]) => ({ linkId, text }));
/** A draft's fields by their linkId. */
export const said = ({ answers }: Pick<ReportDraft, 'answers'>) =>
  Object.fromEntries(answers.map((a) => [a.linkId, a.text]));

export const saveReport = (
  w: DayWorld,
  cookie: string,
  id: string,
  expectVersion: number,
  answers: Readonly<Record<string, string>>,
) => put(w.world.app, path(id), { expectVersion, answers: fields(answers) }, cookie);

export const discardReport = (w: DayWorld, cookie: string, id: string, expectVersion: number) =>
  w.world.app.app.inject({
    method: 'DELETE',
    url: path(id, `?expectVersion=${String(expectVersion)}`),
    headers: { cookie },
  });

export const issueReport = (
  w: DayWorld,
  cookie: string,
  id: string,
  expectVersion: number,
  body: Body = {},
) =>
  post(
    w.world.app,
    path(id, '/issue'),
    { commandId: randomUUID(), expectVersion, signing: 'hand', ...body },
    cookie,
  );
export const issuedReport = (res: LightMyRequestResponse) => DocumentHead.parse(okBody(res));

/** What each kind needs to be issued. */
export const ENOUGH: Readonly<Record<Kind, Readonly<Record<string, string>>>> = {
  sick_leave: { leave_start: '2026-12-30', leave_days: '5' },
  medical_report: { addressee: 'من يهمّه الأمر', history: 'سعال منذ أربعة أيام' },
  referral: { addressee: 'د. مثال', reason: 'تقييم سعال', allergies: 'لا حساسية معروفة.' },
};

/** A report of `kind` issued with these fields. */
export async function reportIssued(
  w: DayWorld,
  cookie: string,
  patientId: string,
  kind: Kind,
  { visitId, answers = ENOUGH[kind] }: { visitId?: string; answers?: Record<string, string> } = {},
) {
  const where = visitId === undefined ? {} : { visitId };
  const { id, version } = report(await addReport(w, cookie, patientId, { kind, ...where }));
  const next = report(await saveReport(w, cookie, id, version, answers));
  return issuedReport(await issueReport(w, cookie, id, next.version, seenIn(next)));
}

/** What a referral is issued over: the allergies its draft showed. */
export const seenIn = ({ kind, prefill }: ReportDraft): Body =>
  kind === 'referral'
    ? {
        seen: {
          state: prefill.allergyState,
          allergies: prefill.allergies.map(({ historyItemId, revision }) => ({
            historyItemId,
            revision,
          })),
        },
      }
    : {};

export const addressees = async (w: DayWorld, cookie: string, kind: Kind) =>
  ReportAddressees.parse(
    okBody(await get(w.world.app, `/me/report-addressees?kind=${kind}`, cookie)),
  ).items;

export const reportRows = (patientId: string) =>
  superuserDb(workerDatabaseName())
    .select()
    .from(reportDraft)
    .where(eq(reportDraft.patientId, patientId));
