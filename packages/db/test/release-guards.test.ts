// A-11b-03 (spec A-11b criteria 21 to 24, 70): what the database keeps about releases, whoever writes,
// the owner of the tables included: a release keeps its subject, moves one version at a time and is
// never deleted; nothing cancelled as another patient's, hidden in the chart or of an unsigned visit
// is shown; one release per subject; and a kept version never changes.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  attachment,
  clinicalDocument,
  patientRelease,
  patientReleaseVersion,
  storedFile,
  type Tx,
  visit,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { FILE, fileRow } from './isolation/cases/files.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId } from './isolation/cases/patients.ts';
import { DOCUMENT } from './isolation/cases/prescriptions.ts';
import { prepareDocument, RELEASE, releaseRow } from './isolation/cases/releases.ts';
import { VISIT } from './isolation/cases/visit.ts';

const TENANT = fixtureId('release guard tenant');
const OTHER = fixtureId('release guard other tenant');
const ACTOR = fixtureId('release guard actor');
const PAPER = fixtureId('release guard attachment');
const AT = new Date('2026-12-24T09:00:00Z');
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: TENANT, userId: ACTOR }, fn);

async function refusal(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    const { code, cause } = err as { code?: string; cause?: { code?: string } };
    return cause?.code ?? code;
  }
  return undefined;
}

/** The owner of the tables inside the clinic: no privilege stops it, only the triggers. */
const asOwner = (statement: ReturnType<typeof sql>) =>
  refusal(
    ownerDb().transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
      await tx.execute(statement);
    }),
  );

type Row = typeof patientRelease.$inferInsert;
const add = (more: Partial<Row> = {}) =>
  refusal(
    inClinic((tx) => tx.insert(patientRelease).values({ ...releaseRow(TENANT), ...more } as Row)),
  );
const change = (set: Partial<Row>) =>
  refusal(
    inClinic((tx) => tx.update(patientRelease).set(set).where(eq(patientRelease.id, RELEASE))),
  );
const cancel = (cancelReason: 'wrong_patient' | 'wrong_dates') =>
  inClinic((tx) =>
    tx
      .update(clinicalDocument)
      .set({ state: 'cancelled', cancelledAt: AT, cancelledBy: ACTOR, cancelReason, version: 2 })
      .where(eq(clinicalDocument.id, DOCUMENT)),
  );
const SUMMARY = { subject: 'summary', documentId: null, visitId: VISIT, how: 'by_doctor' } as const;
const FILED = {
  subject: 'attachment',
  documentId: null,
  attachmentId: PAPER,
  how: 'by_doctor',
} as const;

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareDocument({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
});

describe('a release', () => {
  it('starts at its first version and moves one at a time', async () => {
    expect(await add({ version: 2 })).toBe('23514');
    expect(await add({ state: 'withdrawn' })).toBe('23514');
    expect(await add()).toBeUndefined();
    expect(await change({ state: 'withdrawn' })).toBe('42501');
    expect(await change({ state: 'withdrawn', version: 3 })).toBe('42501');
    expect(await change({ state: 'withdrawn', version: 2 })).toBeUndefined();
    expect(await change({ state: 'shown', version: 3, how: 'by_doctor' })).toBeUndefined();
  });

  it('is withdrawn once it was shown, never hidden as if it had not been', async () => {
    expect(await add({ state: 'shown' })).toBeUndefined();
    expect(await change({ state: 'hidden', version: 2 })).toBe('23514');
    expect(await change({ state: 'withdrawn', version: 2 })).toBeUndefined();
    expect(await change({ state: 'hidden', version: 3 })).toBe('23514');
  });

  it('is read again at its version, a shown summary alone, and forgets it at the next', async () => {
    await add({ state: 'shown' });
    expect(await change({ checkedAt: AT })).toBe('23514');
    await inClinic((tx) =>
      tx.update(visit).set({ state: 'signed', signedAt: AT, signedBy: ACTOR, version: 2 }),
    );
    const id = fixtureId('a summary read again');
    const read = (set: Partial<Row>) =>
      refusal(
        inClinic((tx) => tx.update(patientRelease).set(set).where(eq(patientRelease.id, id))),
      );
    expect(await add({ ...SUMMARY, id, checkedAt: AT })).toBe('23514');
    expect(await add({ ...SUMMARY, id })).toBeUndefined();
    expect(await read({ checkedAt: AT })).toBeUndefined();
    expect(await read({ checkedAt: AT, by: OTHER })).toBe('42501');
    expect(await read({ checkedAt: null })).toBe('42501');
    expect(await read({ version: 2 })).toBe('42501');
    expect(await read({ version: 2, checkedAt: null })).toBeUndefined();
  });

  it('is one per subject, and names exactly one', async () => {
    expect(await add()).toBeUndefined();
    expect(await add({ id: fixtureId('another release') })).toBe('23505');
    expect(await add({ id: fixtureId('another release'), documentId: null })).toBe('23514');
    expect(await add({ id: fixtureId('another release'), visitId: VISIT })).toBe('23514');
  });

  it('keeps its subject and is never deleted, whoever writes', async () => {
    await add();
    const other = sql`update patient_release set document_id = null, version = 2`;
    expect(await asOwner(other)).toBe('42501');
    expect(await asOwner(sql`delete from patient_release`)).toBe('42501');
    expect(await refusal(inClinic((tx) => tx.delete(patientRelease)))).toBe('42501');
  });

  it('never shows a document cancelled as another patient’s; another cancelled one it may', async () => {
    await add({ state: 'hidden' });
    await cancel('wrong_patient');
    expect(await change({ state: 'shown', version: 2 })).toBe('23514');
  });

  it('shows a document cancelled for another reason', async () => {
    await add({ state: 'hidden' });
    await cancel('wrong_dates');
    expect(await change({ state: 'shown', version: 2 })).toBeUndefined();
  });

  it('shows a visit’s summary only once it is signed', async () => {
    expect(await add(SUMMARY)).toBe('23514');
    await inClinic((tx) =>
      tx.update(visit).set({ state: 'signed', signedAt: AT, signedBy: ACTOR, version: 2 }),
    );
    expect(await add(SUMMARY)).toBeUndefined();
  });

  it('shows no attachment hidden in the chart', async () => {
    const hide = { hiddenAt: AT, hiddenByMemberId: parentsOf(TENANT).membership };
    await inClinic(async (tx) => {
      await tx.insert(storedFile).values(fileRow(TENANT));
      await tx.insert(attachment).values({
        tenantId: TENANT,
        id: PAPER,
        patientId: chartId(0),
        fileId: FILE,
        type: 'lab_result',
        paperDate: '2026-12-20',
        afterSigning: false,
        uploaderMemberId: parentsOf(TENANT).membership,
        uploadedAt: AT,
        updatedAt: AT,
        updatedBy: ACTOR,
      });
      await tx.update(attachment).set({ ...hide, hiddenReason: 'duplicate' });
    });
    expect(await add(FILED)).toBe('23514');
    expect(await add({ ...FILED, state: 'hidden' })).toBeUndefined();
  });
});

describe('a kept version', () => {
  const TEXTS = { found: 'التهاب', todo: '', followUp: 'بعد أسبوع' };
  const keep = (more: Partial<typeof patientReleaseVersion.$inferInsert>) =>
    refusal(
      inClinic((tx) =>
        tx.insert(patientReleaseVersion).values({
          tenantId: TENANT,
          releaseId: RELEASE,
          version: 1,
          state: 'shown',
          how: 'by_doctor',
          at: AT,
          by: ACTOR,
          ...more,
        }),
      ),
    );

  it('never changes, and holds all three parts or none, 1,000 characters at most', async () => {
    await add();
    expect(await keep({ found: 'التهاب' })).toBe('23514');
    expect(await keep({ found: '', todo: '', followUp: '' })).toBe('23514');
    expect(await keep({ ...TEXTS, todo: 'ن'.repeat(1000) })).toBe('23514');
    expect(await keep(TEXTS)).toBeUndefined();
    expect(await keep({ version: 1 })).toBe('23505');
    expect(await keep({ version: 2 })).toBeUndefined();
    const change = inClinic((tx) => tx.update(patientReleaseVersion).set({ found: 'آخر' }));
    expect(await refusal(change)).toBe('42501');
    expect(await refusal(inClinic((tx) => tx.delete(patientReleaseVersion)))).toBe('42501');
  });
});
