// The chart rows of one clinic (spec A-03 criteria 1–3, 12, 32), read and written in the
// transaction TenantDb opened for the guard's scope. This module is the only writer of `patient`
// and `patient_file_counter` (A-03-03 adds the name tokens to the same write path; A-03-04 the
// family and treating doctors to the summary; A-03-07 "my patients only" to every lookup and
// `allowed` to the summary).
import { createHmac } from 'node:crypto';
import type { PatientAllowed, PatientChart, StaleChange } from '@shifa/contracts';
import { patientDisplayName } from '@shifa/contracts';
import { branch, membership, patient, patientFileCounter, type Tx } from '@shifa/db';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { treatingDoctorsOf } from './doctors.ts';
import { familyOf } from './family.ts';
import { loadFields } from './fields/field-store.ts';
import { chartFieldsOf } from './fields/field-values.ts';
import { chartNoShows } from './no-shows.ts';
import { madeOnline, similarCharts } from './online-charts.ts';
import { type Viewer, viewerOf, visibleChart, visibleIds } from './visibility.ts';

export type ChartRow = typeof patient.$inferSelect;

/**
 * The chart `viewer` may see (A-03-07: a chart hidden by "my patients only" is not found, so every
 * route that loads one answers 404 as for no chart, and a stale write learns nothing).
 */
export async function findChart(
  tx: Tx,
  id: string,
  viewer: Viewer,
  { lock = false } = {},
): Promise<ChartRow | undefined> {
  const query = tx
    .select()
    .from(patient)
    .where(and(eq(patient.id, id), visibleChart(viewer)));
  const [row] = lock ? await query.for('update') : await query;
  return row;
}

/**
 * The clinic's next file number (criterion 2): the counter row is created at 1 or moved on by one,
 * and stays locked until the registration commits; a rolled-back registration gives it back.
 */
export async function takeFileNumber(tx: Tx, tenantId: string): Promise<number> {
  const [row] = await tx
    .insert(patientFileCounter)
    .values({ tenantId, next: 2 })
    .onConflictDoUpdate({
      target: patientFileCounter.tenantId,
      set: { next: sql`${patientFileCounter.next} + 1`, updatedAt: sql`now()` },
    })
    .returning({ next: patientFileCounter.next });
  if (!row) throw new Error('file number not taken');
  return row.next - 1;
}

/** The session's branch, or the clinic's only active branch; null when it has several. */
export async function registeringBranch(
  tx: Tx,
  sessionBranch: string | null,
): Promise<string | null> {
  if (sessionBranch !== null) return sessionBranch;
  const rows = await tx
    .select({ id: branch.id })
    .from(branch)
    .where(isNull(branch.archivedAt))
    .limit(2);
  return rows.length === 1 ? (rows[0]?.id ?? null) : null;
}

/**
 * HMAC-SHA256 under the server's chart key (identity's ChartHashKey; A-05-08, criterion 28) of the
 * registration as parsed, keys sorted (and the keys of `fields`, A-03-06): the same body hashes
 * the same, whatever order a retry sends its field keys in, and a dump cannot test guesses.
 */
export function requestHash(key: Buffer, input: Readonly<Record<string, unknown>>): string {
  const sorted = (value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.keys(value)
          .sort()
          .map((key) => [key, (value as Record<string, unknown>)[key]])
      : value;
  const entries = Object.keys(input)
    .sort()
    .filter((key) => input[key] !== undefined)
    .map((key) => [key, key === 'fields' ? sorted(input[key]) : input[key]]);
  return createHmac('sha256', key).update(JSON.stringify(entries)).digest('hex');
}

/** The keyed hash an account's links and tries know its proven number by (A-11b-04). */
export const linkPhoneKey = (key: Buffer, phoneE164: string): string =>
  createHmac('sha256', key).update(`link-phone:${phoneE164}`).digest('hex');

/** A timestamp after `previous` (ms precision, as the answer shows it), so `stale` sees every save. */
export function nextStamp(now: Date, previous?: Date): Date {
  const at = Math.floor(now.getTime());
  return new Date(previous && at <= previous.getTime() ? previous.getTime() + 1 : at);
}

/** Members' names as the clinic typed them, by user id (absent: not a member here). */
export async function namesOf(tx: Tx, userIds: readonly string[]): Promise<Map<string, string>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ userId: membership.userId, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.userId, ids));
  return new Map(rows.flatMap((r) => (r.userId ? [[r.userId, r.name] as const] : [])));
}

/** Who saved the chart last and when (409 `stale`). */
export async function staleChange(
  tx: Tx,
  row: Pick<ChartRow, 'updatedAt' | 'updatedBy'>,
): Promise<StaleChange> {
  const names = await namesOf(tx, [row.updatedBy]);
  return {
    updatedAt: row.updatedAt.toISOString(),
    updatedByName: names.get(row.updatedBy) ?? null,
  };
}

export async function staleError(tx: Tx, row: ChartRow): Promise<ApiError> {
  return ApiError.stale(await staleChange(tx, row));
}

/**
 * What the member may do with charts (A-03-07): their roles in the scope, the keys behind the
 * summary's `allowed`, and the support grant they read under (null outside a support session).
 */
export interface MemberAccess {
  roles: readonly string[];
  holds: { manage: boolean; archive: boolean; merge: boolean; readLog: boolean; requests: boolean };
  grantId: string | null;
}

/** Who reads a summary: the member, what they see, and the clock's now (A-03-06, A-03-07). */
export interface ChartReader {
  roles: readonly string[];
  now: Date;
  access: MemberAccess;
  viewer: Viewer;
}

/** The reader of a request's answers, in `tx` (what "my patients only" lets them see). */
export async function readerIn(
  tx: Tx,
  scope: { tenantId: string; userId: string },
  access: MemberAccess,
  now: Date,
): Promise<ChartReader> {
  const viewer = await viewerOf(tx, scope.tenantId, scope.userId, access.roles);
  return { roles: access.roles, now, access, viewer };
}

/** Criterion 23: the actions this chart's state, the member and the session allow. */
export function allowedOf(row: Pick<ChartRow, 'state'>, access: MemberAccess): PatientAllowed {
  // A merged chart only leads to the kept one: every action false (A-03-08, contract "Merged").
  if (row.state === 'merged') {
    return { edit: false, archive: false, restore: false, merge: false, readLog: false };
  }
  const writes = access.grantId === null;
  const active = row.state === 'active' && writes;
  return {
    edit: active && access.holds.manage,
    archive: active && access.holds.archive,
    restore: writes && row.state === 'archived' && access.holds.archive,
    merge: active && access.holds.merge,
    readLog: access.holds.readLog,
  };
}

/** A merge chain is followed at most this far (as search and the recent list do). */
const MERGE_HOPS = 5;

/**
 * The chart a merged chart leads to at the end of its chain (A-03-08 review N4: A into B, then B
 * into C leads to C), if `viewer` may see it (A-03-07 security review I1); null otherwise.
 */
async function leadsTo(
  tx: Tx,
  row: ChartRow,
  viewer: Viewer,
): Promise<{ id: string; fileNumber: number } | null> {
  let next = row.mergedIntoId;
  for (let hop = 0; next !== null && hop < MERGE_HOPS; hop += 1) {
    const [current]: ChartRow[] = await tx
      .select()
      .from(patient)
      .where(and(eq(patient.id, next), visibleChart(viewer)));
    if (!current) return null;
    if (current.state !== 'merged') return { id: current.id, fileNumber: current.fileNumber };
    next = current.mergedIntoId;
  }
  return null;
}

/** The chart an online one looks like, for who answers requests and may see it. */
async function similarOf(
  tx: Tx,
  id: string,
  { access, viewer }: ChartReader,
): Promise<Pick<PatientChart, 'similar'>> {
  if (!access.holds.requests) return {};
  const found = (await similarCharts(tx, [id])).get(id);
  if (!found || !(await visibleIds(tx, viewer, [found.patientId])).has(found.patientId)) return {};
  const noShows = (await chartNoShows(tx, [found.patientId])).get(found.patientId) ?? 0;
  return { similar: { ...found, noShows } };
}

/** The chart's summary, read in `tx`: the custom fields `reader`'s roles may view (A-03-06). */
export async function chartView(tx: Tx, row: ChartRow, reader: ChartReader): Promise<PatientChart> {
  const names = await namesOf(
    tx,
    [row.createdBy, row.updatedBy, row.archivedBy, row.onlineBlockedBy].filter(
      (id): id is string => id !== null,
    ),
  );
  const [registered] = row.registeredBranchId
    ? await tx
        .select({ id: branch.id, name: branch.name })
        .from(branch)
        .where(eq(branch.id, row.registeredBranchId))
    : [];
  const merged = await leadsTo(tx, row, reader.viewer);
  return {
    id: row.id,
    displayName: patientDisplayName(row),
    fileNumber: row.fileNumber,
    sex: row.sex,
    birthDate: row.birthDate,
    birthDateEstimated: row.birthDateEstimated,
    contactPhone: row.contactPhone,
    state: row.state,
    givenName: row.givenName,
    fatherName: row.fatherName,
    familyName: row.familyName,
    motherName: row.motherName,
    secondPhone: row.secondPhone,
    previousFileNumber: row.previousFileNumber,
    registeredBranch: registered ?? null,
    createdAt: row.createdAt.toISOString(),
    createdByName: names.get(row.createdBy) ?? null,
    updatedAt: row.updatedAt.toISOString(),
    updatedByName: names.get(row.updatedBy) ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    archivedByName: row.archivedBy ? (names.get(row.archivedBy) ?? null) : null,
    mergedInto: merged ?? null,
    relation: row.relation,
    family: await familyOf(tx, row, reader.viewer),
    treatingDoctors: await treatingDoctorsOf(tx, row.id),
    // A merged chart's values moved to the kept chart (A-03-08): it shows none, so a read of it
    // never shows the kept chart's values outside that chart's own read log (review B1).
    fields:
      row.state === 'merged'
        ? []
        : await chartFieldsOf(tx, row.id, await loadFields(tx, reader.now), reader.roles),
    allowed: allowedOf(row, reader.access),
    // A-11a-04 (criteria 20, 26): made by an online booking; no more of them for this chart.
    origin: (await madeOnline(tx, row.id)) ? 'online' : null,
    onlineBlocked:
      row.onlineBlockedAt === null
        ? null
        : {
            at: row.onlineBlockedAt.toISOString(),
            byName: names.get(row.onlineBlockedBy ?? '') ?? null,
          },
    noShowCount: (await chartNoShows(tx, [row.id])).get(row.id) ?? 0,
    ...(await similarOf(tx, row.id, reader)),
  };
}

/** A unique violation of `constraint` (the error or its cause; code and constraint only). */
export function violates(err: unknown, constraint: string): boolean {
  for (let e: unknown = err, depth = 0; e && depth < 3; depth += 1) {
    const c = e as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (c.code === '23505' && c.constraint === constraint) return true;
    e = c.cause;
  }
  return false;
}

export const CHART_KEY = 'patient_pkey';
export const PREVIOUS_NUMBER_KEY = 'patient_tenant_id_previous_file_number_key';
