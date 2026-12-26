// An outage that spans a doctor's two shifts (spec A-05 criterion 22; audit SCH-03): the device took
// its snapshot at 13:30 (shifts 09:00–14:00 and 17:00–21:00) and has had no internet since. The
// board shows the shift the server would show at that hour; the search, «حضر», «التالي» and a
// walk-in work on the evening's.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type LocalDay, localDay } from '../src/offline/local-day.ts';
import type { Twin } from '../src/offline/outbox.ts';
import { searchLocal } from '../src/offline/search.ts';
import {
  applyChanges,
  deleteStore,
  enqueue,
  type OfflineDb,
  openStore,
  pendingCommands,
  putSnapshot,
  readMeta,
  readStored,
} from '../src/offline/store.ts';
import { dayLists } from '../src/offline/ticket.ts';
import { makeTwins } from '../src/offline/twins.ts';
import { offlineDoctors, queueWalkIn } from '../src/queue/walk-in/offline.tsx';
import { must } from './a03-support.ts';
import { AID, BRANCH } from './a04-support.ts';
import {
  at,
  type Card,
  DATE,
  dimaCard,
  E_BOOKED,
  E_FIRST,
  entry,
  FOLLOW,
  Q_DIMA,
  Q_SAMER,
  SAMER,
  samerCard,
} from './a05-board-support.ts';
import { appointmentOf, changes, KEY, snapshot } from './a05o-support.ts';

const Q_EVENING = AID(190);
const EVENING_1 = AID(191);
const EVENING_2 = AID(192);

const booked = (id: string, number: number) =>
  entry(id, `مراجع ${'أبت'.charAt(number - 1)}`, {
    status: 'booked',
    ticketNumber: number,
    slotStart: null,
  });

/** The morning over but for who waits there. */
const morning = (waiting: Card['waiting'] = []): Card =>
  samerCard({
    occurrence: { ...samerCard().occurrence, end: at('14:00') },
    autoNoShowAt: at('15:00'),
    inRoom: null,
    waiting,
    notArrived: [],
    notArrivedCount: 0,
    counts: { waiting: waiting.length, done: 12, noShow: 1 },
  });

const evening = (): Card =>
  samerCard({
    queueId: Q_EVENING,
    occurrence: {
      date: DATE,
      start: at('17:00'),
      end: at('21:00'),
      mode: 'queue',
      capacity: 20,
      taken: 2,
    },
    autoNoShowAt: at('22:00'),
    state: 'before',
    delay: null,
    inRoom: null,
    waiting: [],
    notArrived: [booked(EVENING_1, 1), booked(EVENING_2, 2)],
    notArrivedCount: 2,
    exits: [],
    counts: { waiting: 0, done: 0, noShow: 0 },
    lastCall: null,
  });

const at1330 = (waiting: Card['waiting'] = []) => {
  const cards = [morning(waiting), evening(), dimaCard()];
  const all = cards.flatMap((c) => [...c.waiting, ...c.notArrived].map((e) => ({ c, e })));
  const base = snapshot();
  const [chart] = base.patients;
  if (!chart) throw new Error('chart');
  return snapshot({
    now: at('13:30'),
    cards,
    appointments: all.map(({ c, e }) => appointmentOf(c, e)),
    patients: all.map(({ e }) => ({ ...chart, ...e.patient, ageYears: 30 })),
    counters: [
      ...base.counters,
      { queueId: Q_EVENING, memberId: SAMER.memberId, nextTicketNumber: 3 },
    ],
  });
};

let db: OfflineDb;

beforeEach(async () => {
  db = await openStore(KEY);
});

afterEach(async () => {
  db.close();
  await deleteStore(KEY);
});

async function dayAt(time: string): Promise<LocalDay> {
  const stored = await readStored(db);
  if (!stored) throw new Error('no day');
  return localDay(stored, await pendingCommands(db), Date.parse(at(time)));
}

const samerOf = (day: LocalDay) =>
  day.day.cards.filter((c) => c.doctor.memberId === SAMER.memberId);
const env = (time: string) => ({ commandId: crypto.randomUUID(), deviceTime: at(time) });
const queued = (time: string, { type, payload, view }: Twin) =>
  enqueue(db, { ...env(time), type, payload }, view ?? { number: null });

describe('the shift shown', () => {
  it('is one card a doctor, by the server’s rule and the device’s clock', async () => {
    await putSnapshot(db, at1330());
    // Until the morning's automatic no-show (its end + 1 h), then the evening's.
    expect(samerOf(await dayAt('14:30')).map((c) => c.queueId)).toEqual([Q_SAMER]);
    const day = await dayAt('17:05');
    expect(samerOf(day).map((c) => [c.queueId, c.state])).toEqual([[Q_EVENING, 'live']]);
    expect(day.day.cards.map((c) => c.queueId)).toContain(Q_DIMA);
    // The summary counts the whole day.
    expect(day.day.summary.done).toBe(12);
  });

  it('stays on the morning while someone waits there', async () => {
    await putSnapshot(db, at1330([entry(E_FIRST, 'أ', { status: 'waiting', ticketNumber: 13 })]));
    expect(samerOf(await dayAt('17:05')).map((c) => c.queueId)).toEqual([Q_SAMER]);
  });

  it('is read again from the server when the shown card turns, not an hour before', async () => {
    await putSnapshot(db, { ...at1330(), cards: [morning(), evening()] });
    expect((await readMeta(db))?.nextSnapshotAt).toBe(at('15:00'));
  });
});

describe('the evening shift, after an outage since 13:30', () => {
  it('finds its patients, records who came, and calls them', async () => {
    await putSnapshot(db, at1330());
    let day = await dayAt('17:05');
    const name = must(day.entries.get(EVENING_2)?.entry, 'entry').patient.displayName;
    const found = searchLocal(day, name);
    const items = found.kind === 'ok' ? found.value.items : [];
    expect(items.find((i) => i.appointmentId === EVENING_2)).toMatchObject({
      actions: { arrive: true },
      doctor: SAMER,
    });
    const card = must(samerOf(day)[0], 'card');
    const came = await makeTwins(db, day).arrive(card, EVENING_2)();
    await queued('17:05', came);
    day = await dayAt('17:06');
    const waiting = must(samerOf(day)[0], 'card');
    expect(waiting.waiting.map((e) => [e.appointmentId, e.ticketNumber])).toEqual([[EVENING_2, 2]]);
    const next = makeTwins(db, day).next(waiting);
    await queued('17:07', next);
    day = await dayAt('17:08');
    expect(samerOf(day)[0]?.inRoom?.appointmentId).toBe(EVENING_2);
  });

  it('takes a walk-in with a number of the evening', async () => {
    await putSnapshot(db, at1330());
    const day = await dayAt('17:05');
    const doctors = offlineDoctors(day).filter((d) => d.memberId === SAMER.memberId);
    expect(doctors).toMatchObject([{ queueId: Q_EVENING, available: true }]);
    const doctor = must(doctors[0], 'doctor');
    const patient = must(day.patients.values().next().value, 'chart');
    const walkIn = { branchId: BRANCH, doctor, typeId: FOLLOW.id };
    const saved = await queueWalkIn(db, day, env('17:05'), walkIn, { chosen: patient });
    expect(saved.number).toBe('م3');
    const [card] = samerOf(await dayAt('17:06'));
    expect(card?.queueId).toBe(Q_EVENING);
    expect(card?.waiting.map((e) => e.ticketNumber)).toEqual([3]);
  });

  it('records an evening patient while the morning’s card is shown, in the evening’s queue', async () => {
    await putSnapshot(db, at1330([entry(E_FIRST, 'أ', { status: 'waiting', ticketNumber: 13 })]));
    let day = await dayAt('16:50');
    const shown = must(samerOf(day)[0], 'card');
    expect(shown.queueId).toBe(Q_SAMER);
    const came = await makeTwins(db, day).arrive(shown, EVENING_1)();
    // A queue booking keeps its own number: none is minted from the morning's.
    expect(came.payload.provisionalTicketNumber).toBeUndefined();
    await queued('16:50', came);
    day = await dayAt('16:51');
    expect(day.entries.get(EVENING_1)).toMatchObject({
      queueId: Q_EVENING,
      entry: { status: 'waiting', ticketNumber: 1 },
    });
  });

  it('prints both shifts’ lists', async () => {
    await putSnapshot(db, at1330());
    const lists = dayLists(await dayAt('17:05')).filter(
      (l) => l.doctor.memberId === SAMER.memberId,
    );
    expect(lists.map((l) => l.queueId)).toEqual([Q_SAMER, Q_EVENING]);
  });
});

describe('a doctor’s change', () => {
  it('replaces the cards of all their shifts', async () => {
    await putSnapshot(db, at1330());
    const late = booked(E_BOOKED, 3);
    const cards = [morning(), { ...evening(), notArrived: [late], version: 9 }];
    const data = { cards, counters: [] };
    const id = SAMER.memberId;
    await applyChanges(db, changes([{ entity: 'doctor', id, op: 'upsert', data }]));
    const day = await dayAt('17:05');
    expect(samerOf(day).map((c) => [c.queueId, c.version])).toEqual([[Q_EVENING, 9]]);
    expect(day.entries.get(E_BOOKED)?.queueId).toBe(Q_EVENING);
  });
});
