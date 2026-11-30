// Free time (spec A-04 criteria 8, 9, 12, 32; slice A-04-04): pure functions over a doctor's
// resolved shifts (the day resolver of the scheduling module) and the busy ranges of the doctor
// and of the type's rooms. A slot shift offers starts at its step from its start where start +
// duration + buffer fits in the shift; a start is free when the doctor's busy ranges do not meet
// its range and, for a type that lists rooms, one listed room is free (the rooms in their order).
// Ranges are half-open: an appointment ending at 09:20 leaves 09:20 free. A start at or before
// `now` has passed and is never offered, free or taken. Busy ranges are the active, not
// overbooked slot bookings (start to end + buffer), as the exclusion constraints see them.
import type { ResolvedShift } from '../scheduling/index.ts';

const MINUTE = 60_000;
const DEFAULT_STEP = 15;

export interface Busy {
  start: Date;
  end: Date;
}

export interface SlotInput {
  /** One doctor's shifts in one branch, by date then start. */
  shifts: readonly ResolvedShift[];
  durationMinutes: number;
  bufferMinutes: number;
  /** The type's active rooms in the branch, in the rooms' order; empty: no room needed. */
  roomIds: readonly string[];
  doctorBusy: readonly Busy[];
  roomBusy: ReadonlyMap<string, readonly Busy[]>;
  now: Date;
}

export interface SlotStart {
  start: Date;
  date: string;
  /** The shift's wall-clock start (its id in the answer). */
  shiftStartMinute: number;
  freeRoomIds: string[];
  free: boolean;
}

const meets = (busy: readonly Busy[], start: number, end: number): boolean =>
  busy.some((b) => b.start.getTime() < end && start < b.end.getTime());

/** Every start of the slot shifts that fits and has not passed, free or taken. */
export function slotStarts(input: SlotInput): SlotStart[] {
  const length = (input.durationMinutes + input.bufferMinutes) * MINUTE;
  const now = input.now.getTime();
  const out: SlotStart[] = [];
  for (const shift of input.shifts) {
    if (shift.mode !== 'slot') continue;
    const step = (shift.stepMinutes ?? DEFAULT_STEP) * MINUTE;
    const last = shift.end.getTime() - length;
    for (let t = shift.start.getTime(); t <= last; t += step) {
      if (t <= now) continue;
      const end = t + length;
      const freeRoomIds = input.roomIds.filter(
        (id) => !meets(input.roomBusy.get(id) ?? [], t, end),
      );
      const free =
        !meets(input.doctorBusy, t, end) && (input.roomIds.length === 0 || freeRoomIds.length > 0);
      out.push({
        start: new Date(t),
        date: shift.date,
        shiftStartMinute: shift.startMinute,
        freeRoomIds,
        free,
      });
    }
  }
  return out;
}

/** The slot shift `start` lies on (at its step, fitting with the buffer), or null. */
export function slotShiftAt(
  shifts: readonly ResolvedShift[],
  start: Date,
  durationMinutes: number,
  bufferMinutes: number,
): ResolvedShift | null {
  const t = start.getTime();
  const length = (durationMinutes + bufferMinutes) * MINUTE;
  return (
    shifts.find((s) => {
      if (s.mode !== 'slot') return false;
      const offset = t - s.start.getTime();
      const step = (s.stepMinutes ?? DEFAULT_STEP) * MINUTE;
      return offset >= 0 && offset % step === 0 && t + length <= s.end.getTime();
    }) ?? null
  );
}

/** Shift start + (number − 1) × length ÷ capacity, to the whole minute (criterion 9). */
export function expectedAt(
  shift: { start: Date; end: Date },
  capacity: number,
  number: number,
): Date {
  const length = shift.end.getTime() - shift.start.getTime();
  const minutes = Math.round(((number - 1) * length) / capacity / MINUTE);
  return new Date(shift.start.getTime() + minutes * MINUTE);
}
