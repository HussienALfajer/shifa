// Spec A-05 criteria 1, 31, 32, 36 (slice A-05-02; contract rows «الدور اليوم», no shifts, the
// summary, the search, the doctor's list): one card per doctor with an occurrence today (the
// current one, else the next, else the last), holding its appointments of every source by status;
// no shifts → `hasShiftsToday: false`; the summary counts the day; the search finds today's
// appointments by name, file number or last phone digits (text in the body, 400 `too_short` for
// fewer than four digits) with «حضر» offered to who may arrive; the list answers every status of
// the occurrence; a doctor sees only their own card and list; the accountant and a support session
// read without actions; another branch's id answers 404.
import { QueueList, QueueSearchResult } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detail } from '../appointments/lifecycle-support.ts';
import {
  arrived,
  cardOf,
  command,
  type DayWorld,
  dayWorld,
  errorOf,
  get,
  type Member,
  moved,
  moveTo,
  noShowOf,
  post,
  queueBooking,
  slotAt,
  today,
  todayOf,
  ZONE,
} from './support.ts';

let w: DayWorld;
let samer: Member;
let lina: Member;
let ids: { a: string; b: string; c: string; q: string };

beforeAll(async () => {
  w = await dayWorld(2026_12_45);
  samer = await w.doctor();
  lina = await w.doctor();
  const a = await slotAt(w, samer.membershipId, '09:00');
  const b = await slotAt(w, samer.membershipId, '09:30');
  const c = await slotAt(w, samer.membershipId, '10:00');
  const q = await queueBooking(w, samer.membershipId);
  ids = { a: a.id, b: b.id, c: c.id, q: q.id };
  await moveTo(w, '09:10');
  await arrived(w, a.id);
  moved(await noShowOf(w.world.app, w.desk.cookie, b.id, command(w.clock)));
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('GET /queue/today', () => {
  it('answers a card per doctor with today’s occurrence, by status', async () => {
    const body = await today(w);
    expect(body.timeZone).toBe(ZONE);
    expect(body.hasShiftsToday).toBe(true);
    expect(body.now).toBe(w.clock.now().toISOString());
    const card = cardOf(body, samer.membershipId);
    expect(card.state).toBe('live');
    expect(card.occurrence).toMatchObject({ mode: 'slot', capacity: null });
    expect(card.waiting.map((e) => e.appointmentId)).toEqual([ids.a]);
    expect(card.notArrived.map((e) => e.appointmentId)).toEqual([ids.c]);
    expect(card.notArrivedCount).toBe(1);
    expect(card.exits.map((e) => e.appointmentId)).toEqual([ids.b]);
    expect(card.counts).toEqual({ waiting: 1, done: 0, noShow: 1 });
    expect(card.inRoom).toBeNull();
    expect(card.nextOccurrence).toMatchObject({ mode: 'queue', bookedCount: 1 });
    expect(card.waiting[0]?.patient.displayName).toEqual(expect.any(String));
    // Lina has shifts and no bookings: her card is empty.
    const empty = cardOf(body, lina.membershipId);
    expect(empty.waiting).toEqual([]);
    expect(empty.notArrivedCount).toBe(0);
    expect(body.summary).toMatchObject({ waiting: 1, inRoom: 0, done: 0, noShow: 1 });
    expect(body.screens).toEqual([]);
  });

  it('shows a doctor their own card only', async () => {
    const body = await today(w, samer.cookie);
    expect(body.cards.map((c) => c.doctor.memberId)).toEqual([samer.membershipId]);
  });

  it('lets the accountant read', async () => {
    const accountant = await w.member('accountant');
    const body = await today(w, accountant.cookie);
    expect(body.cards.length).toBe(2);
    const res = await post(
      w.world.app,
      `/appointments/${ids.c}/arrive`,
      command(w.clock),
      accountant.cookie,
    );
    expect(res.statusCode).toBe(403);
  });

  it('answers 404 for a branch the member does not hold', async () => {
    const other = await w.world.clinic();
    const res = await todayOf(w.world.app, w.desk.cookie, other.branchId);
    expect(res.statusCode).toBe(404);
  });

  it('answers no shifts on a day nobody works', async () => {
    const empty = await w.world.clinic();
    const res = await todayOf(w.world.app, empty.owner.cookie, empty.branchId);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ hasShiftsToday: false, cards: [] });
  });
});

describe('POST /queue/search', () => {
  it('finds today’s appointments by file number, with «حضر» offered', async () => {
    const d = await detail(w.world.app, w.desk.cookie, ids.c);
    const res = await post(
      w.world.app,
      '/queue/search',
      { branchId: w.clinic.branchId, text: String(d.patient.fileNumber) },
      w.desk.cookie,
    );
    expect(res.statusCode).toBe(200);
    const body = QueueSearchResult.parse(res.json());
    const item = body.items.find((i) => i.appointmentId === ids.c);
    expect(item).toMatchObject({
      status: 'booked',
      doctor: { memberId: samer.membershipId },
      actions: { arrive: true },
    });
  });

  it('finds by the last phone digits and masks the rest', async () => {
    const d = await detail(w.world.app, w.desk.cookie, ids.a);
    const tail = d.patient.contactPhone.slice(-4);
    const res = await post(
      w.world.app,
      '/queue/search',
      { branchId: w.clinic.branchId, text: tail },
      w.desk.cookie,
    );
    const body = QueueSearchResult.parse(res.json());
    const item = body.items.find((i) => i.appointmentId === ids.a);
    expect(item?.phoneMasked).toContain(tail);
    expect(item?.phoneMasked).toContain('•');
    expect(item?.actions.arrive).toBe(false);
  });

  it('refuses fewer than four digits', async () => {
    const res = await post(
      w.world.app,
      '/queue/search',
      { branchId: w.clinic.branchId, text: '12' },
      w.desk.cookie,
    );
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({
      error: { code: 'validation_failed', details: [{ path: 'body.text', reason: 'too_short' }] },
    });
  });
});

describe('GET /queue/:queueId/list', () => {
  it('answers every status of the occurrence, own card only for a doctor', async () => {
    const card = cardOf(await today(w), samer.membershipId);
    const res = await get(w.world.app, `/queue/${card.queueId}/list`, w.desk.cookie);
    expect(res.statusCode).toBe(200);
    const list = QueueList.parse(res.json());
    expect(list.entries.map((e) => e.appointmentId).sort()).toEqual([ids.a, ids.b, ids.c].sort());
    const own = await get(w.world.app, `/queue/${card.queueId}/list`, samer.cookie);
    expect(own.statusCode).toBe(200);
    const theirs = await get(w.world.app, `/queue/${card.queueId}/list`, lina.cookie);
    expect(theirs.statusCode).toBe(404);
    expect(errorOf(theirs).code).toBe('not_found');
  });

  it('answers 404 for an unknown queue', async () => {
    const res = await get(
      w.world.app,
      '/queue/0f4e8c1a-1b2c-5d3e-8f90-123456789abc/list',
      w.desk.cookie,
    );
    expect(res.statusCode).toBe(404);
  });
});
