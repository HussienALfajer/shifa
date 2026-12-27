// `GET /home` over the branches (spec A-13 criteria 3, 9, 12, 23, 27, 28, 31, 32; slice A-13-02) on the
// same synthetic day: every count is the length of the list it opens; since when the oldest waits; the
// lines of «كل الفروع» and their totals; a member of one branch, and a clinic beside.
import type { Home, HomeItemKey } from '@shifa/contracts';
import { appointment, branch, cashSession, visit } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq, min } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { at, DAY } from '../queue/support.ts';
import { reportOf } from '../reports/reports-support.ts';
import { LAST, PREV } from '../reports/statements-support.ts';
import { post } from '../scheduling/support.ts';
import { addBranch, errorCode } from '../team/support.ts';
import {
  askHome,
  countsOf,
  dayPlus,
  type HomeWorld,
  homeOf,
  homeWorld,
  itemOf,
  LISTS,
  ok,
  ownerOf,
  sessionIn,
} from './support.ts';

let w: HomeWorld;
let main: string;

const db = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await homeWorld(2029_01_06);
  main = w.branchId;
  for (const m of [w.desk, w.doctor, w.accountant, w.assistant]) await sessionIn(m, null);
  await sessionIn(await ownerOf(w.app, w.owner), null);
}, 300_000);
afterAll(async () => {
  await w.app.app.close();
});

const home = (cookie: string, branchId?: string) => homeOf(w.app, cookie, branchId);
const keysOf = (h: Home) => h.waiting.map((i) => i.key);
/** What the page is made of, apart from its figures. */
const shape = (h: Home) => ({
  main: h.main,
  second: h.second,
  blocks: (['mine', 'queue', 'billing'] as const).filter((k) => h[k] !== null),
  received: h.received,
  failed: h.failed,
});

describe('every count is the length of its list (criteria 3, 27, 28)', () => {
  it('for each role in each branch', async () => {
    const seen = new Set<HomeItemKey>();
    for (const cookie of [
      w.doctor.cookie,
      w.desk.cookie,
      w.assistant.cookie,
      w.accountant.cookie,
      w.owner,
    ]) {
      for (const branchId of [main, w.second]) {
        const h = await home(cookie, branchId);
        for (const { key, count } of h.waiting) {
          seen.add(key);
          expect([key, count]).toEqual([key, await LISTS[key](w.app, cookie, branchId)]);
        }
      }
    }
    expect(seen.size).toBe(12);
  });

  it('what is not there has an empty list', async () => {
    const absent: [string, HomeItemKey][] = [
      [w.desk.cookie, 'own_drawer'],
      [w.desk.cookie, 'messages'],
      [w.accountant.cookie, 'own_drawer'],
      [w.accountant.cookie, 'overdue'],
    ];
    for (const [cookie, key] of absent) {
      expect(keysOf(await home(cookie, w.second))).not.toContain(key);
      expect(await LISTS[key](w.app, cookie, w.second)).toBe(0);
    }
  });
});

describe('since when the oldest waits (criterion 31)', () => {
  const firstOf = async (
    column: typeof visit.createdAt | typeof appointment.createdAt | typeof cashSession.countedAt,
    table: typeof visit | typeof appointment | typeof cashSession,
    where: ReturnType<typeof and>,
  ) => {
    const [row] = await db()
      .select({ first: min(column) })
      .from(table)
      .where(where);
    return row?.first ? new Date(row.first).toISOString() : null;
  };
  const tenantId = () => w.day.clinic.clinicId;

  it('is the oldest row’s own moment', async () => {
    const desk = await home(w.desk.cookie);
    const owner = await home(w.owner);
    const doctor = await home(w.doctor.cookie);
    expect(itemOf(desk, 'requests')?.oldestAt).toBe(
      await firstOf(
        appointment.createdAt,
        appointment,
        and(eq(appointment.tenantId, tenantId()), eq(appointment.approval, 'waiting')),
      ),
    );
    expect(itemOf(owner, 'drawers')?.oldestAt).toBe(
      await firstOf(
        cashSession.countedAt,
        cashSession,
        and(eq(cashSession.tenantId, tenantId()), eq(cashSession.state, 'awaiting_approval')),
      ),
    );
    const drafts = and(eq(visit.tenantId, tenantId()), eq(visit.state, 'draft'));
    expect(itemOf(owner, 'late_visits')?.oldestAt).toBe(
      await firstOf(visit.createdAt, visit, drafts),
    );
    expect(itemOf(doctor, 'unsigned')?.oldestAt).toBe(
      await firstOf(
        visit.createdAt,
        visit,
        and(drafts, eq(visit.doctorMemberId, w.doctor.membershipId)),
      ),
    );
    // The nearest of the appointments to move.
    expect(itemOf(desk, 'moving')?.oldestAt).toBe(at(dayPlus(1), '09:00'));
    // A day that is due begins with its first moment; a month too, where commissions are counted.
    expect(itemOf(desk, 'follow_ups')?.oldestAt).toBe(at(dayPlus(-2), '00:00'));
    expect(itemOf(owner, 'overdue')?.oldestAt).toBe(at(dayPlus(-9), '00:00'));
    expect(itemOf(owner, 'statements')?.oldestAt).toBe(
      new Date(`${PREV}-01T00:00:00+03:00`).toISOString(),
    );
    expect(PREV < LAST).toBe(true);
    expect(itemOf(desk, 'own_drawer')?.oldestAt).not.toBeNull();
    expect(itemOf(desk, 'messages')?.oldestAt).not.toBeNull();
  });
});

describe('«كل الفروع» (criteria 9, 23)', () => {
  it('the totals are the sums of the lines, and what belongs to the clinic is of no branch', async () => {
    for (const cookie of [w.desk.cookie, w.owner, w.accountant.cookie, w.doctor.cookie]) {
      const all = await home(cookie);
      expect([all.branchId, all.branches.map((b) => b.branchId)]).toEqual([null, [main, w.second]]);
      const alone = [await home(cookie, main), await home(cookie, w.second)];
      const sum = (of: (h: Home) => number | null | undefined) =>
        alone.reduce((n, h) => n + (of(h) ?? 0), 0);
      for (const block of ['mine', 'queue'] as const) {
        const figures = all[block];
        if (figures === null) continue;
        for (const key of ['waiting', 'inRoom', 'toCome', 'done'] as const) {
          expect(figures[key]).toBe(sum((h) => h[block]?.[key]));
        }
        expect(figures.avgWaitMinutes).toBeNull();
        expect(all.branches.map((b) => b.queue)).toEqual(
          alone.map((h) => ({ waiting: h[block]?.waiting, done: h[block]?.done })),
        );
      }
      if (all.billing) {
        expect(all.billing.unpaidToday).toBe(sum((h) => h.billing?.unpaidToday));
        expect(all.billing.openSessions).toBe(sum((h) => h.billing?.openSessions));
        expect(all.branches.map((b) => b.billing)).toEqual(alone.map((h) => h.billing));
      }
      for (const item of all.waiting) {
        const inBranches = item.branches.reduce((n, b) => n + b.count, 0);
        if (['unsigned', 'statements', 'late_visits'].includes(item.key)) {
          expect(item.branches).toEqual([]);
          expect(alone.map((h) => itemOf(h, item.key)?.count)).toEqual([item.count, item.count]);
        } else if (item.key !== 'rates_stale') {
          expect([item.key, inBranches]).toEqual([item.key, item.count]);
          expect(item.count).toBe(sum((h) => itemOf(h, item.key)?.count));
        }
      }
      expect(all.branches.map((b) => b.items)).toEqual(
        [main, w.second].map((id) =>
          all.waiting
            .flatMap((i) => i.branches)
            .filter((b) => b.branchId === id)
            .reduce((n, b) => n + b.count, 0),
        ),
      );
    }
  });

  it('a clinic’s rate out of date counts once, a branch’s own in its branch', async () => {
    expect(itemOf(await home(w.accountant.cookie), 'rates_stale')).toEqual({
      key: 'rates_stale',
      count: 2,
      oldestAt: null,
      parts: { currencies: ['SYP', 'TRY'] },
      branches: [{ branchId: w.second, count: 1 }],
    });
  });

  it('the next time is the nearest of all', async () => {
    const h = await home(w.owner);
    expect(h.queue?.nextAt).toBe(at(DAY, '09:50'));
    expect(h.branches.map((b) => b.working)).toEqual([true, true]);
  });

  it('a member of one branch reads that branch alone, whatever they ask for', async () => {
    const own = await home(w.deskOfSecond.cookie);
    expect(own).toMatchObject({ branchId: w.second, branches: [] });
    expect(countsOf(own)).toEqual({ requests: 1, moving: 1, follow_ups: 1 });
    const archived = await addBranch(w.day.clinic.clinicId, 'فرع مغلق');
    await db().update(branch).set({ archivedAt: new Date() }).where(eq(branch.id, archived));
    const refused = [
      [w.deskOfSecond.cookie, main],
      [w.desk.cookie, archived],
      [w.owner, w.foreign.branchId],
      [w.owner, '01960000-0000-4000-8000-00000000dead'],
    ] as const;
    for (const [cookie, branchId] of refused) {
      const res = await askHome(w.app, cookie, branchId);
      expect([res.statusCode, errorCode(res)]).toEqual([403, 'branch_not_held']);
    }
  });

  it('a list of every branch is counted wherever its key is held', async () => {
    const choice = { tenantId: w.day.clinic.clinicId, branchId: null };
    ok(await post(w.app, '/me/switch', choice, w.accounts.cookie));
    const all = await home(w.accounts.cookie);
    const listed = await reportOf({ app: w.app, cookie: w.accounts.cookie }, 'installments', {
      basis: 'overdue',
    });
    // Accounts in the second branch alone, and the debt is in the main one.
    expect(listed.groups).toHaveLength(1);
    expect(itemOf(all, 'overdue')).toMatchObject({
      count: 1,
      branches: [{ branchId: main, count: 1 }],
    });
  });

  it('a role held in one branch chooses there alone', async () => {
    // «كل الفروع» is for a role of the whole clinic: this member chooses one of theirs.
    const choice = { tenantId: w.day.clinic.clinicId, branchId: main };
    ok(await post(w.app, '/me/switch', choice, w.both.cookie));
    const first = await home(w.both.cookie, main);
    expect(shape(first)).toMatchObject({ main: 'my_queue', blocks: ['mine'] });
    expect(keysOf(first)).toEqual([]);
    const second = await home(w.both.cookie, w.second);
    expect(shape(second)).toMatchObject({ main: 'queue', blocks: ['queue'] });
    expect(countsOf(second)).toEqual({ requests: 1, moving: 1, follow_ups: 1 });
  });

  it('the session’s branch is what is shown when none is named', async () => {
    await sessionIn(w.desk, w.second);
    try {
      expect(await home(w.desk.cookie)).toMatchObject({ branchId: w.second, branches: [] });
    } finally {
      await sessionIn(w.desk, null);
    }
  });
});

describe('a clinic beside', () => {
  it('has nothing of this one', async () => {
    const h = await home(w.foreign.owner.cookie);
    expect(h.waiting).toEqual([]);
    expect(h.queue).toMatchObject({ waiting: 0, inRoom: 0, toCome: 0, done: 0, working: false });
  });
});
