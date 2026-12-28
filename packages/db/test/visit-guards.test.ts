// A-07-07 (spec A-07 criterion 19; CLN-25): what the database keeps about signed visits, whoever
// writes, the owner of the tables included.
// * a signed visit, and a deleted empty draft, changes only as a chart merge moves it;
// * its note, vitals, diagnoses, what they replaced and what signing extracted are neither added,
//   changed nor deleted;
// * an addendum is written on a signed visit only;
// * a write in a visit's note and its signing at once wait for each other.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  patient,
  type Tx,
  toothEvent,
  visit,
  visitAddendum,
  visitCondition,
  visitDiagnosis,
  visitDiagnosisRevision,
  visitObservation,
  visitSection,
  visitSectionRevision,
  visitService,
  vitalSet,
  vitalSetRevision,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId } from './isolation/cases/patients.ts';
import { toothEventRow } from './isolation/cases/teeth.ts';
import { VISIT } from './isolation/cases/visit.ts';
import { prepareVitals, VITALS } from './isolation/cases/vitals.ts';
import type { PrepareContext } from './isolation/define.ts';

const TENANT = fixtureId('visit guard tenant');
const OTHER = fixtureId('visit guard other tenant');
const ACTOR = fixtureId('visit guard actor');
const DIAGNOSIS = fixtureId('visit guard diagnosis');
const AT = new Date('2026-12-23T08:00:00Z');
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: TENANT, userId: ACTOR }, fn);
const ctx: PrepareContext = {
  tenants: [TENANT, OTHER],
  inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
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

const named = {
  kind: 'free_text' as const,
  text: 'تشخيص تجريبي',
  certainty: 'confirmed' as const,
};
const saved = { savedBy: ACTOR, savedAt: AT };
const replaced = { replacedBy: ACTOR, replacedAt: AT };
const own = { tenantId: TENANT, visitId: VISIT };
const values = {
  takenAt: AT,
  pulse: '80',
  ageBand: 'adult' as const,
  marks: {},
  rangeSource: 'platform' as const,
  rangeVersion: '2026.1',
};

/** One insert into each table that holds a visit's content. */
const INSERTS: Record<string, (tx: Tx, n: number) => Promise<unknown>> = {
  visit_section: (tx, n) =>
    tx
      .insert(visitSection)
      .values({ ...own, linkId: `plan_${String(n)}`, text: 'نص', version: 1, ...saved }),
  visit_section_revision: (tx, n) =>
    tx
      .insert(visitSectionRevision)
      .values({ ...own, linkId: 'plan', version: n, text: 'نص', ...saved, ...replaced }),
  vital_set: (tx) =>
    tx.insert(vitalSet).values({ ...own, ...values, recordedBy: ACTOR, updatedBy: ACTOR }),
  vital_set_revision: (tx, n) =>
    tx.insert(vitalSetRevision).values({
      tenantId: TENANT,
      vitalSetId: VITALS,
      version: n,
      ...values,
      savedBy: ACTOR,
      ...replaced,
    }),
  visit_diagnosis: (tx) =>
    tx.insert(visitDiagnosis).values({ ...own, ...named, addedBy: ACTOR, addedAt: AT, ...saved }),
  visit_diagnosis_revision: (tx, n) =>
    tx.insert(visitDiagnosisRevision).values({
      ...own,
      diagnosisId: DIAGNOSIS,
      version: n,
      ...named,
      status: 'active',
      removed: false,
      ...saved,
      ...replaced,
    }),
  visit_service: (tx, n) =>
    tx.insert(visitService).values({
      ...own,
      position: n,
      invoiceId: ACTOR,
      invoiceLineId: ACTOR,
      serviceId: ACTOR,
      name: 'خدمة',
      quantity: 1,
      unitCurrency: 'SYP',
      unitPriceMinor: 1n,
    }),
  visit_observation: (tx, n) =>
    tx.insert(visitObservation).values({
      ...own,
      vitalSetId: VITALS,
      observed: n === 1 ? 'pulse' : 'spo2',
      code: '8867-4',
      unit: '/min',
      definitionVersion: '2026.1',
      value: '80',
      observedAt: AT,
    }),
  tooth_event: (tx, n) =>
    tx.insert(toothEvent).values({
      ...toothEventRow(TENANT),
      id: fixtureId(`visit guard tooth event ${String(n)}`),
      recordId: fixtureId(`visit guard tooth record ${String(n)}`),
    }),
  visit_condition: (tx, n) =>
    tx.insert(visitCondition).values({
      ...own,
      diagnosisId: fixtureId(`visit guard condition ${String(n)}`),
      ...named,
      status: 'active',
      recordedAt: AT,
    }),
};

const signIn = (tx: Tx) =>
  tx
    .update(visit)
    .set({ state: 'signed', signedAt: AT, signedBy: ACTOR })
    .where(eq(visit.id, VISIT));
const discardIn = (tx: Tx) =>
  tx.update(visit).set({ discardedAt: AT, discardedBy: ACTOR }).where(eq(visit.id, VISIT));

/** The owner of the tables inside the clinic: no privilege stops it, only the triggers. */
const asOwner = (statement: ReturnType<typeof sql>) =>
  ownerDb().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
    await tx.execute(statement);
  });

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareVitals(ctx);
  for (const insert of Object.values(INSERTS)) await inClinic((tx) => insert(tx, 1));
});

describe.each([
  ['a signed visit', signIn],
  ['a deleted draft', discardIn],
])('%s', (_name, close) => {
  beforeEach(async () => {
    await inClinic(close);
  });

  it.each(Object.keys(INSERTS))('takes nothing new, changed or removed in %s', async (table) => {
    const insert = INSERTS[table];
    if (!insert) throw new Error('no insert');
    expect(await refusal(inClinic((tx) => insert(tx, 2)))).toBe('42501');
    const name = sql.identifier(table);
    expect(await refusal(asOwner(sql`update ${name} set id = id`))).toBe('42501');
    expect(await refusal(asOwner(sql`delete from ${name}`))).toBe('42501');
  });

  it('keeps every column but those a chart merge moves', async () => {
    const set = (values: Partial<typeof visit.$inferInsert>) =>
      refusal(inClinic((tx) => tx.update(visit).set(values).where(eq(visit.id, VISIT))));
    expect(await set({ state: 'draft', signedAt: null, signedBy: null, version: 2 })).toBe(
      _name === 'a signed visit' ? '42501' : undefined,
    );
    expect(await set({ signedAt: new Date(), signedBy: ACTOR })).not.toBeUndefined();
    expect(await set({ discardedAt: null, discardedBy: null })).toBe(
      _name === 'a deleted draft' ? '42501' : undefined,
    );
    expect(await set({ createdAt: AT })).toBe('42501');
    expect(await set({ templateVersion: 2 })).toBe('42501');
    expect(await set({ appointmentId: null })).toBe('42501');
    expect(await refusal(asOwner(sql`delete from visit`))).toBe('42501');
    // Another chart only with where the visit came from, and a version that never goes back.
    const [from, to] = [chartId(0), chartId(1)];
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
    const move = { patientId: to, fromPatientId: from, version: 3, updatedBy: null };
    expect(await set({ ...move, fromPatientId: null })).toBe('42501');
    expect(await set({ ...move, fromPatientId: to })).toBe('42501');
    expect(await set({ ...move, version: 1 })).toBe('42501');
    expect(await set({ fromPatientId: from, version: 3 })).toBe('42501');
    expect(await set(move)).toBeUndefined();
    expect(await set({ version: 1 })).toBe('42501');
  });
});

describe('addenda', () => {
  const add = () =>
    refusal(
      inClinic((tx) =>
        tx.insert(visitAddendum).values({
          ...own,
          reason: 'result',
          text: 'ملحق',
          authorMemberId: parentsOf(TENANT).membership,
          writtenAt: AT,
        }),
      ),
    );

  it('are written on a signed visit only, and never changed', async () => {
    expect(await add()).toBe('42501');
    await inClinic(signIn);
    expect(await add()).toBeUndefined();
    expect(await refusal(inClinic((tx) => tx.update(visitAddendum).set({ text: 'غيره' })))).toBe(
      '42501',
    );
    expect(await refusal(inClinic((tx) => tx.delete(visitAddendum)))).toBe('42501');
  });
});

describe('a write and the signing at once', () => {
  it('wait for each other: what comes after the signing is refused', async () => {
    let write: Promise<string | undefined> | undefined;
    await inClinic(async (tx) => {
      await signIn(tx);
      write = refusal(
        inClinic(
          (other) =>
            INSERTS['visit_section']?.(other, 2) ?? Promise.reject(new Error('no such insert')),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    expect(await write).toBe('42501');
  });
});
