// B-02-09 (spec B-02c criteria 5, 8, 10, 13): what the database keeps about a consent, whoever
// writes, the owner of the tables included.
// * a text, a treatment it names and how the consent of a work stood are never changed nor removed;
// * what a consent names, says and was signed with never changes, and it goes one way;
// * a refusal, a withdrawal and a cancelling are written once;
// * its paper is its own, with its own signature, and its photo is of the same chart;
// * it moves to another chart after its paper did, remembering its own;
// * a session that is with a patient is of the sign-in role alone.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  attachment,
  clinicalDocument,
  consentText,
  dentalConsent,
  dentalConsentItem,
  dentalDone,
  dentalDoneConsent,
  patient,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { DONE, doneRow } from './isolation/cases/dental-charges.ts';
import {
  CONSENT,
  CONSENT_PAPER,
  CONSENT_PHOTO,
  CONSENT_SIGNATURE,
  consentItemRow,
  consentPaperRow,
  consentRow,
  consentTextRow,
  prepareConsent,
} from './isolation/cases/dental-consents.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId, secondChart } from './isolation/cases/patients.ts';

const TENANT = fixtureId('consent guard tenant');
const OTHER = fixtureId('consent guard other tenant');
const ACTOR = fixtureId('consent guard actor');
const AT = new Date('2026-12-30T09:00:00Z');
const LATER = new Date('2026-12-30T10:00:00Z');
const [OWN, SECOND] = [chartId(0), chartId(1)];
const [DENIED, CHECK, TAKEN] = ['42501', '23514', '23505'];
type Row = Partial<typeof dentalConsent.$inferInsert>;

const inClinic = <T>(fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: TENANT, userId: ACTOR }, fn);
async function codeOf(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    const { code, cause } = err as { code?: string; cause?: { code?: string } };
    return cause?.code ?? code;
  }
  return undefined;
}
const refusal = (fn: (tx: Tx) => Promise<unknown>) => codeOf(inClinic(fn));
const asOwner = (statement: ReturnType<typeof sql>) =>
  codeOf(
    ownerDb().transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
      await tx.execute(statement);
    }),
  );
let version = 1;
/** One write of the consent, a version on. */
const consent = async (set: Row) => {
  const code = await refusal((tx) =>
    tx
      .update(dentalConsent)
      .set({ version: version + 1, ...set })
      .where(eq(dentalConsent.id, CONSENT)),
  );
  if (code === undefined) version += 1;
  return code;
};
const present = parentsOf(TENANT).membership;
const HANDED: Row = {
  ...{ state: 'with_patient', handOverId: fixtureId('hand over'), presentMemberId: present },
};
const SIGNED: Row = {
  ...{ state: 'signed', signerName: 'مريض تجريبي', signedAt: AT, signedOn: '2026-12-30' },
  ...{ signatureFileId: CONSENT_SIGNATURE, documentId: CONSENT_PAPER },
};
const WITHDRAWN: Row = {
  ...{ state: 'withdrawn', saidOn: '2026-12-31', saidAt: LATER, saidBy: ACTOR },
};
const CANCELLED: Row = {
  ...{ state: 'cancelled', cancelledOn: '2026-12-31', cancelledAt: LATER, cancelledBy: ACTOR },
  cancelReason: 'سبب تجريبي',
};
const NO_SIGNATURE = { signatureFileId: null, signatureClean: null };
const issue = (set: object = {}) =>
  inClinic((tx) =>
    tx.insert(clinicalDocument).values({
      ...consentPaperRow(TENANT),
      ...{ signatureFileId: CONSENT_SIGNATURE, signatureClean: false },
      ...set,
    }),
  );
const signIt = async () => {
  await issue();
  expect(await consent(HANDED)).toBeUndefined();
  expect(await consent(SIGNED)).toBeUndefined();
};

beforeEach(async () => {
  version = 1;
  await createTestTenants(TENANT, OTHER);
  await prepareConsent({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic(async (tx) => {
    await tx.insert(dentalConsent).values(consentRow(TENANT));
    await tx.insert(dentalConsentItem).values(consentItemRow(TENANT));
    await tx.insert(dentalDone).values(doneRow(TENANT));
    await tx.insert(patient).values(secondChart(TENANT));
  });
});

describe('what is only added', () => {
  it('is never changed nor removed, by the application or the owner', async () => {
    const went = { doneId: DONE, commandId: fixtureId('a command'), kind: 'extraction' } as const;
    await inClinic((tx) =>
      tx.insert(dentalDoneConsent).values({
        ...{ tenantId: TENANT, ...went, word: 'none', wentOn: true },
        ...{ createdBy: ACTOR, createdAt: AT },
      }),
    );
    expect(await refusal((tx) => tx.update(consentText).set({ title: 'آخر' }))).toBe(DENIED);
    expect(await refusal((tx) => tx.delete(dentalConsentItem))).toBe(DENIED);
    for (const table of ['consent_text', 'dental_consent_item', 'dental_done_consent']) {
      const name = sql.identifier(table);
      expect(await asOwner(sql`update ${name} set tenant_id = tenant_id`), table).toBe(DENIED);
      expect(await asOwner(sql`delete from ${name}`), table).toBe(DENIED);
    }
    expect(await asOwner(sql`delete from dental_consent`)).toBe(DENIED);
  });

  it('numbers a clinic’s texts once, and an archiving has no words', async () => {
    const row = { ...consentTextRow(TENANT), id: fixtureId('another text') };
    const add = (set: object) => refusal((tx) => tx.insert(consentText).values({ ...row, ...set }));
    expect(await add({})).toBe(TAKEN);
    expect(await add({ seq: 2 })).toBe(TAKEN);
    expect(await add({ seq: 2, version: null })).toBe(CHECK);
    const none = { version: null, title: null, parts: null, statement: null };
    expect(await add({ seq: 2, ...none })).toBeUndefined();
  });

  it('says of a work what the question said', async () => {
    const add = (set: object) =>
      refusal((tx) =>
        tx.insert(dentalDoneConsent).values({
          ...{ tenantId: TENANT, doneId: DONE, commandId: fixtureId('went on') },
          ...{ kind: 'extraction', word: 'none', wentOn: true, createdBy: ACTOR, createdAt: AT },
          ...set,
        }),
      );
    expect(await add({ word: 'signed' })).toBe(CHECK);
    expect(await add({ word: 'old' })).toBe(CHECK);
    expect(await add({ word: 'old', consentId: CONSENT, consentOn: '2026-01-02' })).toBeUndefined();
    expect(await add({})).toBe(TAKEN);
  });
});

describe('a consent', () => {
  it('keeps what it names and says from its start', async () => {
    for (const set of [
      { line: 'سطر آخر' },
      { words: { title: 'آخر' } },
      { kind: 'general' as const },
      { dentistMemberId: present, branchId: parentsOf(TENANT).branch, createdBy: fixtureId('x') },
    ]) {
      expect(await consent(set)).toBe(DENIED);
    }
    expect(await asOwner(sql`update dental_consent set version = 9, line = 'سطر آخر'`)).toBe(
      DENIED,
    );
    expect(await consent({ version: 1, state: 'cancelled' })).toBe(DENIED);
  });

  it('is signed after it was handed over, on a paper of its own with its signature', async () => {
    await issue();
    expect(await consent(SIGNED)).toBe(DENIED);
    expect(await consent({ ...HANDED, handOverId: null })).toBe(CHECK);
    expect(await consent(HANDED)).toBeUndefined();
    expect(await consent({ ...SIGNED, signatureFileId: null })).toBe(CHECK);
    expect(await consent({ ...SIGNED, signerName: null })).toBe(CHECK);
    expect(await consent(SIGNED)).toBeUndefined();
  });

  it('is on no other paper', async () => {
    await issue(NO_SIGNATURE);
    expect(await consent(HANDED)).toBeUndefined();
    expect(await consent(SIGNED)).toBe(CHECK);
  });

  it('stays as it was signed, whatever comes after', async () => {
    await signIt();
    for (const set of [
      { signerName: 'اسم آخر' },
      { signedAt: LATER },
      { signatureFileId: null },
      { documentId: null },
      { handOverId: fixtureId('another hand over') },
      { state: 'draft' as const },
      { state: 'refused' as const, saidOn: '2026-12-31', saidAt: LATER, saidBy: ACTOR },
    ]) {
      expect(await consent(set)).toBe(DENIED);
    }
    expect(await consent(WITHDRAWN)).toBeUndefined();
    expect(await consent({ saidOn: '2026-12-30' })).toBe(DENIED);
    expect(await consent({ ...WITHDRAWN, state: 'signed' })).toBe(DENIED);
    expect(await consent(CANCELLED)).toBeUndefined();
    expect(await consent({ cancelReason: 'سبب آخر' })).toBe(DENIED);
    expect(await consent({ state: 'draft' })).toBe(DENIED);
  });

  it('is signed on paper with the photo of its own chart', async () => {
    await issue(NO_SIGNATURE);
    const { signerName: _, ...signed } = SIGNED;
    const paper = { ...signed, state: 'on_paper' as const, presentMemberId: present };
    expect(await consent({ ...paper, signatureFileId: null })).toBe(CHECK);
    await inClinic((tx) =>
      tx.update(attachment).set({ patientId: SECOND, fromPatientId: OWN, version: 2 }),
    );
    const photo = { ...paper, signatureFileId: null, photoId: CONSENT_PHOTO };
    expect(await consent(photo)).toBe(CHECK);
    await inClinic((tx) =>
      tx.update(attachment).set({ patientId: OWN, fromPatientId: OWN, version: 3 }),
    );
    expect(await consent(photo)).toBeUndefined();
    // The same sheet is not the signature of another, until this one is cancelled.
    const second = fixtureId('second consent');
    await inClinic((tx) => tx.insert(dentalConsent).values({ ...consentRow(TENANT), id: second }));
    const documentId = fixtureId('second consent paper');
    await issue({ id: documentId, ...NO_SIGNATURE, sequence: 99 });
    const onSecond = () =>
      refusal((tx) =>
        tx
          .update(dentalConsent)
          .set({ ...photo, documentId, version: 2 })
          .where(eq(dentalConsent.id, second)),
      );
    expect(await onSecond()).toBe(TAKEN);
    expect(await consent(CANCELLED)).toBeUndefined();
    expect(await onSecond()).toBeUndefined();
  });

  it('is refused with a signature or without, and says why once', async () => {
    const no: Row = { state: 'refused', saidOn: '2026-12-30', saidAt: AT, saidBy: ACTOR };
    expect(await consent({ ...no, saidAt: null })).toBe(CHECK);
    expect(await consent({ ...no, saidReason: 'سبب تجريبي' })).toBeUndefined();
    expect(await consent({ saidReason: 'سبب آخر' })).toBe(DENIED);
    expect(await consent({ state: 'with_patient' })).toBe(DENIED);
  });

  it('moves to another chart after its paper did, and remembers its own', async () => {
    await signIt();
    const move = { patientId: SECOND, fromPatientId: OWN };
    expect(await consent(move)).toBe(DENIED);
    await inClinic((tx) => tx.update(clinicalDocument).set({ ...move, version: 2 }));
    expect(await consent({ patientId: SECOND })).toBe(DENIED);
    expect(await consent({ fromPatientId: SECOND })).toBe(DENIED);
    expect(await consent(move)).toBeUndefined();
  });

  it('has a paper that no other replaces', async () => {
    await signIt();
    const second = {
      id: fixtureId('second paper'),
      sequence: 2,
      replacesDocumentId: CONSENT_PAPER,
    };
    expect(await codeOf(issue({ ...second, ...NO_SIGNATURE }))).toBe(CHECK);
    expect(await codeOf(issue({ id: fixtureId('third'), sequence: 3, signing: 'image' }))).toBe(
      CHECK,
    );
  });
});

it('tells the application nothing of a session that is with a patient', async () => {
  expect(await refusal((tx) => tx.execute(sql`select with_patient_id from session`))).toBe(DENIED);
  expect(await refusal((tx) => tx.execute(sql`update session set with_patient_id = null`))).toBe(
    DENIED,
  );
});
