// «حجز من الخطة» in the B-02-04 tests: an appointment booked for accepted treatments of a plan.
import { AppointmentCard } from '@shifa/contracts';
import { book, bookingBody } from '../appointments/support.ts';
import { ok } from '../online-booking/support.ts';
import { at, DAY } from '../queue/support.ts';
import type { Body, PlanWorld } from './support.ts';

export interface Booking {
  patientId: string;
  itemIds: readonly string[];
  time: string;
  date?: string;
  minutes?: number;
}
/** Booked by the desk with the plan's dentist, unless `extra` says otherwise. */
export const bookRaw = (
  w: PlanWorld,
  { patientId, itemIds, time, date = DAY, minutes }: Booking,
  { cookie = w.desk.cookie, ...extra }: Body & { cookie?: string } = {},
) =>
  book(w.world.app, cookie, {
    ...bookingBody({
      patientId,
      branchId: w.clinic.branchId,
      doctorId: w.dentist.membershipId,
      typeId: w.typeId,
      start: at(date, time),
    }),
    planItemIds: itemIds,
    ...(minutes === undefined ? {} : { durationMinutes: minutes }),
    ...extra,
  });
export const bookingOf = async (...asked: Parameters<typeof bookRaw>) =>
  AppointmentCard.parse(ok(await bookRaw(...asked)));
