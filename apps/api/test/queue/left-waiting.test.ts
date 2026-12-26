// A patient who checked in and left (spec A-05 criteria 2, 4, 8; OD-178; audit SCH-04): «لم يحضر» on a
// waiting row, without a call into the room or a visit; the undo the same day gives back the number
// and the place; the doctor's card then moves on to the evening shift; the ticket's page says the
// turn is over; a row left waiting on a finished day is closed once no device can still send
// anything about it.
import { AppointmentDetail, OFFLINE_COMMAND_RULES, Ticket } from '@shifa/contracts';
import { appointment, queueEntry, queueOccurrence, visit } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detail } from '../appointments/lifecycle-support.ts';
import { publicOf, publicStatus, tokenOf } from './public-support.ts';
import {
  arrived,
  arriveOf,
  cardOf,
  command,
  type DayWorld,
  dayWorld,
  type Member,
  moved,
  moveTo,
  noShowOf,
  queueBooking,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2028_02_04);
  doctor = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const db = () => superuserDb(workerDatabaseName());
const left = async (id: string) =>
  moved(await noShowOf(w.world.app, w.desk.cookie, id, command(w.clock)));
const card = async () => cardOf(await today(w), doctor.membershipId);
const statusOf = async (id: string) =>
  AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, id));

/** Moves an appointment and the queue it is in back by `hours`. */
async function back(id: string, hours: number): Promise<void> {
  const by = sql`make_interval(hours => ${hours})`;
  const [entry] = await db().select().from(queueEntry).where(eq(queueEntry.appointmentId, id));
  await db()
    .update(appointment)
    .set({
      startsAt: sql`${appointment.startsAt} - ${by}`,
      endsAt: sql`${appointment.endsAt} - ${by}`,
      bufferUntil: sql`${appointment.bufferUntil} - ${by}`,
    })
    .where(eq(appointment.id, id));
  await db()
    .update(queueOccurrence)
    .set({
      queueDate: sql`${queueOccurrence.queueDate} - ${Math.round(hours / 24)}::int`,
      startsAt: sql`${queueOccurrence.startsAt} - ${by}`,
      endsAt: sql`${queueOccurrence.endsAt} - ${by}`,
    })
    .where(eq(queueOccurrence.id, entry?.queueId ?? ''));
}

describe('«لم يحضر» on a waiting row', () => {
  it('ends the turn without a call or a visit, and the undo gives the place back', async () => {
    const first = await slotAt(w, doctor.membershipId, '09:00');
    const second = await slotAt(w, doctor.membershipId, '09:10');
    await queueBooking(w, doctor.membershipId);
    await moveTo(w, '08:50');
    const res = await arriveOf(w.world.app, w.desk.cookie, first.id, command(w.clock));
    const ticket = Ticket.parse(res.json<{ ticket: unknown }>().ticket);
    const came = moved(res).entry;
    await arrived(w, second.id);
    expect((await statusOf(first.id)).allowed.noShow).toBe(true);

    // An hour later the first is gone.
    await moveTo(w, '09:50');
    const gone = await left(first.id);
    expect(gone.entry).toMatchObject({ status: 'no_show', noShowBy: 'manual', ahead: null });
    expect(gone.card.waiting.map((e) => e.appointmentId)).toEqual([second.id]);
    expect(gone.card.counts).toMatchObject({ waiting: 1, done: 0, noShow: 1 });
    expect(await db().$count(visit, eq(visit.appointmentId, first.id))).toBe(0);
    // OD-178.
    const page = publicStatus(await publicOf(w.world.app, tokenOf(ticket.url)));
    expect(page).toMatchObject({ state: 'done', ticketNumber: came.ticketNumber });

    // The wrong row was pressed: the patient has their number, their time and their place.
    const undone = await arrived(w, first.id);
    expect(undone.entry).toMatchObject({
      status: 'waiting',
      ticketNumber: came.ticketNumber,
      arrivedAt: came.arrivedAt,
      noShowBy: null,
      ahead: 0,
    });
    expect(undone.card.waiting.map((e) => e.appointmentId)).toEqual([first.id, second.id]);
    for (const { id } of [first, second]) await left(id);
  });

  it('lets the card move on to the evening shift', async () => {
    const last = await slotAt(w, doctor.membershipId, '12:50');
    await moveTo(w, '12:45');
    await arrived(w, last.id);
    await moveTo(w, '14:05');
    expect((await card()).occurrence.mode).toBe('slot');
    await left(last.id);
    expect((await card()).occurrence.mode).toBe('queue');
  });
});

describe('a row left waiting on a finished day', () => {
  it('is closed by the system once no device can send for it', async () => {
    const other = await w.doctor();
    const { id } = await queueBooking(w, other.membershipId);
    await moveTo(w, '14:10');
    await arrived(w, id);
    await today(w);
    expect((await statusOf(id)).status).toBe('waiting');
    // Yesterday's: a device without internet since then may still say it was called.
    await back(id, 24);
    await today(w);
    expect((await statusOf(id)).status).toBe('waiting');
    await back(id, 24);
    // Its shift ended 41 hours ago.
    expect(41).toBeGreaterThan(OFFLINE_COMMAND_RULES.maxAgeHours);
    await today(w);
    const closed = await statusOf(id);
    expect(closed.status).toBe('no_show');
    expect(closed.history.find((h) => h.action === 'no_show')).toMatchObject({
      actorKind: 'system',
    });
  });
});
