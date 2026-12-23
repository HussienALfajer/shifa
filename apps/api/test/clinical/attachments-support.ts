// Helpers of the A-07-09 tests: a file sent and attached to a chart, the gallery's routes checked
// against their contracts, and what the clinic keeps of an attachment read as the superuser.
import { randomUUID } from 'node:crypto';
import { AttachContext, AttachmentList, AttachmentSummary, FileLink } from '@shifa/contracts';
import { attachment, visit } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { committed, pdf, png } from '../files/support.ts';
import { type DayWorld, get, post } from '../queue/support.ts';
import { patch } from '../scheduling/support.ts';

const db = () => superuserDb(workerDatabaseName());
type Body = Record<string, unknown>;
const one = (id: string, rest = '') => `/clinical/attachments/${id}${rest}`;

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}
export const attached = (res: LightMyRequestResponse) => AttachmentSummary.parse(ok(res));
export const gallery = (res: LightMyRequestResponse) => AttachmentList.parse(ok(res));
export const context = (res: LightMyRequestResponse) => AttachContext.parse(ok(res));
export const linked = (res: LightMyRequestResponse) => FileLink.parse(ok(res));

export const contextOf = (w: DayWorld, cookie: string, patientId: string) =>
  get(w.world.app, `/clinical/patients/${patientId}/attach-context`, cookie);
export const galleryOf = (w: DayWorld, cookie: string, patientId: string, query = '') =>
  get(w.world.app, `/clinical/patients/${patientId}/attachments${query}`, cookie);

/** A committed file of the member's, for the chart: an image, or a PDF of three pages. */
export async function fileFor(
  w: DayWorld,
  cookie: string,
  patientId: string,
  kind: 'image' | 'pdf' = 'image',
): Promise<string> {
  const file =
    kind === 'pdf'
      ? { bytes: pdf(3), mime: 'application/pdf', fileName: 'تقرير.pdf' }
      : { bytes: await png(), mime: 'image/png', fileName: 'ورقة.png' };
  return (await committed(w.world.app, cookie, { ...file, patientId })).fileId;
}

export const attachOf = (w: DayWorld, cookie: string, patientId: string, body: Body) =>
  post(
    w.world.app,
    `/clinical/patients/${patientId}/attachments`,
    { commandId: randomUUID(), type: 'lab_result', paperDate: '2026-12-01', ...body },
    cookie,
  );

/** Sends a file and attaches it, to no visit unless `body` names one. */
export async function attachNow(w: DayWorld, cookie: string, patientId: string, body: Body = {}) {
  const fileId = await fileFor(w, cookie, patientId);
  return attached(await attachOf(w, cookie, patientId, { fileId, visitId: null, ...body }));
}

export const changeOf = (w: DayWorld, cookie: string, id: string, body: Body) =>
  patch(w.world.app, one(id), body, cookie);
export const hideOf = (w: DayWorld, cookie: string, id: string, body: Body = {}) =>
  post(w.world.app, one(id, '/hide'), { reason: 'duplicate', ...body }, cookie);
export const restoreOf = (w: DayWorld, cookie: string, id: string) =>
  post(w.world.app, one(id, '/restore'), undefined, cookie);
export const linkOf = (w: DayWorld, cookie: string, id: string) =>
  post(w.world.app, one(id, '/link'), undefined, cookie);
export const thumbnailOf = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, one(id, '/thumbnail'), cookie);

export async function kept(id: string) {
  const [row] = await db().select().from(attachment).where(eq(attachment.id, id));
  return row;
}

/** Attached `hours` earlier than it was (the world's clock stands still). */
export const attachedEarlier = (id: string, hours: number) =>
  db()
    .update(attachment)
    .set({ uploadedAt: sql`${attachment.uploadedAt} - ${`${String(hours)} hours`}::interval` })
    .where(eq(attachment.id, id));

export const visitCount = (patientId: string) => db().$count(visit, eq(visit.patientId, patientId));
