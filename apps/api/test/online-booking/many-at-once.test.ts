// More bookings at once than the API's pool holds (spec A-11a criteria 21, 23; slice A-11a-04): fifty
// for one time by the web and by reception, and twenty numbers of one evening. On a slow machine some
// wait past the pool's limit for a connection and hear 503 `service_unavailable` (OD-243): nothing of
// theirs was done, and who asks again hears of the time or gets the next number.
import { BookedAppointment } from '@shifa/contracts';
import { appointment } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { book, bookingBody, chartId } from '../appointments/support.ts';
import { db } from '../public-page/support.ts';
import {
  at,
  confirmBody,
  confirmOf,
  DAY,
  evening,
  holdOf,
  NEXT_DAY,
  type OnlineWorld,
  ok,
  onlineWorld,
  type Patient,
  said,
  slot,
  type When,
} from './support.ts';

let w: OnlineWorld;
beforeAll(async () => {
  w = await onlineWorld(1110);
});
afterAll(async () => {
  await w.app.app.close();
});

/** Holds and confirms; the first refusal is the answer. */
async function online(p: Patient, when: When): Promise<LightMyRequestResponse> {
  const hold = await holdOf(w, p.browser, when);
  return hold.statusCode >= 300 ? hold : confirmOf(p, confirmBody(hold.json<{ id: string }>().id));
}
const answerOf = (r: LightMyRequestResponse) =>
  r.statusCode === 201 ? 'booked' : said(r).join(' ');
const TAKEN = '409 slot_taken';
const BUSY = '503 service_unavailable';
/** The shortest wait that ends in `BUSY`: a lock's (`LOCK_TIMEOUT_MS` of `@shifa/db`, OD-243). */
const LOCK_WAIT_MS = 3_000;

describe('many at once', () => {
  it('fifty for one time, by the web and by reception: one is booked', async () => {
    const start = at(NEXT_DAY, '12:50');
    const { membershipId: doctorId } = w.dentist;
    const where = { doctorId, branchId: w.clinic.branchId, typeId: w.typeId };
    const patients = await Promise.all(Array.from({ length: 25 }, () => w.patient()));
    const charts: string[] = [];
    for (let i = 0; i < 25; i += 1) charts.push(await chartId(w.world, w.clinic));
    const senders = [
      ...patients.map((p) => () => online(p, slot('12:50', NEXT_DAY))),
      ...charts.map((patientId) => {
        const body = bookingBody({ patientId, ...where, start });
        return () => book(w.app, w.desk.cookie, body);
      }),
    ];
    const answers = (await Promise.all(senders.map((send) => send()))).map(answerOf);
    // Any other answer fails, and is named.
    expect(answers.filter((a) => a !== TAKEN && a !== BUSY)).toEqual(['booked']);
    for (const [i, send] of senders.entries()) {
      if (answers[i] === BUSY) expect(answerOf(await send())).toBe(TAKEN);
    }
    const rows = await db()
      .select()
      .from(appointment)
      .where(eq(appointment.startsAt, new Date(start)));
    expect(rows).toHaveLength(1);
  });

  it('twenty numbers at once are twenty numbers', async () => {
    const when = evening(addDays(DAY, 3));
    const patients = await Promise.all(Array.from({ length: 20 }, () => w.patient()));
    const waited: number[] = [];
    const all = await Promise.all(
      patients.map(async (p, i) => {
        const sent = performance.now();
        const answer = await online(p, when);
        waited[i] = performance.now() - sent;
        return answer;
      }),
    );
    const numberOf = (r: LightMyRequestResponse) =>
      BookedAppointment.parse(ok(r)).queue?.number ?? 0;
    const busy = patients.filter((_, i) => all[i] && answerOf(all[i]) === BUSY);
    // How many are refused depends on the machine: a doctor's online bookings go one at a time, and
    // each waits for the pool (5 s) and for its turn (3 s) in both of its requests. What the design
    // promises on any machine is that nobody is turned away before the shorter wait is over, so a
    // server that refuses instead of queueing fails here however few it refuses…
    const early = waited.filter(
      (ms, i) => all[i] && answerOf(all[i]) === BUSY && ms < LOCK_WAIT_MS,
    );
    expect(early).toEqual([]);
    // …and that those in line do get through while the others wait: one alone would be no line.
    expect(all.length - busy.length).toBeGreaterThan(1);
    const numbers = all
      .filter((r) => answerOf(r) !== BUSY)
      .map(numberOf)
      .sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 20 - busy.length }, (_, i) => i + 1));
    // They book after the others, and take the numbers that follow: none was lost or given twice.
    for (const p of busy) numbers.push(numberOf(await online(p, when)));
    expect(numbers).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});
