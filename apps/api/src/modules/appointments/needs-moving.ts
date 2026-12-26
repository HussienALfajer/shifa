// Why a future active appointment no longer fits (spec A-04 criteria 2, 5, 16, 24, 36; slice
// A-04-05 part 2): pure checks over the facts loaded for it, the first failing cause winning in a
// fixed order: the doctor no longer works in the branch, a closure of the branch that day, the
// doctor's leave meeting its time, its room archived, its type no longer offered by its doctor or
// no longer using its room (an archived type moves nothing, criterion 24), and the hours (outside
// every shift of its mode: a slot whose time and buffer no slot shift holds, a queue number whose
// occurrence is no longer a queue shift starting at the same time). Times are compared in the
// branch's wall clock; computed on each read, never stored.
import type { NeedsMovingCause } from '@shifa/contracts';
import {
  type DoctorMovingFacts,
  type ExceptionRow,
  type TypeLimits,
  wallClockOf,
} from '../scheduling/index.ts';

/** An appointment as the check reads it. */
export interface MovingAppointment {
  id: string;
  memberId: string;
  branchId: string;
  typeId: string;
  roomId: string | null;
  startsAt: Date;
  endsAt: Date;
  bufferUntil: Date;
  queueDate: string | null;
  queueShiftStart: number | null;
}

export interface Cause {
  cause: NeedsMovingCause;
  /** The room's name, or the closure's reason; else null. */
  detail: string | null;
  /** When the cause was added. */
  at: Date;
  /** The exception, room or type it comes from. */
  ref: string | null;
}

export interface MovingFacts {
  doctor: DoctorMovingFacts;
  rooms: ReadonlyMap<string, { name: string; archivedAt: Date | null }>;
  types: ReadonlyMap<string, TypeLimits>;
  zone: string;
}

const minuteOf = (time: string): number => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
};

/** The appointment's date and wall-clock minutes (its end the next midnight at most). */
export function wallSpan(a: MovingAppointment, zone: string) {
  const start = wallClockOf(a.startsAt, zone);
  const end = wallClockOf(a.queueDate === null ? a.bufferUntil : a.endsAt, zone);
  const date = a.queueDate ?? start.date;
  return {
    date,
    start: minuteOf(start.time),
    end: end.date === start.date ? minuteOf(end.time) : 1440,
  };
}

const covers = (e: ExceptionRow, date: string) => e.dateFrom <= date && date <= e.dateTo;

const changedAt = (e: ExceptionRow) => e.updatedAt;

function fitsHours(a: MovingAppointment, facts: MovingFacts, date: string): boolean {
  if (a.queueDate !== null) {
    return facts.doctor.shifts.some(
      (s) => s.mode === 'queue' && s.date === date && s.startMinute === a.queueShiftStart,
    );
  }
  return facts.doctor.shifts.some(
    (s) =>
      s.mode === 'slot' &&
      s.start.getTime() <= a.startsAt.getTime() &&
      a.bufferUntil.getTime() <= s.end.getTime(),
  );
}

/** The branch's closure or the doctor's leave that meets the appointment's time, or null. */
export function absenceOf(
  a: MovingAppointment,
  away: Pick<DoctorMovingFacts, 'closures' | 'leaves'>,
  zone: string,
): Cause | null {
  const span = wallSpan(a, zone);
  const closure = away.closures.find((e) => covers(e, span.date));
  if (closure) {
    return {
      cause: 'branch_closure',
      detail: closure.reasonText ?? closure.reasonKey,
      at: changedAt(closure),
      ref: closure.id,
    };
  }
  const leave = away.leaves.find(
    (e) =>
      covers(e, span.date) &&
      (e.startMinute === null ||
        e.endMinute === null ||
        (e.startMinute < span.end && span.start < e.endMinute)),
  );
  if (leave) return { cause: 'doctor_leave', detail: null, at: changedAt(leave), ref: leave.id };
  return null;
}

/** The first cause that holds, or null when the appointment still fits. */
export function causeOf(a: MovingAppointment, facts: MovingFacts): Cause | null {
  const { doctor } = facts;
  if (!doctor.inBranch) {
    return { cause: 'doctor_left_branch', detail: null, at: doctor.leftAt, ref: null };
  }
  const absence = absenceOf(a, doctor, facts.zone);
  if (absence) return absence;
  const room = a.roomId ? facts.rooms.get(a.roomId) : undefined;
  if (a.roomId && room?.archivedAt) {
    return { cause: 'room_archived', detail: room.name, at: room.archivedAt, ref: a.roomId };
  }
  const type = facts.types.get(a.typeId);
  if (type && !type.archived) {
    const doctorOff = type.doctorIds !== null && !type.doctorIds.has(a.memberId);
    const roomOff = a.roomId !== null && type.roomIds.size > 0 && !type.roomIds.has(a.roomId);
    if (doctorOff || roomOff) {
      return { cause: 'type_limits', detail: null, at: type.updatedAt, ref: a.typeId };
    }
  }
  if (!fitsHours(a, facts, wallSpan(a, facts.zone).date)) {
    return {
      cause: 'hours_changed',
      detail: null,
      at: doctor.hoursAt ?? doctor.leftAt,
      ref: null,
    };
  }
  return null;
}
