// What the day allows on an appointment (spec A-05 criteria 2, 3, 36, 39; slice A-05-02): «حضر»
// (or the undo of a no-show) and «لم يحضر» by the move table and the day rules, the day's reason
// when it closes them (`not_today`, `outside_arrival_window`), and a late arrival's minutes. Read
// by the appointment's detail; the queue's writes apply the same rules.
import type { QueueDayRefusal } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { todayIn } from '../scheduling/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { isWaiting } from './approval.ts';
import { queueRefusal } from './lifecycle.ts';
import { entriesByAppointment } from './queue-facts.ts';
import { dayRefusal, lateMinutes } from './queue-rules.ts';
import { occurrenceOfAppointment } from './queue-shifts.ts';

export interface QueueDay {
  arrive: boolean;
  noShow: boolean;
  dayRefusal: QueueDayRefusal | null;
  lateArrival: { minutes: number } | null;
}

/** The statuses whose «حضر» or «لم يحضر» the day may close. */
const DAY_BOUND = new Set(['booked', 'confirmed', 'no_show']);

export async function queueDayOf(
  tx: Tx,
  row: AppointmentRow,
  zone: string,
  now: Date,
): Promise<QueueDay> {
  const occurrence = await occurrenceOfAppointment(tx, row, zone);
  const rule = {
    status: row.status,
    occurrenceDate: occurrence.date,
    today: todayIn(zone, { now: () => now }),
    end: occurrence.end,
    now,
  };
  const arriveDay = dayRefusal({ ...rule, action: 'arrive' });
  const noShowDay = dayRefusal({ ...rule, action: 'no_show' });
  const entry = (await entriesByAppointment(tx, [row.id])).get(row.id);
  const late = lateMinutes(
    row.queueNumber === null ? row.startsAt : null,
    entry?.arrivedAt ?? null,
  );
  // A-11a-04: a request is not checked in before it is accepted.
  const stands = !isWaiting(row);
  return {
    arrive: stands && queueRefusal(row.status, 'arrive') === null && arriveDay === null,
    noShow: stands && queueRefusal(row.status, 'no_show') === null && noShowDay === null,
    // A-05-14: a visit done on another day cannot be reopened («تراجع: أعِده إلى الغرفة»).
    // `dayRefusal` gives only `not_today` for a done visit (the arrival window is for booked ones).
    dayRefusal: DAY_BOUND.has(row.status) || row.status === 'done' ? arriveDay : null,
    lateArrival: late === null ? null : { minutes: late },
  };
}
