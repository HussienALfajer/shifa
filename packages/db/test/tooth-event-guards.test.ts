// B-01-02 (spec B-01a criteria 3, 4): what the database keeps about the dental chart, whoever
// writes, the owner of the tables included.
// * an event is never changed nor removed, in an open draft too;
// * a record has one event of each version in the clinic, so no id is used on two charts;
// * a row says what its kind and its subject say, and nothing else.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Tx, toothEvent, toothMerge, visit } from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { toothEventRow, toothMergeRow } from './isolation/cases/teeth.ts';
import { prepareVisit, VISIT } from './isolation/cases/visit.ts';
import type { PrepareContext } from './isolation/define.ts';

const TENANT = fixtureId('tooth guard tenant');
const OTHER = fixtureId('tooth guard other tenant');
const ACTOR = fixtureId('tooth guard actor');
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: TENANT, userId: ACTOR }, fn);
const ctx: PrepareContext = {
  tenants: [TENANT, OTHER],
  inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
};
type Row = typeof toothEvent.$inferInsert;
const ADDED: Row = toothEventRow(TENANT);
const { id: ADDED_ID } = ADDED;

async function refusal(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    const { code, cause } = err as { code?: string; cause?: { code?: string } };
    return cause?.code ?? code;
  }
  return undefined;
}
const insert = (row: Partial<Row>, n = 2) =>
  refusal(
    inClinic((tx) =>
      tx.insert(toothEvent).values({ ...ADDED, id: fixtureId(`tooth guard ${String(n)}`), ...row }),
    ),
  );
const asOwner = (statement: ReturnType<typeof sql>) =>
  ownerDb().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
    await tx.execute(statement);
  });
/** An event that says nothing by itself. */
const BARE = { item: null, status: null, surfaces: null, referred: null } as const;
const NEXT = { ...BARE, version: 2 } as const;
const record = (n: number) => ({ recordId: fixtureId(`tooth guard record ${String(n)}`) });
const CHECK = '23514';

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareVisit(ctx);
  await inClinic((tx) => tx.insert(toothEvent).values(ADDED));
});

describe('an event of an open draft', () => {
  it('is never changed nor removed, by the application or the owner', async () => {
    expect(await refusal(inClinic((tx) => tx.update(toothEvent).set({ tooth: 26 })))).toBe('42501');
    expect(await refusal(inClinic((tx) => tx.delete(toothEvent)))).toBe('42501');
    expect(await refusal(asOwner(sql`update tooth_event set tooth = 26`))).toBe('42501');
    expect(await refusal(asOwner(sql`delete from tooth_event`))).toBe('42501');
  });

  it('is one of its version on its record in the clinic', async () => {
    expect(await insert({})).toBe('23505');
    expect(await insert(record(1))).toBeUndefined();
  });
});

describe('a merge of two charts (B-01-03)', () => {
  const row = toothMergeRow(TENANT);

  it('is kept once for a visit, a signed one too, and never changed nor removed', async () => {
    await inClinic((tx) =>
      tx
        .update(visit)
        .set({ state: 'signed', signedAt: row.mergedAt, signedBy: ACTOR })
        .where(eq(visit.id, VISIT)),
    );
    await inClinic((tx) => tx.insert(toothMerge).values(row));
    expect(await refusal(inClinic((tx) => tx.insert(toothMerge).values(row)))).toBe('23505');
    expect(await refusal(inClinic((tx) => tx.update(toothMerge).set({ kept: false })))).toBe(
      '42501',
    );
    expect(await refusal(inClinic((tx) => tx.delete(toothMerge)))).toBe('42501');
    expect(await refusal(asOwner(sql`update tooth_merge set kept = false`))).toBe('42501');
    expect(await refusal(asOwner(sql`delete from tooth_merge`))).toBe('42501');
  });

  it('names a visit of the clinic', async () => {
    const nowhere = { ...row, visitId: fixtureId('tooth guard nowhere') };
    expect(await refusal(inClinic((tx) => tx.insert(toothMerge).values(nowhere)))).toBe('23503');
  });
});

describe('a row', () => {
  it('ends or takes back what is there', async () => {
    expect(await insert({ ...NEXT, kind: 'ended', endedHow: 'wrong' }, 3)).toBeUndefined();
    expect(await insert({ ...NEXT, version: 3, kind: 'undone', undoes: ADDED_ID }, 4)).toBe(
      undefined,
    );
    const nobody = fixtureId('tooth guard nobody');
    expect(await insert({ ...NEXT, version: 4, kind: 'undone', undoes: nobody }, 5)).toBe('23503');
  });

  it('is of a note, a diagnosis or the kind of teeth', async () => {
    const note = { ...BARE, ...record(1), subject: 'note' as const, text: 'حساس للبارد' };
    expect(await insert(note, 3)).toBeUndefined();
    const diagnosis = { ...note, ...record(2), subject: 'diagnosis' as const };
    expect(await insert(diagnosis, 4)).toBe(CHECK);
    expect(await insert({ ...diagnosis, diagnosisKind: 'pulp' }, 4)).toBeUndefined();
    const teeth = { ...BARE, ...record(3), subject: 'dentition' as const, tooth: null };
    expect(await insert({ ...teeth, dentition: 'mixed' }, 5)).toBe(CHECK);
    expect(await insert({ ...teeth, dentition: 'mixed', milkTeeth: [55, 65] }, 5)).toBe(undefined);
  });

  it('is of a diagnosis picked from the list, or of an answer about a merge (B-01-03)', async () => {
    const picked = {
      ...BARE,
      ...record(1),
      command: 'diagnosis' as const,
      subject: 'diagnosis' as const,
      diagnosisKind: 'pulp' as const,
      text: 'تموّت اللب',
      diagnosisCode: 'pulp:pulp-necrosis',
      diagnosisListVersion: '2026.1',
    };
    expect(await insert(picked, 3)).toBeUndefined();
    const other = { ...picked, ...record(2) };
    expect(await insert({ ...other, diagnosisCode: 'نص حر' }, 4)).toBe(CHECK);
    expect(await insert({ ...other, diagnosisListVersion: null }, 4)).toBe(CHECK);
    const answer = { ...BARE, command: 'settle' as const, subject: 'settled' as const };
    expect(await insert({ ...answer, ...record(3) }, 5)).toBeUndefined();
    expect(await insert({ ...answer, ...record(4), tooth: null }, 6)).toBeUndefined();
    expect(await insert({ ...answer, ...record(5), text: 'نص' }, 7)).toBe(CHECK);
    expect(await insert({ ...answer, ...record(5), tooth: null, area: 'upper' }, 7)).toBe(CHECK);
    expect(await insert({ ...answer, ...record(5), beside: true }, 7)).toBe(CHECK);
  });

  it.each<[string, Partial<Row>]>([
    ['a tooth nobody has', { tooth: 19 }],
    ['a milk tooth nobody has', { tooth: 56 }],
    ['a tooth of no quadrant', { tooth: 91 }],
    ['neither a tooth nor an area', { tooth: null }],
    ['a tooth and an area', { area: 'upper' }],
    ['an area beside nothing', { tooth: null, area: 'upper', beside: true }],
    ['a surface nobody has', { surfaces: ['X' as 'M'] }],
    ['no surfaces said at all', { surfaces: null }],
    ['no item', { item: null }],
    ['a kind of its own', { kind: 'forgotten' as 'added' }],
    ['added twice', { kind: 'changed' }],
    ['a second event that adds', { version: 2 }],
    ['a unit without its bridge', { role: 'pontic' }],
    ['a note on a record of a tooth', { text: 'نص' }],
    ['an end that says what it is', { version: 2, kind: 'ended', endedHow: 'wrong' }],
    ['an end without how', { ...NEXT, kind: 'ended' }],
    ['an end by undoing', { ...NEXT, kind: 'ended', endedHow: 'undone' as 'wrong' }],
    ['an undo of nothing', { ...NEXT, kind: 'undone' }],
    [
      'a reason too long',
      { ...NEXT, kind: 'ended', endedHow: 'wrong', endedReason: 'ي'.repeat(201) },
    ],
    ['a code without its list’s version', { diagnosisCode: 'pulp:pulp-necrosis' }],
    [
      'an item picked for what is no diagnosis',
      { diagnosisCode: 'pulp:pulp-necrosis', diagnosisListVersion: '2026.1' },
    ],
    ['words too long', { detailText: 'ي'.repeat(81) }],
  ])('is refused with %s', async (_name, row) => {
    expect(await insert({ ...record(9), ...row })).toBe(CHECK);
  });
});
