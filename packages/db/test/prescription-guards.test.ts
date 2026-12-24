// A-08-03 (spec A-08 criteria 9, 10, 21): what the database keeps about issued prescriptions and
// documents, whoever writes, the owner of the tables included.
// * an issued prescription and its lines are neither changed, added to nor deleted; a draft is;
// * an issued document is only cancelled, once, and moved by a chart merge; what it prints stays;
// * a number is given once per clinic, kind and year, and the counter never goes back.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clinicalDocument,
  documentCounter,
  documentPdf,
  patient,
  prescription,
  prescriptionLine,
  storedFile,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { fileRow } from './isolation/cases/files.ts';
import { chartId } from './isolation/cases/patients.ts';
import {
  DOCUMENT,
  documentRow,
  lineRow,
  PRESCRIPTION,
  preparePrescription,
} from './isolation/cases/prescriptions.ts';

const TENANT = fixtureId('prescription guard tenant');
const OTHER = fixtureId('prescription guard other tenant');
const ACTOR = fixtureId('prescription guard actor');
const AT = new Date('2026-12-23T09:00:00Z');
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

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await preparePrescription({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic((tx) => tx.insert(prescriptionLine).values(lineRow(TENANT)));
});

const issue = () =>
  inClinic(async (tx) => {
    await tx.insert(clinicalDocument).values(documentRow(TENANT));
    await tx
      .update(prescription)
      .set({ state: 'issued', documentId: DOCUMENT, version: 2 })
      .where(eq(prescription.id, PRESCRIPTION));
  });
const setDocument = (values: Partial<typeof clinicalDocument.$inferInsert>) =>
  refusal(
    inClinic((tx) =>
      tx.update(clinicalDocument).set(values).where(eq(clinicalDocument.id, DOCUMENT)),
    ),
  );
const CANCEL = {
  state: 'cancelled' as const,
  cancelledAt: AT,
  cancelledBy: ACTOR,
  cancelReason: 'wrong_content' as const,
  version: 2,
};

describe('a draft', () => {
  it('is written, and deleted with its lines', async () => {
    await inClinic(async (tx) => {
      await tx.update(prescription).set({ version: 2 }).where(eq(prescription.id, PRESCRIPTION));
      await tx.delete(prescriptionLine);
      await tx.insert(prescriptionLine).values(lineRow(TENANT));
      await tx.delete(prescriptionLine);
      await tx.delete(prescription);
    });
    expect(await inClinic((tx) => tx.select().from(prescription))).toEqual([]);
  });

  it('is issued only with its document', async () => {
    const set = refusal(inClinic((tx) => tx.update(prescription).set({ state: 'issued' })));
    expect(await set).toBe('23514');
  });
});

describe('an issued prescription', () => {
  beforeEach(issue);

  it('does not change, nor do its lines', async () => {
    const second = { ...lineRow(TENANT), id: fixtureId('second line'), position: 2 };
    expect(await refusal(inClinic((tx) => tx.insert(prescriptionLine).values(second)))).toBe(
      '42501',
    );
    for (const statement of [
      sql`update prescription set version = 3`,
      sql`update prescription set state = 'draft', document_id = null`,
      sql`delete from prescription`,
      sql`update prescription_line set note = 'ملاحظة'`,
      sql`delete from prescription_line`,
    ]) {
      expect(await refusal(asOwner(statement))).toBe('42501');
    }
  });
});

describe('an issued document', () => {
  beforeEach(issue);

  it('keeps every column it prints', async () => {
    for (const statement of [
      sql`update clinical_document set content = '{"lines": [1]}'`,
      sql`update clinical_document set sequence = 2`,
      sql`update clinical_document set issued_at = now()`,
      sql`update clinical_document set doctor_member_id = doctor_member_id, version = 0`,
      sql`update clinical_document set state = 'cancelled', cancelled_at = now(), cancelled_by = issued_by, cancel_reason = 'wrong_content', version = 2, content = '{"lines": [1]}'`,
      sql`delete from clinical_document`,
    ]) {
      expect(await refusal(asOwner(statement))).toBe('42501');
    }
  });

  it('is cancelled once, with its reason', async () => {
    expect(await setDocument({ ...CANCEL, cancelReason: 'other' })).toBe('23514');
    expect(await setDocument({ ...CANCEL, cancelledBy: null })).toBe('23514');
    expect(await setDocument(CANCEL)).toBeUndefined();
    expect(await setDocument({ ...CANCEL, cancelReason: 'wrong_patient', version: 3 })).toBe(
      '42501',
    );
    const back = { state: 'issued' as const, cancelledAt: null, cancelledBy: null };
    expect(await setDocument({ ...back, cancelReason: null, version: 3 })).toBe('42501');
  });

  // A-08-04: «استُرجعت الورقة»
  it('is marked recovered once, after it is cancelled only', async () => {
    const recovered = { recoveredAt: AT, recoveredBy: ACTOR };
    expect(await setDocument({ ...recovered, version: 2 })).toBe('42501');
    expect(await setDocument({ ...CANCEL, ...recovered })).toBe('42501');
    expect(await setDocument(CANCEL)).toBeUndefined();
    expect(await setDocument({ recoveredAt: AT, version: 3 })).toBe('23514');
    expect(await setDocument(recovered)).toBe('42501');
    expect(await setDocument({ ...recovered, version: 3 })).toBeUndefined();
    const later = { recoveredAt: new Date(AT.getTime() + 60_000), version: 4 };
    expect(await setDocument(later)).toBe('42501');
    expect(await setDocument({ recoveredAt: null, recoveredBy: null, version: 4 })).toBe('42501');
  });

  // A-08-04 (criterion 21): one PDF is kept, and nothing replaces it.
  it('keeps the first PDF made of it', async () => {
    const file = {
      ...fileRow(TENANT),
      purpose: 'document' as const,
      claimedAt: AT,
    };
    const second = { ...file, id: fixtureId('second pdf') };
    await inClinic(async (tx) => {
      await tx.insert(storedFile).values([file, second]);
      await tx
        .insert(documentPdf)
        .values({ tenantId: TENANT, documentId: DOCUMENT, nextAttemptAt: AT });
    });
    const set = (values: Partial<typeof documentPdf.$inferInsert>) =>
      refusal(inClinic((tx) => tx.update(documentPdf).set(values)));
    expect(await set({ attempts: 1, nextAttemptAt: AT })).toBeUndefined();
    expect(await set({ fileId: file.id })).toBe('23514');
    expect(await set({ fileId: file.id, storedAt: AT })).toBeUndefined();
    expect(await set({ fileId: second.id })).toBe('42501');
    expect(await set({ fileId: null, storedAt: null })).toBe('42501');
    expect(await refusal(asOwner(sql`delete from document_pdf`))).toBe('42501');
    expect(await refusal(asOwner(sql`delete from stored_file`))).toBe('42501');
  });

  it('moves with its chart, naming where it was issued, cancelled or not', async () => {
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
    expect(await setDocument({ patientId: to, version: 2 })).toBe('42501');
    expect(await setDocument({ patientId: to, fromPatientId: from })).toBe('42501');
    expect(await setDocument({ patientId: to, fromPatientId: from, version: 2 })).toBeUndefined();
    expect(await setDocument({ ...CANCEL, version: 3 })).toBeUndefined();
  });
});

describe('a number', () => {
  it('is given once', async () => {
    await issue();
    const again = { ...documentRow(TENANT), id: fixtureId('second document') };
    expect(await refusal(inClinic((tx) => tx.insert(clinicalDocument).values(again)))).toBe(
      '23505',
    );
    const next = { ...again, kind: 'sick_leave' as const };
    expect(
      await refusal(inClinic((tx) => tx.insert(clinicalDocument).values(next))),
    ).toBeUndefined();
  });

  it('only grows', async () => {
    const first = { tenantId: TENANT, kind: 'prescription' as const, year: 2026, last: 4 };
    await inClinic((tx) => tx.insert(documentCounter).values(first));
    const set = (last: number) =>
      refusal(inClinic((tx) => tx.update(documentCounter).set({ last })));
    expect(await set(5)).toBeUndefined();
    expect(await set(5)).toBe('42501');
    expect(await set(4)).toBe('42501');
    expect(await refusal(asOwner(sql`delete from document_counter`))).toBe('42501');
  });
});
