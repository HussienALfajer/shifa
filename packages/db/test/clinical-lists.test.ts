// A-07-04 at the database (spec A-07 criterion 60): the super admin records a review only in its
// action and as itself, enables only a reviewed version, hides only in its action; nothing is
// changed or deleted; a clinic reads which version is live and its review, never who or why.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PlatformEvent } from '../src/index.ts';
import { clinicalListChange, clinicalListReview } from '../src/schema/index.ts';
import {
  createTestTenants,
  fixtureId,
  testDb,
  testPlatformDb,
  withoutTenant,
} from '../test-harness/index.ts';

const A = fixtureId('clinical lists tenant');
const ADMIN = fixtureId('clinical lists admin');

async function refused(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e.code ?? e.cause?.code;
  }
  return undefined;
}

const review = (event: PlatformEvent, by = ADMIN, version = '2026.1') =>
  testPlatformDb().withPlatformAdmin({ actorId: ADMIN, event }, (tx) =>
    tx.insert(clinicalListReview).values({
      listKey: 'diagnoses',
      version,
      reviewerName: 'د. مراجع تجريبي',
      reviewedOn: '2026-12-20',
      recordedBy: by,
      recordedByName: 'مشرف تجريبي',
      recordedAt: new Date(),
    }),
  );

const change = (
  event: PlatformEvent,
  action: 'enable' | 'hide',
  { by = ADMIN, seq = 1, version = '2026.1' } = {},
) =>
  testPlatformDb().withPlatformAdmin({ actorId: ADMIN, event }, (tx) =>
    tx.insert(clinicalListChange).values({
      listKey: 'diagnoses',
      seq,
      action,
      version,
      reason: 'سبب تجريبي كافٍ',
      changedBy: by,
      changedByName: 'مشرف تجريبي',
      at: new Date(),
    }),
  );

beforeEach(async () => {
  await createTestTenants(A);
});

describe('the super admin’s writes', () => {
  it('record a review only in its action and as themselves, once per version', async () => {
    expect(await refused(() => review('clinical_list.enabled'))).toBe('42501');
    expect(await refused(() => review('clinical_list.reviewed', fixtureId('another')))).toBe(
      '42501',
    );
    await review('clinical_list.reviewed');
    expect(await refused(() => review('clinical_list.reviewed'))).toBe('23505');
  });

  it('name the reviewer’s profession for medicines and reports (A-08-02)', async () => {
    const record = (listKey: 'drugs' | 'rx_templates' | 'report_wording', role: string | null) =>
      testPlatformDb().withPlatformAdmin(
        { actorId: ADMIN, event: 'clinical_list.reviewed' },
        (tx) =>
          tx.execute(sql`insert into clinical_list_review
              (list_key, version, reviewer_name, reviewer_role, reviewed_on, recorded_by,
               recorded_by_name, recorded_at)
            values (${listKey}, '2026.1', 'مراجع تجريبي', ${role}, '2026-12-20', ${ADMIN},
                    'مشرف تجريبي', now())`),
      );
    for (const key of ['drugs', 'rx_templates', 'report_wording'] as const) {
      expect(await refused(() => record(key, null)), key).toBe('23514');
      expect(await refused(() => record(key, 'nurse')), key).toBe('23514');
      expect(await refused(() => record(key, 'pharmacist')), key).toBeUndefined();
    }
  });

  it('of the tooth card’s diagnoses need no profession: a dentist reviews them (B-01-03)', async () => {
    const recorded = testPlatformDb().withPlatformAdmin(
      { actorId: ADMIN, event: 'clinical_list.reviewed' },
      (tx) =>
        tx.insert(clinicalListReview).values({
          listKey: 'dental_diagnoses',
          version: '2026.1',
          reviewerName: 'د. مراجع تجريبي',
          reviewedOn: '2026-12-20',
          recordedBy: ADMIN,
          recordedByName: 'مشرف تجريبي',
          recordedAt: new Date(),
        }),
    );
    expect(await refused(() => recorded)).toBeUndefined();
  });

  it('enable a reviewed version only, each action in its own', async () => {
    expect(await refused(() => change('clinical_list.enabled', 'enable'))).toBe('42501');
    await review('clinical_list.reviewed');
    expect(await refused(() => change('clinical_list.hidden', 'enable'))).toBe('42501');
    expect(await refused(() => change('clinical_list.enabled', 'hide'))).toBe('42501');
    expect(
      await refused(() => change('clinical_list.enabled', 'enable', { version: '2027.1' })),
    ).toBe('42501');
    await change('clinical_list.enabled', 'enable');
    expect(await refused(() => change('clinical_list.hidden', 'hide'))).toBe('23505');
    await change('clinical_list.hidden', 'hide', { seq: 2 });
  });

  it('open the consents’ texts with both reviews alone, the second by itself (B-02-09)', async () => {
    const record = (role: 'dentist' | 'lawyer' | 'doctor' | null, version = '2026.1') =>
      testPlatformDb().withPlatformAdmin(
        { actorId: ADMIN, event: 'clinical_list.reviewed' },
        (tx) =>
          tx.insert(clinicalListReview).values({
            ...{ listKey: 'consent_texts', version, reviewerRole: role },
            ...{ reviewerName: 'مراجع تجريبي', reviewedOn: '2026-12-20', recordedBy: ADMIN },
            ...{ recordedByName: 'مشرف تجريبي', recordedAt: new Date() },
          }),
      );
    const open = (event: PlatformEvent, seq = 1, version = '2026.1') =>
      testPlatformDb().withPlatformAdmin({ actorId: ADMIN, event }, (tx) =>
        tx.insert(clinicalListChange).values({
          ...{ listKey: 'consent_texts', seq, action: 'enable', version, at: new Date() },
          ...{ reason: 'سبب تجريبي كافٍ', changedBy: ADMIN, changedByName: 'مشرف تجريبي' },
        }),
      );
    expect(await refused(() => record(null))).toBe('23514');
    expect(await refused(() => record('doctor'))).toBe('23514');
    await record('dentist');
    expect(await refused(() => record('dentist'))).toBe('23505');
    for (const event of ['clinical_list.enabled', 'clinical_list.reviewed'] as const) {
      expect(await refused(() => open(event)), event).toBe('42501');
    }
    await record('lawyer', '2027.1');
    expect(await refused(() => open('clinical_list.reviewed'))).toBe('42501');
    await record('lawyer');
    expect(await refused(() => open('clinical_list.hidden'))).toBe('42501');
    expect(await refused(() => open('clinical_list.reviewed'))).toBeUndefined();
    expect(await refused(() => open('clinical_list.enabled', 2))).toBeUndefined();
    // No other list is opened by its review.
    await review('clinical_list.reviewed');
    expect(await refused(() => change('clinical_list.reviewed', 'enable'))).toBe('42501');
  });

  it('change and delete nothing', async () => {
    for (const statement of [
      sql`update clinical_list_change set reason = 'سبب آخر كافٍ'`,
      sql`delete from clinical_list_change`,
      sql`update clinical_list_review set reviewer_name = 'آخر'`,
      sql`delete from clinical_list_review`,
    ]) {
      const act = () =>
        testPlatformDb().withPlatformAdmin(
          { actorId: ADMIN, event: 'clinical_list.enabled' },
          (tx) => tx.execute(statement),
        );
      expect(await refused(act)).toBe('42501');
    }
  });
});

describe('a clinic', () => {
  it('reads what is live and its review, not who decided or why', async () => {
    await review('clinical_list.reviewed');
    await change('clinical_list.enabled', 'enable');
    const read = (statement: ReturnType<typeof sql>) =>
      testDb().withTenant(
        { tenantId: A, userId: ADMIN },
        async (tx) => (await tx.execute(statement)).rows,
      );
    expect(await read(sql`select version, action from clinical_list_change`)).toEqual([
      { version: '2026.1', action: 'enable' },
    ]);
    expect(await read(sql`select reviewer_name from clinical_list_review`)).toHaveLength(1);
    expect(await refused(() => read(sql`select reason from clinical_list_change`))).toBe('42501');
    expect(await refused(() => read(sql`select note from clinical_list_review`))).toBe('42501');
    expect(
      await refused(() => read(sql`insert into clinical_list_change (list_key) values ('x')`)),
    ).toBe('42501');
    const outside = await withoutTenant(testDb(), async (tx) => {
      const { rows } = await tx.execute(sql`select version from clinical_list_change`);
      return rows;
    });
    expect(outside).toEqual([]);
  });
});
