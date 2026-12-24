// A-09-03: the message worker's lists across clinics give ids of clinics that have something to do,
// and only outside any clinic; the super admin's count is one number in the messaging actions; the
// rules a message row keeps whoever writes it.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clinicsWithInstallmentsDue,
  clinicsWithMessagesDue,
  message,
  messageEvent,
  messagesWaitingCount,
  type PlatformEvent,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, testDb, testPlatformDb } from '../test-harness/index.ts';
import { ISOLATION_APPOINTMENT, prepareAppointments } from './isolation/cases/appointments.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId } from './isolation/cases/patients.ts';
import type { PrepareContext } from './isolation/define.ts';

const A = fixtureId('messages clinic A');
const B = fixtureId('messages clinic B');
const USER = fixtureId('messages policies user');
const NOW = new Date('2026-12-24T10:00:00Z');
const HOUR = 3_600_000;
const at = (hours: number) => new Date(NOW.getTime() + hours * HOUR);

const inTenant = <T>(tenantId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId, userId: USER }, fn);

const waiting = (tenantId: string, set: Partial<typeof message.$inferInsert> = {}) =>
  inTenant(tenantId, (tx) =>
    tx.insert(message).values({
      tenantId,
      event: 'reminder',
      key: 'reminder:1',
      patientId: chartId(0),
      branchId: parentsOf(tenantId).branch,
      doctorMemberId: parentsOf(tenantId).membership,
      appointmentId: ISOLATION_APPOINTMENT,
      subjectAt: at(24),
      dueAt: at(-1),
      latestAt: at(5),
      endsAt: at(24),
      ...set,
    }),
  );

async function sqlState(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
    return undefined;
  } catch (err) {
    const cause = (err as { cause?: { code?: string } }).cause;
    return cause?.code ?? (err as { code?: string }).code;
  }
}

beforeEach(async () => {
  await createTestTenants(A, B);
  const ctx: PrepareContext = { tenants: [A, B], inTenant };
  await prepareAppointments(ctx);
});

describe('messages_due()', () => {
  it('names a clinic with a message due, one unanswered, or one past its 12 months', async () => {
    expect(await clinicsWithMessagesDue(testDb(), NOW, 10)).toEqual([]);
    await waiting(A);
    await waiting(B, { dueAt: at(1) });
    expect(await clinicsWithMessagesDue(testDb(), NOW, 10)).toEqual([A]);
    expect((await clinicsWithMessagesDue(testDb(), at(2), 10)).sort()).toEqual([A, B].sort());
    await inTenant(A, (tx) => tx.update(message).set({ state: 'sending', updatedAt: at(0) }));
    expect(await clinicsWithMessagesDue(testDb(), at(0.03), 10)).toEqual([]);
    expect(await clinicsWithMessagesDue(testDb(), at(0.04), 10)).toEqual([A]);
    await inTenant(A, (tx) => tx.update(message).set({ state: 'read' }));
    expect(await clinicsWithMessagesDue(testDb(), at(0.5), 10)).toEqual([]);
    expect(await clinicsWithMessagesDue(testDb(), at(24 * 400), 10)).toContain(A);
  });

  it('says nothing inside a clinic', async () => {
    await waiting(B);
    const inside = await inTenant(A, (tx) =>
      tx.execute(sql`select * from messages_due(${NOW.toISOString()}::timestamptz, 10)`),
    );
    expect(inside.rows).toEqual([]);
    const installments = await inTenant(A, (tx) =>
      tx.execute(sql`select * from installments_due_clinics('2026-12-24', '2026-12-25')`),
    );
    expect(installments.rows).toEqual([]);
  });

  it('refuses a wide span of installment days', async () => {
    expect(await clinicsWithInstallmentsDue(testDb(), '2026-01-01', '2026-12-31')).toEqual([]);
  });
});

describe('messages_waiting_count()', () => {
  it('counts what is due, for the super admin in the messaging actions alone', async () => {
    await waiting(A);
    await waiting(B);
    await waiting(B, { key: 'reminder:2', dueAt: at(3) });
    const asAdmin = (event: PlatformEvent) =>
      testPlatformDb().withPlatformAdmin({ actorId: USER, event }, (tx) =>
        messagesWaitingCount(tx, NOW),
      );
    expect(await asAdmin('platform.messaging_viewed')).toBe(2);
    expect(await sqlState(() => asAdmin('clinic.listed'))).toBe('42501');
  });
});

describe('a message', () => {
  it('is one per key in a clinic', async () => {
    await waiting(A);
    expect(await sqlState(() => waiting(A))).toBe('23505');
    expect(await sqlState(() => waiting(B))).toBeUndefined();
  });

  it('of an appointment names it, and one of an installment names its day alone', async () => {
    expect(await sqlState(() => waiting(A, { appointmentId: null }))).toBe('23514');
    expect(await sqlState(() => waiting(A, { event: 'installment' }))).toBe('23514');
  });

  it('of a moved or cancelled appointment is never switched off', async () => {
    const off = (event: 'moved' | 'booked') =>
      sqlState(() =>
        inTenant(A, (tx) => tx.insert(messageEvent).values({ tenantId: A, event, isOn: false })),
      );
    expect(await off('moved')).toBe('23514');
    expect(await off('booked')).toBeUndefined();
  });
});
