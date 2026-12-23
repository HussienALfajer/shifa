// The visit a file is linked to (spec A-07 criteria 2, 22, 25; slice A-07-09): the one of the patient's
// appointment in the room, opened if it has none, or one the member names. A member who reads the
// visit's branch may name any of the chart's; one who only attaches (reception), today's.
import { NotFoundException } from '@nestjs/common';
import { ATTACHMENT_RULES, type AttachVisit } from '@shifa/contracts';
import { membership, type Tx, visit } from '@shifa/db';
import { and, desc, eq, gte, inArray } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { appointmentInRoom, lockAppointment } from '../appointments/index.ts';
import { appointmentBranch, DEFAULT_TIME_ZONE, wallClockOf } from '../scheduling/index.ts';
import { chartVisitRows, readableBranches } from './timeline.ts';
import { type ClinicalWho, mayAttachIn, mayRead } from './visit-access.ts';
import { openVisitForAppointment } from './visit-open.ts';
import {
  type ClinicalActor,
  findVisit,
  lockVisit,
  standing,
  type VisitRow,
} from './visit-store.ts';

const DAY = 86_400_000;

/** Whether `at` is on today's date in the branch. */
async function isToday(tx: Tx, clock: Clock, branchId: string, at: Date): Promise<boolean> {
  const zone = (await appointmentBranch(tx, branchId))?.timeZone ?? DEFAULT_TIME_ZONE;
  return wallClockOf(at, zone).date === wallClockOf(clock.now(), zone).date;
}

/** The chart's visits opened today where the member attaches files, newest first. */
async function todaysVisits(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  patientId: string,
): Promise<VisitRow[]> {
  const recent = await tx
    .select()
    .from(visit)
    .where(
      and(
        eq(visit.patientId, patientId),
        gte(visit.createdAt, new Date(clock.now().getTime() - DAY)),
        standing,
      ),
    )
    .orderBy(desc(visit.createdAt), desc(visit.id));
  const out: VisitRow[] = [];
  for (const row of recent) {
    if (!mayAttachIn(who, row.branchId)) continue;
    if (await isToday(tx, clock, row.branchId, row.createdAt)) out.push(row);
  }
  return out;
}

/** The visits the form offers: today's, and the last ones the member reads. */
export async function visitsToAttach(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  patientId: string,
): Promise<AttachVisit[]> {
  const today = await todaysVisits(tx, who, clock, patientId);
  const branches = await readableBranches(tx, who, patientId);
  const read = await chartVisitRows(tx, patientId, branches, {
    limit: today.length + ATTACHMENT_RULES.lastVisits,
  });
  const ids = new Set(today.map((v) => v.id));
  const earlier = read.filter((v) => !ids.has(v.id)).slice(0, ATTACHMENT_RULES.lastVisits);
  const rows = [...today, ...earlier].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1),
  );
  if (rows.length === 0) return [];
  const doctors = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, [...new Set(rows.map((v) => v.doctorMemberId))]));
  return rows.map((v) => {
    const shown = mayRead(who, v.branchId);
    return {
      id: v.id,
      startedAt: shown ? v.createdAt.toISOString() : null,
      doctorName: shown ? (doctors.find((d) => d.id === v.doctorMemberId)?.name ?? null) : null,
    };
  });
}

/** The chart's visit the member names, locked; 404 when it is not theirs to link to. */
export async function namedVisit(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  patientId: string,
  id: string,
): Promise<VisitRow> {
  // Its chart is held already: another chart's visit is never locked.
  if ((await findVisit(tx, id))?.patientId !== patientId) throw new NotFoundException();
  const row = await lockVisit(tx, id);
  if (!row) throw new NotFoundException();
  if (mayRead(who, row.branchId)) return row;
  if (mayAttachIn(who, row.branchId) && (await isToday(tx, clock, row.branchId, row.createdAt))) {
    return row;
  }
  throw new NotFoundException();
}

/**
 * The visit of the patient's appointment in a room of the member's branch today, locked: the one it
 * has, or opened now (criterion 2). Null when the patient is in none.
 */
export async function visitInRoom(
  tx: Tx,
  who: ClinicalWho,
  clock: Clock,
  actor: ClinicalActor,
  patientId: string,
): Promise<VisitRow | null> {
  const { branchId } = who.scope;
  if (branchId === null || !mayAttachIn(who, branchId)) return null;
  const found = await appointmentInRoom(tx, patientId, branchId);
  if (!found) return null;
  const appointment = await lockAppointment(tx, found.id);
  if (appointment?.status !== 'in_room' || appointment.patientId !== patientId) return null;
  if (!(await isToday(tx, clock, branchId, appointment.startsAt))) return null;
  const row = await openVisitForAppointment(tx, actor, appointment);
  const held = await lockVisit(tx, row.id);
  if (held) return held;
  // Its doctor deleted the empty draft while this waited for it: another is opened, and held by
  // this transaction alone.
  const next = await openVisitForAppointment(tx, actor, appointment);
  return (await lockVisit(tx, next.id)) ?? null;
}
