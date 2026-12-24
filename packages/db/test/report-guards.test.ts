// A-08-05 (spec A-08 criteria 19, 21, 45, 50): what the database keeps about reports and applied
// bundles, whoever writes, the owner of the tables included.
// * a report's draft is written and deleted; issued, it only follows a chart merge;
// * a cancelled document has one replacement at a time;
// * what a bundle added is only marked undone.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clinicalDocument,
  patient,
  planBundleApplication,
  reportDraft,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { chartId } from './isolation/cases/patients.ts';
import { DOCUMENT, documentRow } from './isolation/cases/prescriptions.ts';
import { applicationRow, REPORT, reportRow } from './isolation/cases/reports.ts';
import { prepareVisit } from './isolation/cases/visit.ts';

const TENANT = fixtureId('report guard tenant');
const OTHER = fixtureId('report guard other tenant');
const ACTOR = fixtureId('report guard actor');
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
  ownerDb().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
    await tx.execute(statement);
  });
const setReport = (values: Partial<typeof reportDraft.$inferInsert>) =>
  refusal(inClinic((tx) => tx.update(reportDraft).set(values).where(eq(reportDraft.id, REPORT))));

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareVisit({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic(async (tx) => {
    await tx.insert(clinicalDocument).values({ ...documentRow(TENANT), kind: 'sick_leave' });
    await tx.insert(reportDraft).values(reportRow(TENANT));
  });
});

describe('a report’s draft', () => {
  it('is written, issued only with its document, and deleted', async () => {
    expect(await setReport({ answers: [], version: 2 })).toBeUndefined();
    expect(await setReport({ state: 'issued' })).toBe('23514');
    await inClinic((tx) => tx.delete(reportDraft));
    expect(await inClinic((tx) => tx.select().from(reportDraft))).toEqual([]);
  });

  it('is the one replacement of the document it names', async () => {
    const replacing = { ...reportRow(TENANT), replacesDocumentId: DOCUMENT };
    const add = (name: string) =>
      refusal(
        inClinic((tx) => tx.insert(reportDraft).values({ ...replacing, id: fixtureId(name) })),
      );
    expect(await add('first replacement')).toBeUndefined();
    expect(await add('second replacement')).toBe('23505');
  });
});

describe('an issued report', () => {
  beforeEach(async () => {
    expect(await setReport({ state: 'issued', documentId: DOCUMENT, version: 2 })).toBeUndefined();
  });

  it('neither changes nor goes', async () => {
    for (const statement of [
      sql`update report_draft set answers = '[]', version = 3`,
      sql`update report_draft set state = 'draft', document_id = null, version = 3`,
      sql`update report_draft set patient_id = patient_id, version = 2`,
      sql`delete from report_draft`,
    ]) {
      expect(await refusal(asOwner(statement))).toBe('42501');
    }
  });

  it('follows its chart in a merge', async () => {
    const to = chartId(1);
    await inClinic((tx) =>
      tx.insert(patient).values({
        tenantId: TENANT,
        id: to,
        fileNumber: 2,
        givenName: 'ريم',
        contactPhone: '+963930012346',
        sex: 'female',
        birthDate: '1990-03-12',
        createHash: 'a'.repeat(64),
        createdBy: ACTOR,
        updatedBy: ACTOR,
      }),
    );
    expect(await setReport({ patientId: to, version: 3 })).toBeUndefined();
  });
});

describe('what a bundle added', () => {
  it('is only marked undone, by whom and when', async () => {
    await inClinic((tx) => tx.insert(planBundleApplication).values(applicationRow(TENANT)));
    const set = (values: Partial<typeof planBundleApplication.$inferInsert>) =>
      refusal(inClinic((tx) => tx.update(planBundleApplication).set(values)));
    expect(await set({ planAdded: 'نص آخر' })).toBe('42501');
    expect(await refusal(inClinic((tx) => tx.delete(planBundleApplication)))).toBe('42501');
    expect(await set({ undoneAt: AT })).toBe('23514');
    expect(await set({ undoneAt: AT, undoneBy: ACTOR })).toBeUndefined();
  });
});
