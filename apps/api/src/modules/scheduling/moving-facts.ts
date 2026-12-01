// What «مواعيد تحتاج نقلاً» (spec A-04 criteria 2, 5, 16, 24, 36; slice A-04-05 part 2) reads of the
// scheduling setup, through the module's public surface: for a doctor in a branch on some dates,
// whether they still work there (a doctor role there, not deactivated) and since when not (the
// schedule's archive), their resolved shifts (the day resolver, in chunks of 31 dates), their
// leave and the branch's closures with when each was added, and when their week was last saved;
// rooms with their archive; types with the doctors and rooms they allow. Read in the caller's
// transaction (RLS); the zone is the caller's (a zone preview passes the proposed one).
import {
  appointmentType,
  appointmentTypeDoctor,
  appointmentTypeRoom,
  membership,
  room,
  schedule,
  scheduleWeek,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { type ExceptionRow, exceptionsFor, shiftsOf } from './day-plan.ts';
import { RESOLVE_MAX_DAYS, type ResolvedShift } from './resolve.ts';
import { activeSchedule, isDoctorOf } from './schedule-store.ts';

export type { ExceptionRow };

export interface DoctorMovingFacts {
  /** A doctor role in the branch (or clinic-wide) and not deactivated. */
  inBranch: boolean;
  /** When they stopped working there: the schedule's archive, else the member's last change. */
  leftAt: Date;
  shifts: ResolvedShift[];
  /** Their leave (every branch) and the branch's closures meeting the dates, not removed. */
  leaves: ExceptionRow[];
  closures: ExceptionRow[];
  /** When their week in the branch was last saved (null: never). */
  hoursAt: Date | null;
}

/** The doctor's facts in the branch for `dates` (ascending, any number). */
export async function doctorMovingFacts(
  tx: Tx,
  memberId: string,
  branchId: string,
  zone: string,
  dates: readonly string[],
): Promise<DoctorMovingFacts> {
  const inBranch = await isDoctorOf(tx, memberId, branchId);
  const [archived] = await tx
    .select({ at: schedule.archivedAt })
    .from(schedule)
    .where(and(eq(schedule.memberId, memberId), eq(schedule.branchId, branchId)))
    .orderBy(desc(schedule.updatedAt))
    .limit(1);
  const [member] = await tx
    .select({ at: membership.updatedAt })
    .from(membership)
    .where(eq(membership.id, memberId));
  const leftAt = archived?.at ?? member?.at ?? new Date(0);
  const shifts: ResolvedShift[] = [];
  for (let i = 0; i < dates.length; i += RESOLVE_MAX_DAYS) {
    const chunk = dates.slice(i, i + RESOLVE_MAX_DAYS);
    shifts.push(...(await shiftsOf(tx, memberId, branchId, zone, chunk)));
  }
  const first = dates[0];
  const last = dates.at(-1);
  const exceptions =
    first === undefined || last === undefined
      ? []
      : await exceptionsFor(tx, memberId, branchId, first, last);
  const active = await activeSchedule(tx, memberId, branchId);
  let hoursAt: Date | null = null;
  if (active) {
    const [week] = await tx
      .select({ at: scheduleWeek.createdAt })
      .from(scheduleWeek)
      .where(eq(scheduleWeek.scheduleId, active.id))
      .orderBy(desc(scheduleWeek.createdAt))
      .limit(1);
    hoursAt = week?.at ?? active.updatedAt;
  }
  return {
    inBranch,
    leftAt,
    shifts,
    leaves: exceptions.filter((e) => e.kind === 'leave'),
    closures: exceptions.filter((e) => e.kind === 'closure'),
    hoursAt,
  };
}

/** Rooms by id with their name and archive (archived ones too). */
export async function roomStates(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, { name: string; archivedAt: Date | null }>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: room.id, name: room.name, archivedAt: room.archivedAt })
    .from(room)
    .where(inArray(room.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, { name: r.name, archivedAt: r.archivedAt }]));
}

export interface TypeLimits {
  archived: boolean;
  /** null: every doctor offers it. */
  doctorIds: ReadonlySet<string> | null;
  /** The rooms it may use (any branch, archived too); empty: no room needed. */
  roomIds: ReadonlySet<string>;
  updatedAt: Date;
}

/** Types by id with the doctors and rooms they allow. */
export async function typeLimits(tx: Tx, ids: readonly string[]): Promise<Map<string, TypeLimits>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const rows = await tx.select().from(appointmentType).where(inArray(appointmentType.id, unique));
  const doctors = await tx
    .select()
    .from(appointmentTypeDoctor)
    .where(inArray(appointmentTypeDoctor.typeId, unique));
  const rooms = await tx
    .select()
    .from(appointmentTypeRoom)
    .where(inArray(appointmentTypeRoom.typeId, unique));
  return new Map(
    rows.map((r) => [
      r.id,
      {
        archived: r.archivedAt !== null,
        doctorIds: r.allDoctors
          ? null
          : new Set(doctors.filter((d) => d.typeId === r.id).map((d) => d.memberId)),
        roomIds: new Set(rooms.filter((x) => x.typeId === r.id).map((x) => x.roomId)),
        updatedAt: r.updatedAt,
      },
    ]),
  );
}
