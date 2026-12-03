// Spec A-05 criterion 16 (slice A-05-07; contract row "Public QR page" «Your turn»; OD-178,
// I22, G25): anyone holding a ticket's QR reads `GET /public/queue/:token` without signing in and
// sees the place only: the state (`waiting`, `called` in the room, `done` after the visit or a
// no-show after arrival, `cancelled`), the number, the number in the room, `ahead` and the
// expected time as the board shows them, the doctor's delay, the branch's phone, the refresh
// interval, and whether the ticket was printed offline. The link lives until the end of the
// branch's day: 410 `expired` then for two days, 404 after. A token of the offline format not yet
// synced answers 404 `not_synced` on its day and the day after, 410 before. Anything that is not a
// token answers 404. Every answer, errors too, is `no-store`, `noindex` and `no-referrer`.
import { appointment } from '@shifa/db';
import { superuserDb, testDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NO_PERSON } from '../../src/access/index.ts';
import { registerProvisionalToken } from '../../src/modules/queue/tickets.ts';
import { addDays, dayBounds } from '../../src/modules/scheduling/index.ts';
import { patch } from '../scheduling/support.ts';
import { delayOf, nextOf } from './call-support.ts';
import {
  type PublicWorld,
  publicOf,
  publicStatus,
  publicWorld,
  tokenOf,
} from './public-support.ts';
import { cardOf, DAY, type DayWorld, dayWorld, errorOf, today, ZONE } from './support.ts';

let w: DayWorld;
let p: PublicWorld;
let queueId = '';
const token = (i: number) => tokenOf(p.tickets[i]?.url ?? '');
const read = async (t: string) => publicStatus(await publicOf(w.world.app, t));
const compact = (date: string) => date.replaceAll('-', '');
const PROVISIONAL_TAIL = 'Pq7_xK2mZ0aB4cD6eF8gH1';

function expectPrivate(res: LightMyRequestResponse): void {
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
  expect(res.headers['referrer-policy']).toBe('no-referrer');
}

/** A status no queue move reaches from waiting, set as the superuser (a cancel with its fields). */
const setStatus = (id: string, status: 'no_show' | 'cancelled') =>
  superuserDb(workerDatabaseName())
    .update(appointment)
    .set(
      status === 'cancelled'
        ? { status, cancelReason: 'clinic', cancelledBy: w.desk.userId, cancelledAt: w.clock.now() }
        : { status },
    )
    .where(eq(appointment.id, id));

beforeAll(async () => {
  w = await dayWorld(2026_12_07_02);
  p = await publicWorld(w);
  queueId = cardOf(await today(w), p.doctor.membershipId).queueId;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('a waiting ticket', () => {
  it('shows its place as the board does, with the label and nothing in the room yet', async () => {
    const card = cardOf(await today(w), p.doctor.membershipId);
    const entry = card.waiting.find((e) => e.appointmentId === p.ids[1]);
    const res = await publicOf(w.world.app, token(1));
    expect(publicStatus(res)).toEqual({
      clinicName: p.tickets[1]?.clinicName,
      branchName: p.tickets[1]?.branchName,
      label: `${card.doctor.name} · ${p.roomName}`,
      state: 'waiting',
      ticketNumber: entry?.ticketNumber,
      nowNumber: null,
      ahead: 1,
      expectedAt: entry?.expectedAt,
      delayMinutes: null,
      clinicPhone: null,
      refreshSeconds: 20,
      provisionalOrigin: false,
    });
    expectPrivate(res);
  });

  it('says nobody is ahead of the first', async () => {
    expect((await read(token(0))).ahead).toBe(0);
  });

  it('gives the branch’s phone once the owner sets one', async () => {
    const phone = w.world.phone();
    const saved = await patch(w.world.app, `/branches/${w.clinic.branchId}`, { phone }, w.owner);
    expect(saved.statusCode).toBe(200);
    expect((await read(token(0))).clinicPhone).toBe(phone);
  });

  it('shows the doctor’s delay, and 0 once the doctor started', async () => {
    const late = await delayOf(w, w.desk.cookie, queueId, { minutes: 15, reason: 'late_start' });
    expect(late.statusCode).toBe(200);
    expect((await read(token(1))).delayMinutes).toBe(15);
    const started = await delayOf(w, w.desk.cookie, queueId, { started: true });
    expect(started.statusCode).toBe(200);
    expect((await read(token(1))).delayMinutes).toBe(0);
  });
});

describe('called, then done', () => {
  it('reads `called` in the room, and the next one sees that number and nobody ahead', async () => {
    expect((await nextOf(w, w.desk.cookie, queueId)).statusCode).toBe(200);
    const first = await read(token(0));
    expect(first).toMatchObject({
      state: 'called',
      ticketNumber: p.tickets[0]?.ticketNumber,
      nowNumber: p.tickets[0]?.ticketNumber,
      ahead: null,
      expectedAt: null,
    });
    expect(await read(token(1))).toMatchObject({
      state: 'waiting',
      nowNumber: p.tickets[0]?.ticketNumber,
      ahead: 0,
    });
  });

  it('reads `done` after the visit', async () => {
    expect((await nextOf(w, w.desk.cookie, queueId)).statusCode).toBe(200);
    expect(await read(token(0))).toMatchObject({ state: 'done', ahead: null, expectedAt: null });
    expect((await read(token(1))).state).toBe('called');
  });

  it('reads `done` for a no-show after arrival (OD-178), `cancelled` when cancelled', async () => {
    const id = p.ids[2] ?? '';
    await setStatus(id, 'no_show');
    expect(await read(token(2))).toMatchObject({ state: 'done', ahead: null });
    await setStatus(id, 'cancelled');
    expect(await read(token(2))).toMatchObject({ state: 'cancelled', ahead: null });
  });
});

describe('what is not a known token', () => {
  it('answers 404 `not_found` for anything not a token and for an unknown token', async () => {
    for (const t of ['abc', 'A'.repeat(21), 'A'.repeat(23), `x${'A'.repeat(21)}`, 'B'.repeat(22)]) {
      const res = await publicOf(w.world.app, t);
      expect(res.statusCode, t).toBe(404);
      expect(errorOf(res).code).toBe('not_found');
      expectPrivate(res);
    }
  });

  it('answers 404 `not_synced` for an offline ticket of today or yesterday, 410 before', async () => {
    for (const date of [DAY, addDays(DAY, -1)]) {
      const res = await publicOf(w.world.app, `p${compact(date)}${PROVISIONAL_TAIL}`);
      expect(res.statusCode, date).toBe(404);
      expect(errorOf(res).code).toBe('not_synced');
    }
    const old = await publicOf(w.world.app, `p${compact(addDays(DAY, -9))}${PROVISIONAL_TAIL}`);
    expect(old.statusCode).toBe(410);
    expect(errorOf(old).code).toBe('expired');
    expectPrivate(old);
  });
});

describe('a ticket printed offline', () => {
  it('reads by its own token once synced, and marks the entry’s server link too', async () => {
    const provisional = `p${compact(DAY)}${PROVISIONAL_TAIL}`;
    await testDb().withTenant({ tenantId: w.clinic.clinicId, userId: NO_PERSON }, (tx) =>
      registerProvisionalToken(tx, {
        tenantId: w.clinic.clinicId,
        appointmentId: p.ids[1] ?? '',
        queueId,
        date: DAY,
        zone: ZONE,
        token: provisional,
      }),
    );
    expect(await read(provisional)).toMatchObject({
      ticketNumber: p.tickets[1]?.ticketNumber,
      provisionalOrigin: true,
    });
    expect((await read(token(1))).provisionalOrigin).toBe(true);
    expect((await read(token(0))).provisionalOrigin).toBe(false);
  });
});

describe('the end of the branch’s day', () => {
  it('answers until the day ends, 410 `expired` for two days after, then 404', async () => {
    const end = dayBounds(DAY, ZONE).end.getTime();
    w.clock.advanceBy(end - w.clock.now().getTime() - 1000);
    expect((await publicOf(w.world.app, token(0))).statusCode).toBe(200);
    w.clock.advanceBy(1000);
    const gone = await publicOf(w.world.app, token(0));
    expect(gone.statusCode).toBe(410);
    expect(errorOf(gone).code).toBe('expired');
    expectPrivate(gone);
    w.clock.advanceBy(2 * 86_400_000 - 1000);
    expect((await publicOf(w.world.app, token(0))).statusCode).toBe(410);
    w.clock.advanceBy(2000);
    const after = await publicOf(w.world.app, token(0));
    expect(after.statusCode).toBe(404);
    expect(errorOf(after).code).toBe('not_found');
  });
});
