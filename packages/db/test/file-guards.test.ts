// A-07-08 (ADR-0054): a file something uses keeps its row, which holds the only key to it, whoever
// writes; and an upload never turns up on a merged chart.
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { patient, storedFile, type Tx, uploadSession } from '../src/index.ts';
import { createTestTenants, fixtureId, testDb } from '../test-harness/index.ts';
import { chartId, prepareCharts } from './isolation/cases/patients.ts';
import type { PrepareContext } from './isolation/define.ts';

const TENANT = fixtureId('file guard tenant');
const OTHER = fixtureId('file guard other tenant');
const ACTOR = fixtureId('file guard actor');
const FILE = fixtureId('file guard file');
const AT = new Date('2026-12-23T08:00:00Z');
const ctx: PrepareContext = {
  tenants: [TENANT, OTHER],
  inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
};
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) => ctx.inTenant(TENANT, fn);

const row = {
  tenantId: TENANT,
  id: FILE,
  createdBy: ACTOR,
  size: 10,
  sha256: '0c'.repeat(32),
  keyId: 'k1',
  wrappedKey: Buffer.alloc(60, 1),
  createdAt: AT,
};

async function refusal(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    const { code, cause } = err as { code?: string; cause?: { code?: string } };
    return cause?.code ?? code;
  }
  return undefined;
}

describe('stored files and uploads', () => {
  beforeEach(async () => {
    await createTestTenants(TENANT, OTHER);
    await prepareCharts(ctx);
  });

  it('a file nothing uses may go; one in use stays and is not released', async () => {
    const file = { ...row, purpose: 'expense_photo' as const, mime: 'application/pdf' as const };
    await inClinic((tx) => tx.insert(storedFile).values({ ...file, thumbnail: false }));
    await inClinic((tx) => tx.delete(storedFile).where(eq(storedFile.id, FILE)));
    await inClinic((tx) => tx.insert(storedFile).values({ ...file, thumbnail: false }));
    await inClinic((tx) => tx.update(storedFile).set({ claimedAt: AT }));
    expect(await refusal(inClinic((tx) => tx.delete(storedFile)))).toBe('42501');
    expect(await refusal(inClinic((tx) => tx.update(storedFile).set({ claimedAt: null })))).toBe(
      '42501',
    );
    // The key itself is not the application's to change (no grant; rotation is an owner command).
    const newKey = { keyId: 'k2', wrappedKey: Buffer.alloc(60, 2) };
    expect(await refusal(inClinic((tx) => tx.update(storedFile).set(newKey)))).toBe('42501');
    const [kept] = await inClinic((tx) => tx.select().from(storedFile));
    expect(kept).toMatchObject({ claimedAt: AT, keyId: 'k1' });
  });

  it('an attachment’s upload names a chart, an expense photo none, and never a merged chart', async () => {
    const open = {
      ...row,
      declaredMime: 'image/png' as const,
      expiresAt: new Date('2026-12-24T08:00:00Z'),
    };
    const add = (more: { purpose: 'attachment' | 'expense_photo'; patientId?: string }) =>
      inClinic((tx) => tx.insert(uploadSession).values({ ...open, ...more }));
    expect(await refusal(add({ purpose: 'attachment' }))).toBe('23514');
    expect(await refusal(add({ purpose: 'expense_photo', patientId: chartId(0) }))).toBe('23514');
    expect(await refusal(add({ purpose: 'expense_photo' }))).toBeUndefined();
    await inClinic((tx) => tx.delete(uploadSession));
    await inClinic(async (tx) => {
      const [chart] = await tx.select().from(patient);
      if (!chart) throw new Error('no chart');
      await tx.insert(patient).values({ ...chart, id: chartId(1), fileNumber: 2 });
      await tx
        .update(patient)
        .set({ state: 'merged', mergedIntoId: chartId(1) })
        .where(eq(patient.id, chartId(0)));
    });
    expect(await refusal(add({ purpose: 'attachment', patientId: chartId(0) }))).toBe('23514');
    expect(await inClinic((tx) => tx.$count(uploadSession))).toBe(0);
  });
});
