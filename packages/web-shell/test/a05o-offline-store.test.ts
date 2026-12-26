// Slice A-05-13 part 1 (spec A-05 criterion 21; contract rows "Keep today on the device" and
// "Changes since"): the device keeps its branch's today in IndexedDB, one database per clinic ×
// branch × member. A snapshot loads every store; changes replace whole rows in commit order
// (deletes too) and are asked again while `more`; a 410 takes a fresh snapshot; another branch day
// replaces the store only once the outbox is empty; a pull never loses a pending command (the
// local day re-applies it on top); the store is deleted at sign-out when empty, kept with pending
// commands and on 401; another clinic's store is never opened.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeForSignOut, dropOtherStores } from '../src/offline/lifetime.ts';
import { pull } from '../src/offline/pull.ts';
import {
  deleteStore,
  enqueue,
  markReviewed,
  type OfflineDb,
  openStore,
  outboxCount,
  pendingCommands,
  putSnapshot,
  readMeta,
  readStored,
  resultsOf,
  settle,
  trimToOutbox,
} from '../src/offline/store.ts';
import { BRANCH } from './a04-support.ts';
import { DIMA, E_BOOKED, E_FIRST, Q_SAMER, SAMER, samerCard } from './a05-board-support.ts';
import {
  applied,
  appointmentOf,
  CURSOR,
  changes,
  clientOn,
  commandOf,
  type FetchBench,
  fetchBench,
  KEY,
  OTHER_CLINIC,
  ok,
  refusal,
  snapshot,
} from './a05o-support.ts';

const SNAPSHOT = '/api/offline/snapshot';
const CHANGES = '/api/offline/changes';
/** 10:50 in Damascus on the snapshot's day. */
const NOW = Date.parse('2026-12-03T07:50:00.000Z');
const NEXT_DAY = Date.parse('2026-12-04T06:00:00.000Z');

let db: OfflineDb;
let bench: FetchBench;

beforeEach(async () => {
  db = await openStore(KEY);
  bench = fetchBench();
  bench.answers[SNAPSHOT] = () => ok(snapshot());
});

afterEach(async () => {
  db.close();
  await deleteStore(KEY);
  await deleteStore(OTHER_CLINIC);
});

const api = () => clientOn(bench);
const paths = () => bench.requests.map((r) => r.path);

describe('the snapshot', () => {
  it('is taken when the store is empty and loads every store', async () => {
    expect(await pull(api(), db, BRANCH, NOW)).toBe('snapshot');
    expect(bench.requests[0]?.url.searchParams.get('branchId')).toBe(BRANCH);
    const stored = await readStored(db);
    const shot = snapshot();
    expect(stored?.cards.map((c) => c.queueId).sort()).toEqual(
      shot.cards.map((c) => c.queueId).sort(),
    );
    expect(stored?.appointments).toHaveLength(shot.appointments.length);
    expect(stored?.patients).toHaveLength(shot.patients.length);
    expect(stored?.doctors).toHaveLength(2);
    expect(stored?.rooms).toHaveLength(2);
    expect(stored?.types).toHaveLength(1);
    expect(stored?.settings.doctors).toHaveLength(2);
    expect(stored?.counters.find((c) => c.queueId === Q_SAMER)?.nextTicketNumber).toBe(15);
    const meta = await readMeta(db);
    expect(meta).toMatchObject({ cursor: CURSOR, date: '2026-12-03', timeZone: 'Asia/Damascus' });
    expect(meta?.deviceId).toBe(snapshot().deviceId);
  });

  it('is not offered to a role without queue.offline (403)', async () => {
    bench.answers[SNAPSHOT] = () => refusal(403, 'forbidden');
    expect(await pull(api(), db, BRANCH, NOW)).toBe('forbidden');
    expect(await readStored(db)).toBeNull();
  });

  it('says no answer when the network fails, and keeps what it holds', async () => {
    await pull(api(), db, BRANCH, NOW);
    bench.answers[CHANGES] = () => Promise.reject(new TypeError('Failed to fetch'));
    expect(await pull(api(), db, BRANCH, NOW)).toBe('noAnswer');
    expect((await readStored(db))?.cards).toHaveLength(2);
  });
});

describe('the changes', () => {
  beforeEach(async () => {
    await pull(api(), db, BRANCH, NOW);
    bench.requests.length = 0;
  });

  it('are read from the cursor and replace whole rows in commit order', async () => {
    const moved = samerCard({ version: 9, waiting: [] });
    const booked = appointmentOf(samerCard(), samerCard().notArrived[0] ?? never());
    bench.answers[CHANGES] = () =>
      ok(
        changes([
          {
            entity: 'appointment',
            id: E_BOOKED,
            op: 'upsert',
            data: { ...booked, status: 'cancelled' },
          },
          {
            entity: 'appointment',
            id: E_BOOKED,
            op: 'upsert',
            data: { ...booked, status: 'confirmed' },
          },
          {
            entity: 'doctor',
            id: SAMER.memberId,
            op: 'upsert',
            data: {
              cards: [moved],
              counters: [{ queueId: Q_SAMER, memberId: SAMER.memberId, nextTicketNumber: 16 }],
            },
          },
        ]),
      );
    expect(await pull(api(), db, BRANCH, NOW)).toBe('changes');
    expect(bench.requests[0]?.url.searchParams.get('since')).toBe(CURSOR);
    const stored = await readStored(db);
    expect(stored?.appointments.find((a) => a.id === E_BOOKED)?.status).toBe('confirmed');
    expect(stored?.cards.find((c) => c.queueId === Q_SAMER)?.version).toBe(9);
    expect(stored?.counters.find((c) => c.queueId === Q_SAMER)?.nextTicketNumber).toBe(16);
    expect((await readMeta(db))?.cursor).toBe('2026-12-03.b.11');
  });

  it('deletes rows, a doctor’s card included', async () => {
    bench.answers[CHANGES] = () =>
      ok(
        changes([
          { entity: 'appointment', id: E_FIRST, op: 'delete', data: null },
          { entity: 'doctor', id: DIMA.memberId, op: 'delete', data: null },
        ]),
      );
    await pull(api(), db, BRANCH, NOW);
    const stored = await readStored(db);
    expect(stored?.appointments.some((a) => a.id === E_FIRST)).toBe(false);
    expect(stored?.cards.map((c) => c.doctor.memberId)).toEqual([SAMER.memberId]);
  });

  it('asks again at once while more changes wait', async () => {
    let asked = 0;
    bench.answers[CHANGES] = () => {
      asked += 1;
      return ok(changes([], { cursor: `2026-12-03.b.${String(20 + asked)}`, more: asked < 3 }));
    };
    await pull(api(), db, BRANCH, NOW);
    expect(asked).toBe(3);
    expect(bench.requests.map((r) => r.url.searchParams.get('since'))).toEqual([
      CURSOR,
      '2026-12-03.b.21',
      '2026-12-03.b.22',
    ]);
    expect((await readMeta(db))?.cursor).toBe('2026-12-03.b.23');
  });

  it('take a fresh snapshot after 410 cursor_too_old', async () => {
    bench.answers[CHANGES] = () => refusal(410, 'cursor_too_old');
    expect(await pull(api(), db, BRANCH, NOW)).toBe('snapshot');
    expect(paths()).toEqual([CHANGES, SNAPSHOT]);
  });

  it('take a fresh snapshot after the store was cut to what waits, the same day', async () => {
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
    expect(await trimToOutbox(db, NOW)).toBe(true);
    // The changes alone would leave the member who signs in again an empty day.
    bench.answers[CHANGES] = () => ok(changes([]));
    expect(await pull(api(), db, BRANCH, NOW)).toBe('snapshot');
    expect((await readStored(db))?.cards).toHaveLength(2);
    expect(await outboxCount(db)).toBe(1);
  });

  it('take a fresh snapshot once a card’s occurrence has ended', async () => {
    // Dima's occurrence ends at 15:00 in Damascus.
    expect(await pull(api(), db, BRANCH, Date.parse('2026-12-03T12:01:00.000Z'))).toBe('snapshot');
  });

  it('never lose a pending command: the pull keeps the outbox whole', async () => {
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
    bench.answers[CHANGES] = () =>
      ok(
        changes([
          {
            entity: 'doctor',
            id: SAMER.memberId,
            op: 'upsert',
            data: { cards: [samerCard({ version: 12 })], counters: [] },
          },
        ]),
      );
    await pull(api(), db, BRANCH, NOW);
    expect(await outboxCount(db)).toBe(1);
  });
});

describe('another branch day', () => {
  beforeEach(async () => {
    await pull(api(), db, BRANCH, NOW);
    bench.requests.length = 0;
  });

  it('is not replaced while the outbox holds yesterday’s commands', async () => {
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
    expect(await pull(api(), db, BRANCH, NEXT_DAY)).toBe('kept');
    expect(bench.requests).toHaveLength(0);
    expect((await readMeta(db))?.date).toBe('2026-12-03');
  });

  it('is replaced by a fresh snapshot once the outbox is empty', async () => {
    bench.answers[SNAPSHOT] = () => ok(snapshot({ date: '2026-12-04', cards: [] }));
    expect(await pull(api(), db, BRANCH, NEXT_DAY)).toBe('snapshot');
    expect((await readMeta(db))?.date).toBe('2026-12-04');
    expect((await readStored(db))?.cards).toEqual([]);
  });

  it('a clock that fell back never dates a change before the last pull (audit SCH-02)', async () => {
    const today = Date.parse(snapshot().now);
    await putSnapshot(db, snapshot(), today);
    const command = commandOf('no_show', { appointmentId: E_BOOKED });
    const fellBack = Date.parse('2020-01-01T00:00:00.000Z');
    const wrong = { ...command, deviceTime: new Date(fellBack).toISOString() };
    await enqueue(db, wrong, { number: null }, fellBack);
    const right = { ...command, commandId: crypto.randomUUID() };
    right.deviceTime = new Date(today + 60_000).toISOString();
    await enqueue(db, right, { number: null }, today + 60_000);
    expect((await pendingCommands(db)).map((e) => e.command.deviceTime)).toEqual([
      new Date(today).toISOString(),
      right.deviceTime,
    ]);
  });

  // Audit SCH-01: an evening outage uploaded the next morning is answered moments before the
  // snapshot of the new day; those answers were deleted before anyone saw them.
  describe('the results', () => {
    const DAY = 86_400_000;
    const nextDay = (days: number) => {
      const at = NEXT_DAY + (days - 1) * DAY;
      const date = new Date(at).toISOString().slice(0, 10);
      return { at, shot: snapshot({ date, now: new Date(at).toISOString(), cards: [] }) };
    };
    const none = { byName: null, at: null, deviceLabel: null };

    /** Yesterday's commands settled this morning, with these answers. */
    async function settled(at: number) {
      const made = {
        refused: commandOf('no_show', { appointmentId: E_BOOKED }),
        conflict: commandOf('arrive', { appointmentId: E_FIRST }),
        twice: commandOf('pay', {}),
        money: commandOf('pay', {}),
      };
      for (const command of Object.values(made)) await enqueue(db, command, { number: null });
      await settle(
        db,
        await pendingCommands(db),
        [
          applied(made.refused.commandId, { outcome: 'rejected', rejected: { code: 'forbidden' } }),
          applied(made.conflict.commandId, {
            outcome: 'conflict',
            conflict: { code: 'cancelled_online', detail: none },
          }),
          applied(made.twice.commandId, { notice: { code: 'overpaid_to_credit' } }),
          applied(made.money.commandId, {
            outcome: 'rejected',
            rejected: { code: 'depends_on_failed' },
          }),
        ],
        at,
      );
      return made;
    }
    const kept = async () => (await resultsOf(db)).map((r) => r.commandId);

    it('that landed today stay for review, and go on the next day', async () => {
      const today = nextDay(1);
      const made = await settled(today.at);
      await putSnapshot(db, today.shot, today.at + 1_000);
      expect(await kept()).toHaveLength(4);
      const third = nextDay(2);
      await putSnapshot(db, third.shot, third.at);
      // Money the server refused is never dropped unseen: it stays until reviewed.
      expect(await kept()).toEqual([made.money.commandId]);
      await markReviewed(db, [{ commandId: made.money.commandId, kind: 'rejected' }]);
      const fourth = nextDay(3);
      await putSnapshot(db, fourth.shot, fourth.at);
      expect(await kept()).toEqual([]);
    });

    it('are dated by the server’s clock when the device’s is wrong', async () => {
      const today = nextDay(1);
      // The device is a day and a half behind: its own date of the answers is an older day.
      const behind = today.at - 1.5 * DAY;
      await settled(behind);
      await putSnapshot(db, today.shot, behind + 1_000);
      expect(await kept()).toHaveLength(4);
    });

    it('of refused money go unreviewed after the server’s own keep (7 days)', async () => {
      const first = nextDay(1);
      const made = await settled(first.at);
      await putSnapshot(db, first.shot, first.at + 1_000);
      const week = nextDay(8);
      await putSnapshot(db, week.shot, week.at - 60_000);
      expect(await kept()).toEqual([made.money.commandId]);
      const later = nextDay(9);
      await putSnapshot(db, later.shot, later.at);
      expect(await kept()).toEqual([]);
    });
  });
});

describe('the store’s lifetime', () => {
  beforeEach(async () => {
    await pull(api(), db, BRANCH, NOW);
  });

  it('is deleted at sign-out when nothing is pending', async () => {
    db.close();
    expect(await closeForSignOut(KEY)).toBe('deleted');
    const again = await openStore(KEY);
    expect(await readStored(again)).toBeNull();
    again.close();
  });

  it('is kept at sign-out with pending commands (A-05-16 warns first)', async () => {
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
    db.close();
    expect(await closeForSignOut(KEY)).toBe('kept');
    db = await openStore(KEY);
    expect(await outboxCount(db)).toBe(1);
  });

  it('of another person, clinic or branch is deleted when its outbox is empty', async () => {
    const empty = await openStore(OTHER_CLINIC);
    await pull(api(), empty, BRANCH, NOW);
    empty.close();
    const busyKey = { ...KEY, branchId: DIMA.memberId };
    const busy = await openStore(busyKey);
    await enqueue(busy, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
    busy.close();
    await dropOtherStores(KEY);
    const names = (await indexedDB.databases()).map((d) => d.name);
    expect(names).toContain(db.name);
    expect(names).not.toContain(`shifa-offline:${OTHER_CLINIC.tenantId}:${BRANCH}:${KEY.userId}`);
    expect(names).toContain(`shifa-offline:${KEY.tenantId}:${DIMA.memberId}:${KEY.userId}`);
    await deleteStore(busyKey);
  });

  it('is kept when the session expires (401 on a pull)', async () => {
    bench.answers[CHANGES] = () => refusal(401, 'session_expired');
    expect(await pull(api(), db, BRANCH, NOW)).toBe('expired');
    expect((await readStored(db))?.cards).toHaveLength(2);
  });

  it('is one database per clinic × branch × member: another clinic’s store is never opened', async () => {
    const other = await openStore(OTHER_CLINIC);
    expect(await readStored(other)).toBeNull();
    other.close();
    expect(other.name).not.toBe(db.name);
    expect(db.name).toBe(`shifa-offline:${KEY.tenantId}:${KEY.branchId}:${KEY.userId}`);
  });
});

function never(): never {
  throw new Error('fixture');
}
