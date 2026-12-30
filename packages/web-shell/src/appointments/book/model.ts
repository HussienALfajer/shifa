// The booking form's state and what it derives from the answers (slice A-04-07 part 2; contract
// rows of `A04Book`): the free starts of the chosen day by part of day, taken and struck-through
// times, the queue occurrences, the rooms offered for the picked start, the overbook count, and
// what each refusal of the save does to the form. Pure, so the twenty states are tested on data.
import type {
  AppointmentCard,
  AppointmentType,
  BookingDoctor,
  FreeTime,
  FreeTimeDay,
  QueueOccurrence,
  Room,
  ValidationIssue,
} from '../data.ts';
import { dayIn, wallClock } from '../time.ts';

export type Notice =
  | { kind: 'slotTaken'; time: string }
  | { kind: 'outsideHours' }
  | { kind: 'past' }
  | { kind: 'shiftFull' }
  | { kind: 'overbookLimit' }
  | { kind: 'forbidden' }
  | { kind: 'patientGone' }
  | { kind: 'idTaken' }
  | { kind: 'noAnswer' }
  | { kind: 'stale'; name: string | null }
  | { kind: 'cancelled' }
  | { kind: 'appointmentPast' }
  /** A treatment of the plan it was opened from is booked, or no longer accepted. */
  | { kind: 'planBooked' }
  | { kind: 'planNotAccepted' };
/** Nothing of it can be saved any more: the plan is looked at again. */
export const isOfPlan = (notice: Notice | null): boolean =>
  notice?.kind === 'planBooked' || notice?.kind === 'planNotAccepted';

export type FieldErrors = Partial<
  Record<
    'note' | 'type' | 'room' | 'time',
    'noteTooLong' | 'typeNotOffered' | 'roomNotOfType' | 'fieldError'
  >
>;

/** A picked time: a slot start (an instant) or a queue occurrence of the day. */
export type Pick =
  | { kind: 'slot'; start: string }
  | { kind: 'queue'; shiftId: string; date: string };

export interface PickerSlot {
  time: string;
  start: string;
  state: 'free' | 'taken' | 'gone';
  freeRoomIds: string[];
  shiftId: string;
}

/** The day's starts in the branch zone: free, taken (with overbook) and gone (taken meanwhile). */
export function slotsOf(
  day: FreeTimeDay | undefined,
  zone: string,
  gone: ReadonlySet<string>,
): PickerSlot[] {
  if (!day) return [];
  const out = new Map<string, PickerSlot>();
  for (const s of day.slots) {
    out.set(s.start, {
      time: wallClock(s.start, zone),
      start: s.start,
      state: s.taken === true ? 'taken' : 'free',
      freeRoomIds: s.freeRoomIds,
      shiftId: s.shiftId,
    });
  }
  for (const start of gone) {
    if (dayIn(start, zone) !== day.date) continue;
    const known = out.get(start);
    out.set(start, {
      time: wallClock(start, zone),
      start,
      state: 'gone',
      freeRoomIds: [],
      shiftId: known?.shiftId ?? '',
    });
  }
  return [...out.values()].sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * The day for a booking being moved: in the queue shift it is in already it keeps its number and
 * its place there (audit SCH-07), so that shift offers those and not the next ones.
 */
export function withOwnNumber(
  day: FreeTimeDay | undefined,
  moving: AppointmentCard | null,
  doctorId: string | null,
  zone: string,
): FreeTimeDay | undefined {
  const own = moving?.queue;
  if (!day || !own || moving.doctor.memberId !== doctorId) return day;
  const date = dayIn(moving.start, zone);
  const shiftId = wallClock(own.shiftStart, zone);
  return {
    ...day,
    queues: day.queues.map((q) =>
      q.date === date && q.shiftId === shiftId
        ? {
            ...q,
            nextNumber: own.number,
            nextExpectedAt: own.expectedAt,
            taken: Math.min(q.taken, q.capacity - 1),
          }
        : q,
    ),
  };
}

export const isFull = (q: QueueOccurrence) => q.taken >= q.capacity;

/** The day as the form shows it: no free start and no open queue is «لا وقت متاحًا». */
export function dayIsEmpty(day: FreeTimeDay | undefined, overbook: boolean): boolean {
  if (!day) return true;
  const slots = day.slots.some((s) => s.taken !== true || overbook);
  const queues = day.queues.some((q) => !isFull(q) || overbook);
  return !slots && !queues;
}

/** The overbookings used and the cap of the shift of the picked start (or the day's first). */
export function overbookCount(day: FreeTimeDay | undefined, shiftId: string | null) {
  const shift = day?.shifts.find((s) => s.shiftId === shiftId) ?? day?.shifts[0];
  return shift ? { used: shift.overbookUsed, limit: shift.overbookLimit } : null;
}

export interface RoomChoice {
  value: string;
  label: string;
  disabled: boolean;
  auto: boolean;
}

/**
 * The rooms of the type that the branch holds: the first free one preset «(اختيرت تلقائيًا)»,
 * other free ones offered, busy ones disabled. No rooms: the type needs none.
 */
export function roomChoices(
  type: AppointmentType | undefined,
  rooms: readonly Room[],
  picked: PickerSlot | null,
): RoomChoice[] {
  if (!type || type.roomIds.length === 0) return [];
  const ofType = rooms.filter((r) => type.roomIds.includes(r.id));
  const free = picked?.freeRoomIds ?? ofType.map((r) => r.id);
  const first = free.find((id) => ofType.some((r) => r.id === id));
  return ofType.map((r) => ({
    value: r.id,
    label: r.name,
    disabled: !free.includes(r.id),
    auto: r.id === first,
  }));
}

/** Types the doctor offers (`doctorIds` null: every doctor). */
export const typesOf = (types: readonly AppointmentType[], doctorId: string | null) =>
  types.filter(
    (t) =>
      t.archivedAt === null &&
      (t.doctorIds === null || (doctorId !== null && t.doctorIds.includes(doctorId))),
  );

/** The type to preset: the patient's last with this doctor (improvement 11), else the first. */
export function presetType(
  offered: readonly AppointmentType[],
  doctorId: string | null,
  lastByDoctor: Record<string, string> | undefined,
): { typeId: string | null; auto: boolean } {
  const last = doctorId === null ? undefined : lastByDoctor?.[doctorId];
  if (last !== undefined && offered.some((t) => t.id === last)) return { typeId: last, auto: true };
  return { typeId: offered[0]?.id ?? null, auto: false };
}

/** The doctor to preset: the asked one if it has hours, else the first with hours. */
export function presetDoctor(
  doctors: readonly BookingDoctor[],
  asked: string | undefined,
): string | null {
  const ask = doctors.find((d) => d.memberId === asked && d.hasSchedule);
  return ask?.memberId ?? doctors.find((d) => d.hasSchedule)?.memberId ?? null;
}

/**
 * The length an appointment is moved with, where it is its own (B-02-04): its card tells that before the
 * length of its type, as `listed` has it now. Undefined: whatever its type takes.
 */
export function ownLengthOf(
  { type }: AppointmentCard,
  listed: readonly AppointmentType[] | undefined,
  /** The one chosen in the form. */
  typeId: string | null,
): number | undefined {
  const now = listed?.find((t) => t.id === type.id)?.durationMinutes;
  // Of a type that is not offered any more its own length cannot be told apart.
  if (now === undefined && typeId !== type.id) return undefined;
  return now === type.durationMinutes ? undefined : type.durationMinutes;
}

const issueAt = (details: readonly ValidationIssue[], path: string) =>
  details.find((d) => d.path === path || d.path.startsWith(`${path}.`));

export type Outcome =
  | {
      kind: 'notice';
      notice: Notice;
      reload: boolean;
      clearPick: boolean;
      newId?: boolean;
      overbookOff?: boolean;
      clearPatient?: boolean;
      close?: boolean;
    }
  | { kind: 'fields'; errors: FieldErrors; reload: boolean; clearPick: boolean };

/** What a refusal of the save does (every error of the save and reschedule rows). */
export function outcomeOf(
  refusal: {
    status: number;
    code: string;
    details: readonly ValidationIssue[];
    stale: { updatedByName: string | null } | null;
  },
  pickedTime: string | null,
): Outcome {
  const notice = (
    n: Notice,
    extra: Partial<Extract<Outcome, { kind: 'notice' }>> = {},
  ): Outcome => ({
    kind: 'notice',
    notice: n,
    reload: true,
    clearPick: true,
    ...extra,
  });
  switch (refusal.code) {
    case 'slot_taken':
      return notice({ kind: 'slotTaken', time: pickedTime ?? '' });
    case 'outside_hours':
      return notice({ kind: 'outsideHours' });
    case 'shift_full':
      return notice({ kind: 'shiftFull' });
    case 'overbook_limit':
      return notice({ kind: 'overbookLimit' }, { overbookOff: true });
    case 'forbidden':
      return notice({ kind: 'forbidden' }, { overbookOff: true });
    case 'not_found':
      return notice(
        { kind: 'patientGone' },
        { clearPatient: true, clearPick: false, reload: false },
      );
    case 'appointment_id_taken':
      return notice({ kind: 'idTaken' }, { newId: true, reload: false, clearPick: false });
    case 'stale':
      return notice(
        { kind: 'stale', name: refusal.stale?.updatedByName ?? null },
        { reload: false, clearPick: false },
      );
    case 'appointment_cancelled':
      return notice({ kind: 'cancelled' }, { reload: false, clearPick: false, close: true });
    case 'appointment_past':
      return notice({ kind: 'appointmentPast' }, { reload: false, clearPick: false, close: true });
    case 'item_booked':
      return notice({ kind: 'planBooked' }, { reload: false, clearPick: false });
    case 'item_not_accepted':
      return notice({ kind: 'planNotAccepted' }, { reload: false, clearPick: false });
    default:
      break;
  }
  // Of a plan that is gone, or that a merged chart took with it.
  if (issueAt(refusal.details, 'body.planItemIds'))
    return notice({ kind: 'planNotAccepted' }, { reload: false, clearPick: false });
  const past = issueAt(refusal.details, 'body.start') ?? issueAt(refusal.details, 'body.queue');
  if (past?.reason === 'past') return notice({ kind: 'past' });
  const errors: FieldErrors = {};
  if (issueAt(refusal.details, 'body.note')) errors.note = 'noteTooLong';
  if (issueAt(refusal.details, 'body.typeId')) errors.type = 'typeNotOffered';
  const room = issueAt(refusal.details, 'body.roomId');
  if (room) errors.room = room.reason === 'room_not_of_type' ? 'roomNotOfType' : 'fieldError';
  if (past) errors.time = 'fieldError';
  if (Object.keys(errors).length === 0) errors.time = 'fieldError';
  return { kind: 'fields', errors, reload: errors.type !== undefined, clearPick: false };
}

/** The free time answer's day of `date`. */
export const dayOf = (answer: FreeTime | undefined, date: string) =>
  answer?.days.find((d) => d.date === date);
