// Which drafts wait to be signed, which are empty, and which addenda are new (spec A-07 criteria 21,
// 42; OD-234; gaps 8, 13, 14; slice A-07-07), read in the caller's transaction. A doctor's lists hold
// only visits they may open: in branches where they read and write notes, of charts they may see.
// What makes a draft empty is asked of its rows, never kept: nothing written, no vitals, no
// diagnosis, nothing on the dental chart, no prescription, no report, no follow-up booked or meant, no file attached (a hidden one is none)
// and no service its doctor added.
import type { AddendumNotice, UnsignedVisit } from '@shifa/contracts';
import {
  attachment,
  membership,
  prescription,
  reportDraft,
  type Tx,
  visit,
  visitAddendum,
  visitAddendumNotice,
  visitDiagnosis,
  visitFollowUp,
  visitSection,
  vitalSet,
} from '@shifa/db';
import { and, asc, desc, eq, inArray, isNull, lte, type SQL, sql } from 'drizzle-orm';
import { appointmentsInRoom } from '../appointments/index.ts';
import { visitsWithServices } from '../billing/index.ts';
import { bookedCharts, chartVisibility } from '../patients/index.ts';
import { memberOfUser, typeRefs } from '../scheduling/index.ts';
import { clinicValues, UNSIGNED_AFTER_HOURS_KEY } from '../settings/index.ts';
import { plannedFollowUps } from './follow-up-plans.ts';
import { visitsWithTeeth } from './teeth-store.ts';
import { type ClinicalWho, mayRead, mayWrite, rolesIn } from './visit-access.ts';
import { CHIEF_COMPLAINT, standing, type VisitRow } from './visit-store.ts';

export const HOUR = 3_600_000;

/** A character that is not blank to JavaScript's `trim`, which `isUnwritten` asks. */
const WORD = String.raw`[^\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]`;
const written = sql`${visitSection.text} ~ ${WORD}`;

type Draft = Pick<
  VisitRow,
  'id' | 'patientId' | 'doctorMemberId' | 'branchId' | 'typeId' | 'appointmentId' | 'createdAt'
> & { ready: boolean; empty: boolean };

/** The drafts matching `where`, oldest first, each with whether it is ready and empty. */
async function draftsWhere(tx: Tx, where: SQL | undefined): Promise<Draft[]> {
  const sections = sql`select 1 from ${visitSection} where ${visitSection.visitId} = ${visit.id} and ${written}`;
  const diagnosed = sql`exists (select 1 from ${visitDiagnosis} where ${visitDiagnosis.visitId} = ${visit.id})`;
  const rows = await tx
    .select({
      id: visit.id,
      patientId: visit.patientId,
      doctorMemberId: visit.doctorMemberId,
      branchId: visit.branchId,
      typeId: visit.typeId,
      appointmentId: visit.appointmentId,
      createdAt: visit.createdAt,
      ready: sql<boolean>`exists (${sections} and ${visitSection.linkId} = ${CHIEF_COMPLAINT}) or ${diagnosed}`,
      empty: sql<boolean>`not (exists (${sections}) or ${diagnosed}
        or exists (select 1 from ${vitalSet} where ${vitalSet.visitId} = ${visit.id})
        or exists (select 1 from ${visitFollowUp} where ${visitFollowUp.visitId} = ${visit.id})
        or exists (select 1 from ${plannedFollowUps()} planned where planned.visit_id = ${visit.id} and planned.due_on is not null)
        or exists (select 1 from ${prescription} where ${prescription.visitId} = ${visit.id})
        or exists (select 1 from ${reportDraft} where ${reportDraft.visitId} = ${visit.id})
        or exists (select 1 from ${attachment} where ${attachment.visitId} = ${visit.id} and ${attachment.hiddenAt} is null))`,
    })
    .from(visit)
    .where(and(eq(visit.state, 'draft'), standing, where))
    .orderBy(asc(visit.createdAt), asc(visit.id));
  const served = await visitsWithServices(
    tx,
    rows.filter((r) => r.empty),
  );
  const charted = await visitsWithTeeth(
    tx,
    rows.flatMap((r) => (r.empty || !r.ready ? [r.id] : [])),
  );
  return rows.map((r) => ({
    ...r,
    ready: r.ready || charted.has(r.id),
    empty: r.empty && !served.has(r.id) && !charted.has(r.id),
  }));
}

/** Whether the visit holds nothing now; the caller holds its lock. */
export async function isEmptyVisit(tx: Tx, id: string): Promise<boolean> {
  const [draft] = await draftsWhere(tx, eq(visit.id, id));
  return draft?.empty === true;
}

/** Those of the visits that hold nothing now. */
export async function emptyVisits(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const drafts = await draftsWhere(tx, inArray(visit.id, [...ids]));
  return new Set(drafts.filter((d) => d.empty).map((d) => d.id));
}

/** The clinic's setting (4–72 hours). */
export async function unsignedAfterHours(tx: Tx, tenantId: string): Promise<number> {
  return Number(
    (await clinicValues(tx, tenantId, [UNSIGNED_AFTER_HOURS_KEY])).get(UNSIGNED_AFTER_HOURS_KEY),
  );
}

/** A draft counts once `hours` old or more. */
const cutoff = (now: Date, hours: number) => new Date(now.getTime() - hours * HOUR);
export const ageHours = (createdAt: Date, now: Date): number =>
  Math.max(0, Math.floor((now.getTime() - createdAt.getTime()) / HOUR));

/** Those of `rows` the member may open. */
async function openable<T extends { branchId: string; patientId: string }>(
  tx: Tx,
  who: ClinicalWho,
  rows: readonly T[],
): Promise<T[]> {
  const out = new Set<T>();
  for (const [branchId, here] of Map.groupBy(rows, (r) => r.branchId)) {
    if (!mayRead(who, branchId) || !mayWrite(who, branchId)) continue;
    const charts = await chartVisibility(tx, who.scope, rolesIn(who.principal, branchId));
    const seen = charts.limited ? await charts.visible(here.map((r) => r.patientId)) : null;
    for (const row of here) if (!seen || seen.has(row.patientId)) out.add(row);
  }
  return rows.filter((r) => out.has(r));
}

/** The addenda the member has not seen, on visits they may open, newest first. */
async function unseen(tx: Tx, who: ClinicalWho, me: string) {
  const rows = await tx
    .select({
      addendumId: visitAddendum.id,
      visitId: visit.id,
      patientId: visit.patientId,
      branchId: visit.branchId,
      reason: visitAddendum.reason,
      at: visitAddendum.writtenAt,
      authorName: membership.displayName,
    })
    .from(visitAddendumNotice)
    .innerJoin(visitAddendum, eq(visitAddendum.id, visitAddendumNotice.addendumId))
    .innerJoin(visit, eq(visit.id, visitAddendumNotice.visitId))
    .innerJoin(membership, eq(membership.id, visitAddendum.authorMemberId))
    .where(and(eq(visitAddendumNotice.memberId, me), isNull(visitAddendumNotice.seenAt)))
    .orderBy(desc(visitAddendum.writtenAt), desc(visitAddendum.id));
  return openable(tx, who, rows);
}

/** Whether the member writes notes anywhere in the clinic (never in a support session). */
const writes = (who: ClinicalWho) =>
  who.principal.support === undefined &&
  who.permissions.rolesGrantingInClinic(who.principal, 'clinical.notes.write').length > 0;

/**
 * What waits for the member's signature or eyes (A-13-02: the home page's too): when each of their
 * overdue drafts was started, and when each addendum they have not seen was written, the oldest
 * first. Null for who writes no notes.
 */
export async function ownWaiting(
  tx: Tx,
  who: ClinicalWho,
  now: Date,
): Promise<{ overdue: Date[]; addenda: Date[] } | null> {
  if (!writes(who)) return null;
  const me = await memberOfUser(tx, who.scope.userId);
  if (me === null) return { overdue: [], addenda: [] };
  const hours = await unsignedAfterHours(tx, who.scope.tenantId);
  const old = and(eq(visit.doctorMemberId, me), lte(visit.createdAt, cutoff(now, hours)));
  const drafts = await openable(
    tx,
    who,
    (await draftsWhere(tx, old)).filter((d) => !d.empty),
  );
  return {
    overdue: drafts.map((d) => d.createdAt),
    addenda: (await unseen(tx, who, me)).map((a) => a.at).reverse(),
  };
}

/** «دوري»'s badge (criterion 21): nulls for who writes no notes. */
export async function unsignedCounts(
  tx: Tx,
  who: ClinicalWho,
  now: Date,
): Promise<{ unsignedCount: number | null; newAddendaCount: number | null }> {
  const own = await ownWaiting(tx, who, now);
  return {
    unsignedCount: own?.overdue.length ?? null,
    newAddendaCount: own?.addenda.length ?? null,
  };
}

export interface OwnUnsigned {
  overdue: UnsignedVisit[];
  today: UnsignedVisit[];
  empty: UnsignedVisit[];
  newAddenda: AddendumNotice[];
}

/** The member's own lists, with the patients' names. */
export async function ownUnsigned(
  tx: Tx,
  who: ClinicalWho,
  me: string,
  now: Date,
  hours: number,
): Promise<OwnUnsigned> {
  const drafts = await openable(tx, who, await draftsWhere(tx, eq(visit.doctorMemberId, me)));
  const notices = await unseen(tx, who, me);
  const charts = await bookedCharts(
    tx,
    [...drafts, ...notices].map((r) => r.patientId),
  );
  const types = await typeRefs(
    tx,
    drafts.map((d) => d.typeId),
  );
  const inRoom = await appointmentsInRoom(
    tx,
    drafts.flatMap((d) => (d.empty && d.appointmentId !== null ? [d.appointmentId] : [])),
  );
  const patientOf = (id: string) => {
    const chart = charts.get(id);
    if (!chart) throw new Error('a visit without its chart');
    return chart;
  };
  const line = (d: Draft): UnsignedVisit => ({
    visitId: d.id,
    patient: patientOf(d.patientId),
    branchId: d.branchId,
    startedAt: d.createdAt.toISOString(),
    visitType: types.get(d.typeId)?.name ?? '',
    ageHours: ageHours(d.createdAt, now),
    ready: d.ready,
  });
  // An empty draft of a patient in the room now is being started, not left behind.
  const left = (d: Draft) => d.empty && !inRoom.has(d.appointmentId ?? '');
  const isOld = (d: Draft) => !d.empty && d.createdAt <= cutoff(now, hours);
  return {
    overdue: drafts.filter(isOld).map(line),
    today: drafts.filter((d) => !left(d) && !isOld(d)).map(line),
    empty: drafts.filter(left).map(line),
    newAddenda: notices.map((n) => ({
      addendumId: n.addendumId,
      visitId: n.visitId,
      patient: patientOf(n.patientId),
      authorName: n.authorName,
      reason: n.reason,
      at: n.at.toISOString(),
    })),
  };
}

export interface DoctorCount {
  memberId: string;
  name: string;
  active: boolean;
  count: number;
  oldestHours: number;
}

/** The clinic's drafts past its hours, of any doctor, the oldest first. */
async function overdueDrafts(tx: Tx, now: Date, hours: number): Promise<Draft[]> {
  return (await draftsWhere(tx, lte(visit.createdAt, cutoff(now, hours)))).filter((d) => !d.empty);
}

/** When each of them was started, the oldest first (A-13-02: what the owner's home page counts). */
export async function lateVisits(tx: Tx, tenantId: string, now: Date): Promise<Date[]> {
  const hours = await unsignedAfterHours(tx, tenantId);
  return (await overdueDrafts(tx, now, hours)).map((d) => d.createdAt);
}

/** The clinic's overdue drafts by doctor, most first, those who left too (gap 13). */
export async function overdueByDoctor(tx: Tx, now: Date, hours: number): Promise<DoctorCount[]> {
  const drafts = await overdueDrafts(tx, now, hours);
  if (drafts.length === 0) return [];
  const byDoctor = Map.groupBy(drafts, (d) => d.doctorMemberId);
  const members = await tx
    .select({ id: membership.id, name: membership.displayName, status: membership.status })
    .from(membership)
    .where(inArray(membership.id, [...byDoctor.keys()]));
  return members
    .map(({ id, name, status }) => {
      const own = byDoctor.get(id) ?? [];
      const oldest = own[0]?.createdAt ?? now;
      return {
        memberId: id,
        name,
        active: status === 'active',
        count: own.length,
        oldestHours: ageHours(oldest, now),
      };
    })
    .sort((a, b) => b.count - a.count || b.oldestHours - a.oldestHours);
}
