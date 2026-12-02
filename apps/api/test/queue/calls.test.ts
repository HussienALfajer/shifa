// Spec A-05 criteria 2, 9, 10, 30, 31, 35 (slice A-05-04; contract rows «التالي», Undo «التالي»,
// Recall, Call a patient now, Back to waiting, Reopen): «التالي» calls the first waiting patient
// into the room (before the shift too, G6) and finishes the one there; with nobody waiting it
// only finishes («إنهاء الحالي», `call` null); with nobody at all 409 `nobody_waiting`. A press
// decided on an older card after another call answers 409 `already_called` with the card and that
// call (G5); a replayed command answers the same call. The undo works for 8 s while nothing else
// changed (I8); recall waits 10 s (G24) and counts (I6); a waiting patient is called by hand (409
// `stale` on an old card, `invalid_transition` when not waiting); back to waiting puts the patient
// first (G14); a done visit reopens the same day and the patient in the room goes first. A doctor
// reaches their own queue only (another's: 404), the accountant none (403). Each write leaves
// history and audit rows with ids, numbers and keys, never a name; the board shows the call.
import { QueueCall, QueueCard } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  backOf,
  callEntryOf,
  called,
  callsOf,
  carded,
  nextOf,
  recalled,
  recallOf,
  reopenOf,
  undoOf,
} from './call-support.ts';
import { order, staleCard } from './order-support.ts';
import {
  arrived,
  cardOf,
  command,
  type DayWorld,
  dayWorld,
  errorOf,
  eventsOf,
  type Member,
  moved,
  moveTo,
  queueAudit,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let samer: Member;
let accountant: Member;
let queueId = '';
const ids: Record<string, string> = {};
const names: string[] = [];

beforeAll(async () => {
  w = await dayWorld(2026_12_61);
  doctor = await w.doctor();
  samer = await w.doctor();
  accountant = await w.member('accountant');
  for (const [key, time] of [
    ['a', '09:00'],
    ['b', '09:10'],
    ['c', '09:20'],
    ['d', '09:30'],
    ['e', '09:40'],
  ] as const) {
    ids[key] = (await slotAt(w, doctor.membershipId, time)).id;
  }
  await moveTo(w, '08:40');
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const id = (key: string) => ids[key] ?? '';

async function card(): Promise<QueueCard> {
  return cardOf(await today(w), doctor.membershipId);
}

describe('«التالي» with nobody there', () => {
  it('answers 409 nobody_waiting', async () => {
    const res = await nextOf(w, w.desk.cookie, queueId);
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('nobody_waiting');
  });
});

describe('«التالي»', () => {
  let first: QueueCall;

  beforeAll(async () => {
    for (const key of ['a', 'b', 'c', 'd']) {
      names.push((await arrived(w, id(key))).entry.patient.displayName);
    }
  });

  it('calls the first waiting patient before the shift starts, to the doctor by name', async () => {
    const before = await card();
    const ticket = before.waiting[0]?.ticketNumber;
    const res = called(await nextOf(w, w.desk.cookie, queueId, { expectVersion: before.version }));
    expect(res.done).toBeNull();
    expect(res.call).not.toBeNull();
    first = QueueCall.parse(res.call);
    expect(first).toMatchObject({ queueId, ticketNumber: ticket, recall: false });
    expect(first.label).toBe(before.doctor.name);
    expect(res.card.inRoom?.appointmentId).toBe(id('a'));
    expect(res.card.inRoom?.status).toBe('in_room');
    expect(res.card.inRoom?.calledAt).toBe(first.at);
    expect(res.card.inRoom?.inRoomSince).toBe(first.at);
    expect(order(res.card)).toEqual([id('b'), id('c'), id('d')]);
    expect(res.card.lastCall?.number).toBe(ticket);
    expect(res.card.version).toBeGreaterThan(before.version);
  });

  it('gives each waiting patient an expected time, in order', async () => {
    const c = await card();
    const times = c.waiting.map((e) => e.expectedAt);
    expect(times.every((t) => t !== null)).toBe(true);
    const ms = times.map((t) => new Date(t ?? '').getTime());
    expect([...ms].sort((x, y) => x - y)).toEqual(ms);
  });

  it('answers a press decided on the older card with 409 already_called, the card and call', async () => {
    const stale = (await card()).version - 1;
    const res = await nextOf(w, w.desk.cookie, queueId, { expectVersion: stale });
    expect(res.statusCode).toBe(409);
    const error = res.json<{ error: { code: string; card: unknown; call: unknown } }>().error;
    expect(error.code).toBe('already_called');
    expect(QueueCall.parse(error.call).callId).toBe(first.callId);
    expect(QueueCard.parse(error.card).inRoom?.appointmentId).toBe(id('a'));
    expect((await callsOf(queueId)).filter((c) => c.kind === 'call')).toHaveLength(1);
  });

  it('answers a replayed command with the same call, acting once', async () => {
    const c = await card();
    const payload = command(w.clock, { expectVersion: c.version });
    const a = called(await nextOf(w, w.desk.cookie, queueId, {}, payload));
    const b = called(await nextOf(w, w.desk.cookie, queueId, {}, payload));
    expect(a.call?.callId).toBe(b.call?.callId);
    expect(a.done?.appointmentId).toBe(id('a'));
    expect(b.card.inRoom?.appointmentId).toBe(id('b'));
    expect((await callsOf(queueId)).filter((r) => r.kind === 'call')).toHaveLength(2);
  });

  it('writes history and audit rows without names', async () => {
    const a = await eventsOf(w.clinic.clinicId, id('a'));
    expect(a.map((e) => e.kind)).toEqual(expect.arrayContaining(['arrived', 'called', 'done']));
    const audit = (await queueAudit(w.clinic.clinicId)).filter((r) =>
      ['queue.called', 'queue.done'].includes(r.event),
    );
    expect(audit.filter((r) => r.event === 'queue.called')).toHaveLength(2);
    expect(audit.filter((r) => r.event === 'queue.done')).toHaveLength(1);
    const text = JSON.stringify([a, audit]);
    for (const name of names) expect(text).not.toContain(name);
  });
});

describe('recall', () => {
  it('waits 10 s after the last call (429 recall_too_soon)', async () => {
    const res = await recallOf(w, w.desk.cookie, queueId);
    expect(res.statusCode).toBe(429);
    expect(errorOf(res).code).toBe('recall_too_soon');
  });

  it('calls the patient in the room again and counts', async () => {
    w.clock.advanceBy(11_000);
    const res = recalled(await recallOf(w, w.desk.cookie, queueId));
    expect(res.call.recall).toBe(true);
    expect(res.call.ticketNumber).toBe(res.card.inRoom?.ticketNumber);
    expect(res.card.inRoom?.recallCount).toBe(1);
    w.clock.advanceBy(11_000);
    expect(recalled(await recallOf(w, w.desk.cookie, queueId)).card.inRoom?.recallCount).toBe(2);
    const history = (await eventsOf(w.clinic.clinicId, id('b'))).filter(
      (e) => e.kind === 'recalled',
    );
    expect(history).toHaveLength(2);
  });
});

describe('undo of «التالي»', () => {
  it('puts the called patient back first and the previous one back in the room', async () => {
    w.clock.advanceBy(60_000);
    const res = called(await nextOf(w, w.desk.cookie, queueId));
    expect(res.card.inRoom?.appointmentId).toBe(id('c'));
    w.clock.advanceBy(5_000);
    const undone = carded(await undoOf(w, w.desk.cookie, res.call?.callId ?? ''));
    expect(undone.card.inRoom?.appointmentId).toBe(id('b'));
    expect(undone.card.inRoom?.status).toBe('in_room');
    expect(order(undone.card)).toEqual([id('c'), id('d')]);
    const audit = (await queueAudit(w.clinic.clinicId)).filter(
      (r) => r.event === 'queue.call_undone',
    );
    expect(audit).toHaveLength(1);
  });

  it('refuses after 8 s (409 undo_expired)', async () => {
    const res = called(await nextOf(w, w.desk.cookie, queueId));
    w.clock.advanceBy(9_000);
    const late = await undoOf(w, w.desk.cookie, res.call?.callId ?? '');
    expect(late.statusCode).toBe(409);
    expect(errorOf(late).code).toBe('undo_expired');
  });

  it('refuses once anything changed since (409 undo_expired)', async () => {
    const res = called(await nextOf(w, w.desk.cookie, queueId));
    await arrived(w, id('e'));
    const late = await undoOf(w, w.desk.cookie, res.call?.callId ?? '');
    expect(late.statusCode).toBe(409);
    expect(errorOf(late).code).toBe('undo_expired');
  });
});

describe('back to waiting, a patient called by hand, reopen', () => {
  it('sends the patient in the room back first among the waiting', async () => {
    const c = await card();
    const inRoom = c.inRoom?.appointmentId ?? '';
    const res = moved(await backOf(w, w.desk.cookie, inRoom));
    expect(res.entry.status).toBe('waiting');
    expect(res.card.inRoom).toBeNull();
    expect(order(res.card)[0]).toBe(inRoom);
  });

  it('refuses back to waiting for a patient not in the room', async () => {
    const res = await backOf(w, w.desk.cookie, id('a'));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'invalid_transition', status: 'done' });
  });

  it('answers 409 stale with the card for a call on an older card', async () => {
    const c = await card();
    const res = await callEntryOf(w, w.desk.cookie, id('e'), c.version - 1);
    expect(res.statusCode).toBe(409);
    expect(staleCard(res).card.version).toBe(c.version);
  });

  it('calls a chosen waiting patient now', async () => {
    const c = await card();
    const res = called(await callEntryOf(w, w.desk.cookie, id('e'), c.version));
    expect(res.card.inRoom?.appointmentId).toBe(id('e'));
    expect(res.call?.ticketNumber).toBe(res.card.inRoom?.ticketNumber);
    expect(res.done).toBeNull();
  });

  it('refuses to call a patient who is not waiting', async () => {
    const c = await card();
    const res = await callEntryOf(w, w.desk.cookie, id('a'), c.version);
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'invalid_transition', status: 'done' });
  });

  it('reopens a done visit: back in the room, the one there first among the waiting', async () => {
    const res = moved(await reopenOf(w, w.desk.cookie, id('a')));
    expect(res.entry.status).toBe('in_room');
    expect(res.card.inRoom?.appointmentId).toBe(id('a'));
    expect(order(res.card)[0]).toBe(id('e'));
    const history = (await eventsOf(w.clinic.clinicId, id('a'))).map((e) => e.kind);
    expect(history).toContain('done_undone');
  });

  it('refuses to reopen a visit that is not done', async () => {
    const res = await reopenOf(w, w.desk.cookie, id('e'));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('invalid_transition');
  });
});

describe('who calls', () => {
  it('lets a doctor call their own queue', async () => {
    const res = await nextOf(w, doctor.cookie, queueId);
    expect(res.statusCode).toBe(200);
  });

  it('hides another doctor’s queue (404) and refuses the accountant (403)', async () => {
    expect((await nextOf(w, samer.cookie, queueId)).statusCode).toBe(404);
    expect((await nextOf(w, accountant.cookie, queueId)).statusCode).toBe(403);
    expect((await recallOf(w, samer.cookie, queueId)).statusCode).toBe(404);
    expect((await backOf(w, samer.cookie, id('a'))).statusCode).toBe(404);
  });

  it('answers 404 for an unknown queue', async () => {
    const res = await nextOf(w, w.desk.cookie, '00000000-0000-4000-8000-000000000001');
    expect(res.statusCode).toBe(404);
  });
});

describe('the day summary', () => {
  it('shows the average wait once patients were called', async () => {
    const body = await today(w);
    expect(body.summary.avgWaitMinutes).not.toBeNull();
    expect(body.summary.inRoom).toBe(1);
  });
});
