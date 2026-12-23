// A-07 criterion 41 (gap 11; slice A-07-06) at the database: «عباراتي» are the person's own in every
// clinic. Whatever clinic a query runs in, it reaches only rows of app.user_id: another person of
// the same clinic reads, changes, deletes and writes none, a query without a person reaches none,
// and the other application roles hold no privilege.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { doctorHiddenPhrase, doctorPhrase, user } from '../src/schema/index.ts';
import {
  createTestTenants,
  fixtureId,
  superuserDb,
  syntheticPhones,
  testAuthDb,
  testDb,
  withoutTenant,
  workerDatabaseName,
} from '../test-harness/index.ts';

const A = fixtureId('phrases tenant A');
const B = fixtureId('phrases tenant B');
const ME = fixtureId('phrases doctor');
const OTHER = fixtureId('phrases other doctor');
const PHRASE = fixtureId('phrases phrase');
const PHONES = syntheticPhones(2026_12_23, 2);
const HIDDEN = 'plan:follow-advice';
const at = new Date('2026-12-23T08:00:00Z');

const code = (err: unknown) =>
  (err as { code?: string; cause?: { code?: string } }).code ??
  (err as { cause?: { code?: string } }).cause?.code;
async function refused(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
  } catch (err) {
    return code(err);
  }
  return undefined;
}

const as = (tenantId: string, userId: string) => ({ tenantId, userId });
const phrase = (userId: string, id = PHRASE) => ({
  userId,
  id,
  linkId: 'plan',
  text: 'راحة وسوائل كافية',
  position: 0,
});

beforeEach(async () => {
  await createTestTenants(A, B);
  await superuserDb(workerDatabaseName())
    .insert(user)
    .values(
      [ME, OTHER].map((id, i) => ({
        id,
        name: `Doctor ${String(i)}`,
        phoneNumber: PHONES[i] ?? '',
        email: `${id}@phone.invalid`,
      })),
    );
  await testDb().withTenant(as(A, ME), async (tx) => {
    await tx.insert(doctorPhrase).values(phrase(ME));
    await tx.insert(doctorHiddenPhrase).values({ userId: ME, phraseId: HIDDEN, hiddenAt: at });
  });
});

const rowsAs = (tenantId: string, userId: string) =>
  testDb().withTenant(as(tenantId, userId), async (tx) => ({
    phrases: await tx.select().from(doctorPhrase),
    hidden: await tx.select().from(doctorHiddenPhrase),
  }));

describe('a doctor’s phrases', () => {
  it('are theirs in every clinic', async () => {
    for (const tenantId of [A, B]) {
      const { phrases, hidden } = await rowsAs(tenantId, ME);
      expect(phrases.map((p) => p.id)).toEqual([PHRASE]);
      expect(hidden.map((h) => h.phraseId)).toEqual([HIDDEN]);
    }
  });

  it('are reached by no other person and by no query without one', async () => {
    expect(await rowsAs(A, OTHER)).toEqual({ phrases: [], hidden: [] });
    const changed = await testDb().withTenant(as(A, OTHER), async (tx) => [
      await tx.update(doctorPhrase).set({ text: 'تغيير' }).returning(),
      await tx.delete(doctorPhrase).returning(),
      await tx.delete(doctorHiddenPhrase).returning(),
    ]);
    expect(changed).toEqual([[], [], []]);
    expect(await withoutTenant(testDb(), (tx) => tx.select().from(doctorPhrase))).toEqual([]);
    expect((await rowsAs(A, ME)).phrases[0]?.text).toBe('راحة وسوائل كافية');
  });

  it('are written for no one else', async () => {
    const other = as(A, OTHER);
    for (const write of [
      () =>
        testDb().withTenant(other, (tx) =>
          tx.insert(doctorPhrase).values(phrase(ME, fixtureId('phrases planted'))),
        ),
      () =>
        testDb().withTenant(other, (tx) =>
          tx.insert(doctorHiddenPhrase).values({ userId: ME, phraseId: 'plan:x', hiddenAt: at }),
        ),
      () => testDb().withTenant(as(A, ME), (tx) => tx.update(doctorPhrase).set({ userId: OTHER })),
    ]) {
      expect(await refused(write)).toBe('42501');
    }
  });

  it('are out of the sign-in role’s reach', async () => {
    for (const table of ['doctor_phrase', 'doctor_hidden_phrase']) {
      expect(
        await refused(() =>
          testAuthDb().withAuth((tx) => tx.execute(sql`select 1 from ${sql.identifier(table)}`)),
        ),
      ).toBe('42501');
    }
  });
});
