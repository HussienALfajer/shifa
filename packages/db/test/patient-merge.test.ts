// A-03-08 (spec A-03 criterion 8): a merged chart in the database. `merged_into_id` must point at
// an active chart of the same clinic when a chart becomes merged; a merged chart is read-only
// (no update of its row, no new or changed rows of its chart tables); its rows may still be
// deleted (a merge step, the custom field purge).
import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { patient, patientNameToken } from '../src/schema/index.ts';
import { createTestTenants, fixtureId, syntheticPhones, testDb } from '../test-harness/index.ts';

const A = fixtureId('patient-merge tenant A');
const B = fixtureId('patient-merge tenant B');
const ACTOR = fixtureId('patient-merge actor');
const KEEP = fixtureId('patient-merge keep');
const OTHER = fixtureId('patient-merge other');
const SHELVED = fixtureId('patient-merge shelved');
const THEIRS = fixtureId('patient-merge theirs');
const db = testDb();
const [PHONE = '+963930000001'] = syntheticPhones(2026_12_08, 1);
const scope = (tenantId: string) => ({ tenantId, userId: ACTOR });
const cause = (err: unknown) =>
  (err as { cause?: { code?: string; constraint?: string } }).cause ??
  (err as { code?: string; constraint?: string });

const chart = (tenantId: string, id: string, fileNumber: number) => ({
  tenantId,
  id,
  fileNumber,
  givenName: 'سلمى',
  contactPhone: PHONE,
  sex: 'female' as const,
  birthDate: '1990-03-04',
  createHash: 'a'.repeat(64),
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

const asMerged = (into: string) => ({ state: 'merged' as const, mergedIntoId: into });

beforeEach(async () => {
  await createTestTenants(A, B);
  await db.withTenant(scope(A), async (tx) => {
    await tx.insert(patient).values([chart(A, KEEP, 1), chart(A, OTHER, 2), chart(A, SHELVED, 3)]);
    await tx
      .update(patient)
      .set({ state: 'archived', archivedAt: new Date(), archivedBy: ACTOR })
      .where(eq(patient.id, SHELVED));
  });
  await db.withTenant(scope(B), (tx) => tx.insert(patient).values(chart(B, THEIRS, 1)));
});

const merge = (into: string) =>
  db.withTenant(scope(A), (tx) =>
    tx.update(patient).set(asMerged(into)).where(eq(patient.id, OTHER)),
  );

describe('merged_into_id', () => {
  it('points at an active chart of the clinic', async () => {
    await merge(KEEP);
    const [row] = await db.withTenant(scope(A), (tx) =>
      tx.select().from(patient).where(eq(patient.id, OTHER)),
    );
    expect(row).toMatchObject({ state: 'merged', mergedIntoId: KEEP });
  });

  it('refuses an archived chart, and a chart of another clinic', async () => {
    await expect(merge(SHELVED)).rejects.toSatisfy(
      (err) => cause(err).constraint === 'patient_merged_into_active',
    );
    await expect(merge(THEIRS)).rejects.toThrow();
  });
});

describe('a merged chart is read-only', () => {
  it('refuses an update of its row, even back to active', async () => {
    await merge(KEEP);
    for (const set of [{ givenName: 'ريم' }, { state: 'active' as const, mergedIntoId: null }]) {
      await expect(
        db.withTenant(scope(A), (tx) => tx.update(patient).set(set).where(eq(patient.id, OTHER))),
      ).rejects.toSatisfy((err) => cause(err).constraint === 'patient_merged_read_only');
    }
  });

  it('refuses new rows of its chart tables, but lets them be deleted', async () => {
    const token = (patientId: string) => ({
      tenantId: A,
      patientId,
      part: 0,
      word: 0,
      token: 'سل',
      whole: false,
      keyVersion: 1,
    });
    await db.withTenant(scope(A), (tx) => tx.insert(patientNameToken).values(token(OTHER)));
    await merge(KEEP);
    await expect(
      db.withTenant(scope(A), (tx) => tx.insert(patientNameToken).values(token(OTHER))),
    ).rejects.toSatisfy((err) => cause(err).constraint === 'patient_merged_read_only');
    await db.withTenant(scope(A), (tx) =>
      tx
        .delete(patientNameToken)
        .where(and(eq(patientNameToken.tenantId, A), eq(patientNameToken.patientId, OTHER))),
    );
    await db.withTenant(scope(A), (tx) => tx.insert(patientNameToken).values(token(KEEP)));
  });
});
