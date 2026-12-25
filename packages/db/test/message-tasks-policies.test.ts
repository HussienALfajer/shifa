// A-09-04: the worker's list of clinics with tasks near or past their time gives ids only, outside
// any clinic; the rules a task, a reply and a notice keep whoever writes them; a change without a
// member is the system's no-show or the patient's own confirmation, never another.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  appointmentEvent,
  clinicsWithTasksDue,
  messageReply,
  messageTask,
  notice,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, testDb } from '../test-harness/index.ts';
import { ISOLATION_APPOINTMENT } from './isolation/cases/appointments.ts';
import { ISOLATION_MESSAGE, prepareMessage } from './isolation/cases/messages.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import type { PrepareContext } from './isolation/define.ts';

const A = fixtureId('message tasks clinic A');
const B = fixtureId('message tasks clinic B');
const USER = fixtureId('message tasks user');
const NOW = new Date('2026-12-24T10:00:00Z');
const HOUR = 3_600_000;
const at = (hours: number) => new Date(NOW.getTime() + hours * HOUR);

const inTenant = <T>(tenantId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId, userId: USER }, fn);

async function sqlState(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
    return undefined;
  } catch (err) {
    const cause = (err as { cause?: { code?: string } }).cause;
    return cause?.code ?? (err as { code?: string }).code;
  }
}

const task = (tenantId: string, set: Partial<typeof messageTask.$inferInsert> = {}) =>
  inTenant(tenantId, (tx) =>
    tx.insert(messageTask).values({
      tenantId,
      messageId: ISOLATION_MESSAGE,
      branchId: parentsOf(tenantId).branch,
      reason: 'no_opt_in',
      closesAt: at(5),
      ...set,
    }),
  );

const reply = (tenantId: string, set: Partial<typeof messageReply.$inferInsert> = {}) =>
  inTenant(tenantId, (tx) =>
    tx.insert(messageReply).values({
      tenantId,
      kind: 'unclear',
      branchId: parentsOf(tenantId).branch,
      appointmentId: ISOLATION_APPOINTMENT,
      subjectAt: at(24),
      at: NOW,
      ...set,
    }),
  );

beforeEach(async () => {
  await createTestTenants(A, B);
  const ctx: PrepareContext = { tenants: [A, B], inTenant };
  await prepareMessage(ctx);
});

describe('message_tasks_due()', () => {
  it('names a clinic with a task near or past its time, and one with old notices', async () => {
    await task(A);
    await task(B, { closesAt: at(1), noticedAt: at(-1) });
    expect(await clinicsWithTasksDue(testDb(), NOW, 10)).toEqual([]);
    expect((await clinicsWithTasksDue(testDb(), at(3.5), 10)).sort()).toEqual([A, B].sort());
    await inTenant(A, (tx) => tx.update(messageTask).set({ state: 'dismissed' }));
    expect(await clinicsWithTasksDue(testDb(), at(3.5), 10)).toEqual([B]);
    await inTenant(B, (tx) => tx.update(messageTask).set({ state: 'closed' }));
    await inTenant(A, (tx) =>
      tx.insert(notice).values({ tenantId: A, kind: 'whatsapp_paused', at: NOW }),
    );
    expect(await clinicsWithTasksDue(testDb(), at(24 * 29), 10)).toEqual([]);
    expect(await clinicsWithTasksDue(testDb(), at(24 * 31), 10)).toEqual([A]);
  });

  it('says nothing inside a clinic', async () => {
    await task(B, { closesAt: at(-1) });
    const inside = await inTenant(A, (tx) =>
      tx.execute(sql`select * from message_tasks_due(${NOW.toISOString()}::timestamptz, 10)`),
    );
    expect(inside.rows).toEqual([]);
  });
});

describe('the rows', () => {
  it('a task says who and when together, and how only once done', async () => {
    const member = parentsOf(A).membership;
    expect(await sqlState(() => task(A, { takenBy: member }))).toBe('23514');
    expect(await sqlState(() => task(A, { way: 'call' }))).toBe('23514');
    expect(
      await sqlState(() =>
        task(A, { state: 'done', way: 'call', handledBy: member, handledAt: NOW }),
      ),
    ).toBeUndefined();
  });

  it('an appointment has one open reply of a kind; a dealt one says when', async () => {
    await reply(A);
    expect(await sqlState(() => reply(A))).toBe('23505');
    expect(await sqlState(() => reply(A, { kind: 'cancel_request' }))).toBeUndefined();
    expect(await sqlState(() => reply(A, { kind: 'late', outcome: 'seen' }))).toBe('23514');
    expect(
      await sqlState(() => reply(A, { outcome: 'confirmed', handledAt: NOW })),
    ).toBeUndefined();
  });

  it('a notice of a branch names it, and one of the clinic’s WhatsApp names none', async () => {
    const add = (set: Partial<typeof notice.$inferInsert>) =>
      sqlState(() =>
        inTenant(A, (tx) =>
          tx.insert(notice).values({ tenantId: A, kind: 'tasks_due', at: NOW, ...set }),
        ),
      );
    const branchId = parentsOf(A).branch;
    expect(await add({})).toBe('23514');
    expect(await add({ branchId })).toBeUndefined();
    expect(await add({ kind: 'cancel_request', branchId })).toBe('23514');
    expect(await add({ kind: 'whatsapp_unlinked', branchId })).toBe('23514');
  });

  it('only what the patient or the system did has no member', async () => {
    type Kind = 'confirmed' | 'cancelled' | 'arrived' | 'called';
    const add = (kind: Kind, data: Record<string, string>) =>
      sqlState(() =>
        inTenant(A, (tx) =>
          tx.insert(appointmentEvent).values({
            tenantId: A,
            appointmentId: ISOLATION_APPOINTMENT,
            kind,
            at: NOW,
            by: null,
            data,
          }),
        ),
      );
    expect(await add('confirmed', { channel: 'whatsapp' })).toBe('23514');
    expect(await add('cancelled', {})).toBe('23514');
    expect(await add('called', { actor: 'patient' })).toBe('23514');
    // A patient's own arrival (A-11b-04) says that it is theirs.
    expect(await add('arrived', {})).toBe('23514');
    expect(await add('arrived', { actor: 'patient' })).toBeUndefined();
    expect(await add('confirmed', { channel: 'whatsapp', actor: 'patient' })).toBeUndefined();
    // Online (A-11a-04): the patient cancels and moves without a member.
    expect(await add('cancelled', { actor: 'patient' })).toBeUndefined();
  });
});
