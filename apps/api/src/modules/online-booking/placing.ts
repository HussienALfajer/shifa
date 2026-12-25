// Putting what a patient chose where a member's booking goes (spec A-11a criteria 14, 21; slice
// A-11a-04): A-04's one placement, so an online booking meets every check of a clinic's own and the
// database's constraints decide who was first. Never overbooked, and no room is the patient's choice.
import type { NextFree } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  isDeadlock,
  isDoubleBooking,
  type Place,
  type Placed,
  placeQueue,
  placeSlot,
} from '../appointments/index.ts';
import { bookingType, typeListsRooms } from '../scheduling/index.ts';
import type { Free } from './online-choice.ts';

/** Somebody was first, or the time went by: the nearest free ones are offered instead. */
export class TimeGone extends Error {
  constructor(readonly queue: boolean) {
    super('the time is not free any more');
  }
}

export async function placeFree(
  tx: Tx,
  of: {
    tenantId: string;
    now: Date;
    doctorId: string;
    branchId: string;
    typeId: string;
    free: Free;
    moving?: string;
  },
  write: (tx: Tx, placed: Placed) => Promise<AppointmentRow>,
): Promise<AppointmentRow> {
  const { free, typeId, moving = null, ...where } = of;
  const type = await bookingType(tx, typeId, of.doctorId, of.branchId);
  if (!type?.offered) throw new ApiError(409, 'online_off');
  const place: Place = {
    ...where,
    tx,
    type,
    needsRoom: type.roomIds.length > 0 || (await typeListsRooms(tx, type.id)),
    roomId: null,
    overbook: false,
    moving,
  };
  try {
    return free.queue === null
      ? await placeSlot(place, free.startsAt, write)
      : await placeQueue(place, free.queue, write);
  } catch (err) {
    if (isTaken(err)) throw new TimeGone(free.queue !== null);
    throw err;
  }
}

const TAKEN: ReadonlySet<string> = new Set(['slot_taken', 'shift_full', 'outside_hours']);
/** What a placement refuses when the time was free a moment ago: a member was first, or it passed. */
const isTaken = (err: unknown): boolean =>
  isDoubleBooking(err) ||
  err instanceof RequestValidationError ||
  (err instanceof ApiError && TAKEN.has(err.code));

/** The answer to `err`, with the nearest free times read afresh when its time is gone. */
export async function answerTo(
  err: unknown,
  of: { queue: boolean; nearest: () => Promise<NextFree[]> },
): Promise<unknown> {
  const gone = err instanceof TimeGone || isDoubleBooking(err) || isDeadlock(err);
  if (!gone) return err;
  return ApiError.online(of.queue ? 'queue_full' : 'slot_taken', { nearest: await of.nearest() });
}
