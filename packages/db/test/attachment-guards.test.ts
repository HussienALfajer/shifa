// A-07-09 (spec A-07 criteria 25, 54, 57): what the database keeps about attachments and expense
// photos, whoever writes: an attachment is never deleted and keeps its file and uploader, hiding
// always says why, a merged chart takes none; and only an expense of a session not closed takes a
// photo, which never changes.
import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  attachment,
  cashMovement,
  cashMovementPhoto,
  cashSession,
  expenseCategory,
  patient,
  storedFile,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { prepareCashSession, SESSION } from './isolation/cases/cash-session.ts';
import { FILE, fileRow } from './isolation/cases/files.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId } from './isolation/cases/patients.ts';
import { prepareVisit, VISIT } from './isolation/cases/visit.ts';
import type { PrepareContext } from './isolation/define.ts';

const TENANT = fixtureId('attachment guard tenant');
const OTHER = fixtureId('attachment guard other tenant');
const ACTOR = fixtureId('attachment guard actor');
const AT = new Date('2026-12-23T08:00:00Z');
const MEMBER = parentsOf(TENANT).membership;
const ctx: PrepareContext = {
  tenants: [TENANT, OTHER],
  inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
};
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) => ctx.inTenant(TENANT, fn);

async function refusal(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    const { code, cause } = err as { code?: string; cause?: { code?: string } };
    return cause?.code ?? code;
  }
  return undefined;
}

const row = {
  tenantId: TENANT,
  patientId: chartId(0),
  fileId: FILE,
  type: 'lab_result' as const,
  paperDate: '2026-12-20',
  afterSigning: false,
  uploaderMemberId: MEMBER,
  uploadedAt: AT,
  updatedAt: AT,
  updatedBy: ACTOR,
};
type Row = typeof attachment.$inferInsert;
const add = (more: Partial<Row> = {}) =>
  inClinic((tx) => tx.insert(attachment).values({ ...row, ...more }));
const change = (set: Partial<Row>) =>
  refusal(inClinic((tx) => tx.update(attachment).set(set).where(eq(attachment.tenantId, TENANT))));

describe('attachments', () => {
  beforeEach(async () => {
    await createTestTenants(TENANT, OTHER);
    await prepareVisit(ctx);
    await inClinic((tx) => tx.insert(storedFile).values(fileRow(TENANT)));
  });

  it('is never deleted, and keeps its file, its uploader and its time', async () => {
    await add({ visitId: VISIT });
    expect(await refusal(inClinic((tx) => tx.delete(attachment)))).toBe('42501');
    expect(await change({ fileId: fixtureId('another file') })).toBe('42501');
    expect(await change({ uploaderMemberId: fixtureId('another member') })).toBe('42501');
    expect(await change({ uploadedAt: new Date('2026-12-24T08:00:00Z') })).toBe('42501');
    expect(await change({ type: 'photo', paperDate: '2026-12-21', version: 2 })).toBeUndefined();
    expect(await refusal(add())).toBe('23505'); // one file, one attachment
  });

  it('says who hid it and why, with words for «another reason»', async () => {
    await add();
    expect(await change({ hiddenAt: AT })).toBe('23514');
    expect(await change({ hiddenAt: AT, hiddenByMemberId: MEMBER })).toBe('23514');
    const hidden = { hiddenAt: AT, hiddenByMemberId: MEMBER };
    expect(await change({ ...hidden, hiddenReason: 'other' })).toBe('23514');
    expect(await change({ hiddenNote: 'سبب بلا إخفاء' })).toBe('23514');
    expect(await change({ ...hidden, hiddenReason: 'duplicate' })).toBeUndefined();
    expect(
      await change({ hiddenAt: null, hiddenByMemberId: null, hiddenReason: null }),
    ).toBeUndefined();
  });

  it('is after signing only with a visit, and never on a merged chart', async () => {
    expect(await refusal(add({ afterSigning: true }))).toBe('23514');
    await inClinic(async (tx) => {
      const [chart] = await tx.select().from(patient);
      if (!chart) throw new Error('no chart');
      await tx.insert(patient).values({ ...chart, id: chartId(1), fileNumber: 2 });
    });
    await add({ patientId: chartId(1) });
    await inClinic((tx) =>
      tx
        .update(patient)
        .set({ state: 'merged', mergedIntoId: chartId(1) })
        .where(eq(patient.id, chartId(0))),
    );
    expect(await change({ patientId: chartId(0) })).toBe('23514');
  });
});

describe('photos of an expense’s paper', () => {
  const CATEGORY = fixtureId('attachment guard category');
  const EXPENSE = fixtureId('attachment guard expense');
  const DEPOSIT = fixtureId('attachment guard deposit');
  const photo = (movementId: string, fileId: string = FILE) =>
    refusal(
      inClinic((tx) =>
        tx
          .insert(cashMovementPhoto)
          .values({ tenantId: TENANT, movementId, fileId, attachedBy: ACTOR, attachedAt: AT }),
      ),
    );

  beforeEach(async () => {
    await createTestTenants(TENANT, OTHER);
    await prepareCashSession(ctx);
    await inClinic(async (tx) => {
      const file = { ...fileRow(TENANT), purpose: 'expense_photo' as const };
      await tx.insert(storedFile).values([file, { ...file, id: fixtureId('second photo') }]);
      await tx
        .insert(expenseCategory)
        .values({ tenantId: TENANT, id: CATEGORY, label: 'قرطاسية', position: 0 });
      const movement = {
        tenantId: TENANT,
        sessionId: SESSION,
        currency: 'SYP' as const,
        amountMinor: -1000n,
        createdBy: ACTOR,
      };
      await tx.insert(cashMovement).values([
        { ...movement, id: EXPENSE, kind: 'expense', expenseCategoryId: CATEGORY },
        { ...movement, id: DEPOSIT, kind: 'safe_deposit' },
      ]);
    });
  });

  it('only an expense takes one; another photo is another row and none ever changes', async () => {
    expect(await photo(DEPOSIT)).toBe('42501');
    expect(await photo(EXPENSE)).toBeUndefined();
    expect(await photo(EXPENSE)).toBe('23505');
    expect(await photo(EXPENSE, fixtureId('second photo'))).toBeUndefined();
    expect(await refusal(inClinic((tx) => tx.delete(cashMovementPhoto)))).toBe('42501');
    const asOwner = ownerDb().transaction(async (tx) => {
      await tx.execute('alter table cash_movement_photo no force row level security');
      await tx.update(cashMovementPhoto).set({ attachedBy: MEMBER });
    });
    expect(await refusal(asOwner)).toBe('42501');
    expect(await inClinic((tx) => tx.$count(cashMovementPhoto))).toBe(2);
  });

  it('a closed session takes none', async () => {
    await inClinic((tx) =>
      tx
        .update(cashSession)
        .set({
          state: 'closed',
          countedAt: AT,
          countedBy: ACTOR,
          countCommandId: fixtureId('attachment guard count'),
          closedAt: AT,
        })
        .where(and(eq(cashSession.tenantId, TENANT), eq(cashSession.id, SESSION))),
    );
    expect(await photo(EXPENSE)).toBe('42501');
  });
});
