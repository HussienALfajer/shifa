// `GET /home` (spec A-13 criteria 1, 2, 5, 6; slice A-13-02) on one synthetic day (support.ts): what
// each role gets, by the role and then by the key; one part that cannot be read; nothing of a patient
// and no amount in the answer. The branches and the lists behind the counts: branches.test.ts.
import type { Home, HomeItemKey } from '@shifa/contracts';
import { branch, roleAssignment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setKey } from '../billing/payments-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { at, DAY, type Member, today, ZONE } from '../queue/support.ts';
import {
  askHome,
  countsOf,
  type HomeWorld,
  homeOf,
  homeWorld,
  itemOf,
  ownerOf,
  sessionIn,
} from './support.ts';

let w: HomeWorld;
let main: string;

const db = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await homeWorld(2029_01_01);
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

describe('each role in one branch (criterion 1)', () => {
  it('a doctor: their own patients, what they have not signed, their appointments to move', async () => {
    const h = await home(w.doctor.cookie, main);
    expect(shape(h)).toEqual({
      main: 'my_queue',
      second: null,
      blocks: ['mine'],
      received: false,
      failed: [],
    });
    expect(h.mine).toEqual({
      waiting: 1,
      inRoom: 1,
      toCome: 4,
      done: 1,
      noShow: null,
      avgWaitMinutes: 20,
      nextAt: at(DAY, '11:00'),
      working: true,
    });
    expect(countsOf(h)).toEqual({ unsigned: 2, own_moving: 1 });
    expect(itemOf(h, 'unsigned')?.parts).toEqual({ overdue: 1, addenda: 1 });
    expect(h).toMatchObject({
      branchId: main,
      day: DAY,
      timeZone: ZONE,
      branches: [],
      setup: null,
    });
  });

  it('reception: the branch’s queue and what the branch waits for', async () => {
    const h = await home(w.desk.cookie, main);
    expect(shape(h)).toEqual({
      main: 'queue',
      second: null,
      blocks: ['queue'],
      received: false,
      failed: [],
    });
    expect(h.queue).toEqual({
      waiting: 1,
      inRoom: 1,
      toCome: 6,
      done: 1,
      noShow: 0,
      avgWaitMinutes: 20,
      nextAt: at(DAY, '09:50'),
      working: true,
    });
    const { summary } = await today(w.day);
    expect(h.queue).toMatchObject(summary);
    expect(h.waiting.map((i) => [i.key, i.count])).toEqual([
      ['own_drawer', 1],
      ['requests', 2],
      ['moving', 1],
      ['messages', 1],
      ['follow_ups', 2],
    ]);
  });

  it('an assistant: the queue, the papers and what is to be moved', async () => {
    const h = await home(w.assistant.cookie, main);
    expect(shape(h)).toEqual({
      main: 'queue',
      second: 'papers',
      blocks: ['queue'],
      received: false,
      failed: [],
    });
    expect(countsOf(h)).toEqual({ moving: 1 });
  });

  it('accounts: the money, the drawers, the rates and the debts', async () => {
    const h = await home(w.accountant.cookie, main);
    expect(shape(h)).toEqual({
      main: 'billing',
      second: null,
      blocks: ['billing'],
      received: true,
      failed: [],
    });
    expect(h.billing).toEqual({ unpaidToday: 2, openSessions: 2 });
    expect(h.waiting.map((i) => [i.key, i.count])).toEqual([
      ['own_drawer', 1],
      ['drawers', 1],
      ['rates_stale', 1],
      ['overdue', 1],
    ]);
    expect(itemOf(h, 'rates_stale')).toMatchObject({
      parts: { currencies: ['SYP'] },
      oldestAt: null,
    });
  });

  it('an owner: the queue, the reports and what needs their decision', async () => {
    const h = await home(w.owner, main);
    expect(shape(h)).toEqual({
      main: 'queue',
      second: 'reports',
      blocks: ['queue'],
      received: true,
      failed: [],
    });
    expect(h.waiting.map((i) => [i.key, i.count])).toEqual([
      ['drawers', 1],
      ['requests', 2],
      ['moving', 1],
      ['overdue', 1],
      ['statements', 2],
      ['late_visits', 2],
    ]);
  });

  it('two roles: the queue of one, and nothing twice', async () => {
    const m = w.twoRoles;
    await sessionIn(m, null);
    const h = await home(m.cookie, main);
    expect(shape(h)).toMatchObject({ main: 'my_queue', blocks: ['mine', 'queue'] });
    // The branch's appointments to move hold the member's own.
    expect(keysOf(h)).toEqual(['requests', 'moving', 'messages', 'follow_ups']);
    // Held to their own patients, the branch's queue is their own: it is there once.
    await setMyPatientsOnly(w.day.world, w.day.clinic, true);
    try {
      expect(shape(await home(m.cookie, main)).blocks).toEqual(['mine']);
    } finally {
      await setMyPatientsOnly(w.day.world, w.day.clinic, false);
    }
  });
});

describe('a key turned off (criterion 2)', () => {
  const without = async (m: Member, key: string): Promise<Home> => {
    await setKey(w, m, key, false);
    try {
      return await home(m.cookie, main);
    } finally {
      await setKey(w, m, key, true);
    }
  };

  it('takes its item, its figure or its button away and nothing else', async () => {
    const accounts = await home(w.accountant.cookie, main);
    const less = (h: Home, gone: HomeItemKey) => keysOf(h).filter((k) => k !== gone);
    expect(keysOf(await without(w.accountant, 'billing.cash.session'))).toEqual(
      less(accounts, 'own_drawer'),
    );
    expect(keysOf(await without(w.accountant, 'billing.rates.manage'))).toEqual(
      less(accounts, 'rates_stale'),
    );
    const { received, ...rest } = await without(w.accountant, 'reports.finance');
    expect(received).toBe(false);
    expect(rest).toMatchObject({ billing: accounts.billing, waiting: accounts.waiting });
    expect((await without(w.assistant, 'clinical.documents.print')).second).toBeNull();
    expect(keysOf(await without(w.desk, 'billing.cash.session'))).not.toContain('own_drawer');
    expect(keysOf(await without(w.doctor, 'clinical.notes.view'))).toEqual(['own_moving']);
  });

  it('a key given to another role opens nothing here: the role chooses first', async () => {
    await setKey(w, w.desk, 'reports.finance', true);
    try {
      expect(await home(w.desk.cookie, main)).toMatchObject({ received: false, second: null });
    } finally {
      await setKey(w, w.desk, 'reports.finance', false);
    }
  });
});

describe('one part that cannot be read (criterion 5)', () => {
  it('is named, and the others stay', async () => {
    const whole = await home(w.owner);
    await db().execute(sql`revoke select on cash_session from shifa_app`);
    try {
      const h = await home(w.owner);
      expect(h.failed).toEqual(['waiting']);
      expect(h.waiting).toEqual([]);
      expect(h.queue).toEqual(whole.queue);
      expect(h.branches.map((b) => [b.queue, b.items])).toEqual(
        whole.branches.map((b) => [b.queue, null]),
      );
      const accounts = await home(w.accountant.cookie, main);
      expect(accounts).toMatchObject({ billing: null, received: true });
      expect(accounts.failed).toEqual(['billing', 'waiting']);
      expect(await home(w.assistant.cookie, main)).toMatchObject({ failed: [] });
    } finally {
      await db().execute(sql`grant select on cash_session to shifa_app`);
    }
    expect((await home(w.owner)).failed).toEqual([]);
  });

  it('a queue that cannot be read leaves what waits', async () => {
    await db().execute(sql`revoke select on queue_entry from shifa_app`);
    try {
      const h = await home(w.desk.cookie);
      expect(h).toMatchObject({ queue: null, branches: [], failed: ['queue', 'branches'] });
      expect(keysOf(h)).toContain('requests');
    } finally {
      await db().execute(sql`grant select on queue_entry to shifa_app`);
    }
  });
});

describe('nothing of a patient and no amount (criterion 6)', () => {
  it('only counts, ids, dates, codes and branch names', async () => {
    const names = new Set(
      (
        await db()
          .select({ name: branch.name })
          .from(branch)
          .where(and(eq(branch.tenantId, w.day.clinic.clinicId), isNull(branch.archivedAt)))
      ).map((b) => b.name),
    );
    const PLAIN =
      /^([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|\d{4}-\d\d-\d\d(T[\d:.]+Z)?|[a-z_]+|SYP|TRY|USD)$/;
    const texts = (value: unknown): string[] => {
      if (typeof value === 'string') return [value];
      if (typeof value !== 'object' || value === null) return [];
      return Object.values(value).flatMap(texts);
    };
    for (const cookie of [w.doctor.cookie, w.desk.cookie, w.accountant.cookie, w.owner]) {
      const res = await askHome(w.app, cookie);
      expect(res.body).not.toMatch(/minor|amount|patient|name":\s*"موظف|phone/);
      const odd = texts(res.json()).filter((t) => !PLAIN.test(t) && !names.has(t) && t !== ZONE);
      expect(odd).toEqual([]);
    }
  });
});

describe('a member with no role left', () => {
  it('has no home', async () => {
    const m = w.leaver;
    await db().delete(roleAssignment).where(eq(roleAssignment.membershipId, m.membershipId));
    expect((await askHome(w.app, m.cookie)).statusCode).toBe(403);
  });
});

describe('a member who asks without end', () => {
  it('is stopped after 60 reads a minute, and nobody else is', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 61; i += 1) {
      statuses.push((await askHome(w.app, w.assistant.cookie, main)).statusCode);
    }
    expect(statuses.at(-1)).toBe(429);
    expect((await askHome(w.app, w.desk.cookie, main)).statusCode).toBe(200);
  });
});
