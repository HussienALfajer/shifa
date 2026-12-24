// Helpers of the A-08-03 tests: the prescription, template and document routes checked against their
// contracts, a visit without an appointment to write in, and the rows read as the superuser.
import { randomUUID } from 'node:crypto';
import {
  AcknowledgedLine,
  CancelledDocument,
  DocumentHead,
  DocumentView,
  ErrorEnvelope,
  MyRxTemplate,
  MyRxTemplates,
  Prescription,
  PrescriptionPage,
  PrescriptionPreview,
} from '@shifa/contracts';
import { clinicalDocument, prescription, prescriptionLine, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { registered } from '../patients/support.ts';
import { type DayWorld, get, type Member, post } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { okBody } from './drugs-support.ts';
import { openOf, visited } from './support.ts';

const db = () => superuserDb(workerDatabaseName());
export type Body = Record<string, unknown>;

export const AMOXICILLIN = 'amoxicillin-500-mg-capsule';
export const CEFIXIME = 'cefixime-400-mg-capsule';
export const PARACETAMOL = 'paracetamol-1-g-tablet';
export const WARFARIN = 'warfarin-5-mg-tablet';

/** One three times a day after food for five days. */
export const DOSE = {
  amount: '1',
  unit: 'tablet',
  frequency: { kind: 'perDay', value: 3 },
  asNeeded: false,
  timing: 'after',
  duration: { unit: 'day', count: 5 },
} as const;

export const line = (id: string, extra: Body = {}): Body & { id: string } => ({
  id: randomUUID(),
  drug: { source: 'platform', id },
  freeText: null,
  dose: DOSE,
  quantity: { value: null, computed: true },
  note: null,
  ...extra,
});
export const freeLine = (name: string, instruction = 'مرة عند النوم'): Body & { id: string } => ({
  id: randomUUID(),
  drug: null,
  freeText: { name, instruction },
  dose: null,
  quantity: null,
  note: null,
});

/** A new chart and a visit of `doctor`'s on it, without an appointment. */
export async function visitFor(w: DayWorld, doctor: Member, patientId?: string) {
  const chart = patientId ?? (await registered(w.world, w.owner)).id;
  const body = { patientId: chart, visitTypeId: w.typeId, branchId: w.clinic.branchId };
  return { patientId: chart, visitId: visited(await openOf(w, doctor.cookie, body)).id };
}

export const beginRaw = (w: DayWorld, cookie: string, visitId: string, commandId = randomUUID()) =>
  post(w.world.app, `/clinical/visits/${visitId}/prescriptions`, { commandId }, cookie);
export const begun = async (w: DayWorld, cookie: string, visitId: string) =>
  Prescription.parse(okBody(await beginRaw(w, cookie, visitId)));

const path = (id: string, part = '') => `/clinical/prescriptions/${id}${part}`;
export const pageRaw = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, path(id), cookie);
export const pageOf = async (w: DayWorld, cookie: string, id: string) =>
  PrescriptionPage.parse(okBody(await pageRaw(w, cookie, id)));

export const saveRaw = (
  w: DayWorld,
  cookie: string,
  id: string,
  expectVersion: number,
  lines: readonly Body[],
  extra: Body = {},
) =>
  put(
    w.world.app,
    path(id),
    {
      commandId: randomUUID(),
      deviceTime: w.clock.now().toISOString(),
      expectVersion,
      lines,
      advice: null,
      ...extra,
    },
    cookie,
  );
export const saved = (res: LightMyRequestResponse) => Prescription.parse(okBody(res));

export const discardRaw = (w: DayWorld, cookie: string, id: string, expectVersion: number) =>
  w.world.app.app.inject({
    method: 'DELETE',
    url: `${path(id)}?expectVersion=${String(expectVersion)}`,
    headers: { cookie },
  });

/** What the check says of a line now, as a screen sends it back with the reason. */
export async function seenOf(w: DayWorld, cookie: string, id: string, lineId: string) {
  const res = await pageRaw(w, cookie, id);
  if (res.statusCode !== 200) return { state: 'match', allergies: [] };
  const { lines } = PrescriptionPage.parse(okBody(res)).prescription;
  const safety = lines.find((l) => l.id === lineId)?.safety;
  const allergies = (safety?.allergies ?? []).map(({ historyItemId, revision }) => ({
    historyItemId,
    revision,
  }));
  return { state: safety?.state ?? 'match', allergies };
}

/** Without `seen` in `body`: what the check says at this moment. */
export const acknowledgeRaw = async (
  w: DayWorld,
  cookie: string,
  id: string,
  lineId: string,
  body: Body,
) =>
  put(
    w.world.app,
    path(id, `/lines/${lineId}/acknowledgement`),
    { seen: await seenOf(w, cookie, id, lineId), ...body },
    cookie,
  );
export const acknowledged = (res: LightMyRequestResponse) => AcknowledgedLine.parse(okBody(res));

export const previewRaw = (w: DayWorld, cookie: string, id: string, body: Body = {}) =>
  post(w.world.app, path(id, '/preview'), { signing: 'hand', diagnosis: false, ...body }, cookie);
export const previewed = (res: LightMyRequestResponse) => PrescriptionPreview.parse(okBody(res));

export const issueRaw = (
  w: DayWorld,
  cookie: string,
  id: string,
  expectVersion: number,
  body: Body = {},
) =>
  post(
    w.world.app,
    path(id, '/issue'),
    {
      commandId: randomUUID(),
      expectVersion,
      signing: 'hand',
      diagnosis: false,
      medicationLineIds: [],
      ...body,
    },
    cookie,
  );
export const issued = (res: LightMyRequestResponse) => DocumentHead.parse(okBody(res));

/** A draft of a visit with these lines. */
export async function draftOf(
  w: DayWorld,
  cookie: string,
  visitId: string,
  lines: readonly Body[],
  extra: Body = {},
) {
  const { id, version } = await begun(w, cookie, visitId);
  return saved(await saveRaw(w, cookie, id, version, lines, extra));
}

/** A prescription issued in a visit with these lines. */
export async function issuedOf(
  w: DayWorld,
  cookie: string,
  visitId: string,
  lines: readonly Body[],
  body: Body = {},
) {
  const { id, version } = await draftOf(w, cookie, visitId, lines);
  return issued(await issueRaw(w, cookie, id, version, body));
}

export const documentRaw = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, `/clinical/documents/${id}`, cookie);
export const documentOf = async (w: DayWorld, cookie: string, id: string) =>
  DocumentView.parse(okBody(await documentRaw(w, cookie, id)));

export const cancelRaw = (w: DayWorld, cookie: string, id: string, body: Body = {}) =>
  post(
    w.world.app,
    `/clinical/documents/${id}/cancel`,
    {
      commandId: randomUUID(),
      reasonKey: 'wrong_content',
      note: null,
      endMedications: false,
      replace: false,
      ...body,
    },
    cookie,
  );
export const cancelled = (res: LightMyRequestResponse) => CancelledDocument.parse(okBody(res));

export const lastRaw = (w: DayWorld, cookie: string, patientId: string) =>
  get(w.world.app, `/clinical/patients/${patientId}/last-prescription`, cookie);

const TEMPLATES = '/me/prescription-templates';
/** Lines without their ids, as a template keeps them. */
export const unnamed = (lines: readonly Body[]) =>
  lines.map((l) => Object.fromEntries(Object.entries(l).filter(([key]) => key !== 'id')));
export const addTemplate = (
  w: DayWorld,
  cookie: string,
  name: string,
  lines: readonly Body[],
  commandId = randomUUID(),
) => post(w.world.app, TEMPLATES, { commandId, name, lines: unnamed(lines) }, cookie);
export const template = (res: LightMyRequestResponse) => MyRxTemplate.parse(okBody(res));
export const templatesOf = async (w: DayWorld, cookie: string) =>
  MyRxTemplates.parse(okBody(await get(w.world.app, TEMPLATES, cookie)));
export const changeTemplate = (w: DayWorld, cookie: string, id: string, body: Body) =>
  put(w.world.app, `${TEMPLATES}/${id}`, body, cookie);
export const removeTemplate = (w: DayWorld, cookie: string, id: string, expectVersion: number) =>
  w.world.app.app.inject({
    method: 'DELETE',
    url: `${TEMPLATES}/${id}?expectVersion=${String(expectVersion)}`,
    headers: { cookie },
  });

/** The status, code and figures of a refusal. */
export function refused(res: LightMyRequestResponse) {
  const { error } = ErrorEnvelope.parse(res.json());
  return { status: res.statusCode, ...error, reason: error.details?.[0]?.reason };
}

export const documentRows = (tenantId: string) =>
  db()
    .select()
    .from(clinicalDocument)
    .where(eq(clinicalDocument.tenantId, tenantId))
    .orderBy(asc(clinicalDocument.sequence));
export const lineRows = (prescriptionId: string) =>
  db().select().from(prescriptionLine).where(eq(prescriptionLine.prescriptionId, prescriptionId));
export const prescriptionRow = async (id: string) =>
  (await db().select().from(prescription).where(eq(prescription.id, id)))[0];

/** The versions a visit's screens were told of. */
export async function rxSignals(tenantId: string, visitId: string): Promise<unknown[]> {
  const rows = await db()
    .select({ payload: realtimeOutbox.payload })
    .from(realtimeOutbox)
    .where(
      and(
        eq(realtimeOutbox.tenantId, tenantId),
        sql`${realtimeOutbox.payload} @> ${JSON.stringify({ kind: 'clinical.prescription', visitId })}::jsonb`,
      ),
    )
    .orderBy(asc(realtimeOutbox.id));
  return rows.map((r) => r.payload);
}
