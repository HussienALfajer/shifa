// B-02-02 (spec B-02a criteria 8, 11, 22): what the database keeps about a dental plan, whoever
// writes, the owner of the tables included.
// * what was offered and what was said of it is never changed nor removed;
// * while a treatment is accepted its terms stay, and only terms offered for it in its plan fit it;
// * what was taken off stays off, a stopped plan stays as it is;
// * a plan moves to another chart after its papers did, remembering its own;
// * an offer's paper is neither cancelled nor shown in the patient's app;
// * a service without a price is a dental treatment, and a ready treatment is picked once.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clinicalDocument,
  dentalAnswer,
  dentalAnswerItem,
  dentalOffer,
  dentalOfferItem,
  dentalPlan,
  dentalPlanItem,
  patient,
  patientRelease,
  service,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import {
  answerItemRow,
  answerRow,
  OFFER,
  OFFER_PAPER,
  PLAN,
  prepareTerms,
  TERMS,
  TREATMENT,
  termsRow,
  treatmentRow,
} from './isolation/cases/dental-plans.ts';
import { chartId, secondChart } from './isolation/cases/patients.ts';
import { releaseRow } from './isolation/cases/releases.ts';
import { SERVICE, serviceRow } from './isolation/cases/service.ts';

const TENANT = fixtureId('plan guard tenant');
const OTHER = fixtureId('plan guard other tenant');
const ACTOR = fixtureId('plan guard actor');
const AT = new Date('2026-12-29T09:00:00Z');
const [OWN, SECOND] = [chartId(0), chartId(1)];
const [DENIED, CHECK] = ['42501', '23514'];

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
const treatment = (set: Partial<typeof dentalPlanItem.$inferInsert>) =>
  refusal((tx) => tx.update(dentalPlanItem).set(set).where(eq(dentalPlanItem.id, TREATMENT)));
const plan = (set: Partial<typeof dentalPlan.$inferInsert>) =>
  refusal((tx) => tx.update(dentalPlan).set(set).where(eq(dentalPlan.id, PLAN)));
const OFF = { cancelledAt: AT, cancelledBy: ACTOR, cancelReason: 'سبب تجريبي' };
const STOP = { stoppedAt: AT, stoppedBy: ACTOR, stopReason: 'سبب تجريبي' };

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareTerms({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic(async (tx) => {
    await tx.insert(dentalPlanItem).values(treatmentRow(TENANT));
    await tx.insert(patient).values(secondChart(TENANT));
  });
});

describe('what was offered and answered', () => {
  it('is never changed nor removed, by the application or the owner', async () => {
    await inClinic(async (tx) => {
      await tx.insert(dentalAnswer).values(answerRow(TENANT));
      await tx.insert(dentalAnswerItem).values(answerItemRow(TENANT));
    });
    expect(await refusal((tx) => tx.update(dentalOffer).set({ validUntil: '2030-01-01' }))).toBe(
      DENIED,
    );
    expect(await refusal((tx) => tx.delete(dentalOfferItem))).toBe(DENIED);
    for (const table of [
      'dental_offer',
      'dental_offer_item',
      'dental_answer',
      'dental_answer_item',
    ]) {
      const name = sql.identifier(table);
      expect(await asOwner(sql`update ${name} set tenant_id = tenant_id`), table).toBe(DENIED);
      expect(await asOwner(sql`delete from ${name}`), table).toBe(DENIED);
    }
    for (const table of ['dental_plan_item', 'dental_plan'])
      expect(await asOwner(sql`delete from ${sql.identifier(table)}`), table).toBe(DENIED);
  });

  it('adds up, to the last unit', async () => {
    const more = { ...termsRow(TENANT), id: fixtureId('terms two'), itemId: fixtureId('item two') };
    const add = (row: object) =>
      refusal((tx) => tx.insert(dentalOfferItem).values({ ...more, ...row }));
    expect(await add({ netMinor: 149999n })).toBe(CHECK);
    expect(await add({ discountMinor: 1n, netMinor: 149999n })).toBe(CHECK);
    expect(await add({ partMinor: 150001n, netMinor: -1n })).toBe(CHECK);
    expect(await add({ partMinor: 1n, netMinor: 149999n })).toBeUndefined();
  });

  it('is signed with a signature, and names a guardian whole', async () => {
    const say = (row: object) =>
      refusal((tx) => tx.insert(dentalAnswer).values({ ...answerRow(TENANT), ...row }));
    expect(await say({ signatureFileId: null })).toBe(CHECK);
    expect(await say({ how: 'spoken' })).toBe(CHECK);
    expect(await say({ guardianRelation: null })).toBe(CHECK);
    expect(await say({ how: 'spoken', signatureFileId: null })).toBeUndefined();
  });
});

describe('a treatment of a plan', () => {
  const SECOND_TERMS = fixtureId('second terms');
  /** A second version that asks about the same treatment again. */
  const offerAgain = () =>
    inClinic(async (tx) => {
      const paper = fixtureId('second paper');
      const offerId = fixtureId('second offer');
      const [first] = await tx
        .select()
        .from(clinicalDocument)
        .where(eq(clinicalDocument.id, OFFER_PAPER));
      const [offer] = await tx.select().from(dentalOffer).where(eq(dentalOffer.id, OFFER));
      if (!first || !offer) throw new Error('no offer');
      await tx.insert(clinicalDocument).values({ ...first, id: paper, sequence: 2 });
      await tx.insert(dentalOffer).values({ ...offer, id: offerId, version: 2, documentId: paper });
      await tx.insert(dentalOfferItem).values({
        ...termsRow(TENANT),
        id: SECOND_TERMS,
        offerId,
        unitPriceMinor: 200000n,
        netMinor: 200000n,
      });
    });

  it('keeps its terms while it is accepted', async () => {
    await offerAgain();
    expect(await treatment({ answer: 'yes' })).toBeUndefined();
    expect(await treatment({ offerItemId: SECOND_TERMS })).toBe(DENIED);
    expect(await treatment({ offerItemId: SECOND_TERMS, answer: 'open' })).toBe(DENIED);
    expect(await asOwner(sql`update dental_plan_item set offer_item_id = ${SECOND_TERMS}`)).toBe(
      DENIED,
    );
    expect(await treatment({ answer: 'open' })).toBeUndefined();
    expect(await treatment({ offerItemId: SECOND_TERMS })).toBeUndefined();
  });

  it('has no terms but its own', async () => {
    const another = {
      ...treatmentRow(TENANT),
      id: fixtureId('another treatment'),
      offerItemId: TERMS,
    };
    expect(await refusal((tx) => tx.insert(dentalPlanItem).values(another))).toBe('23503');
  });

  it('stays off once it was taken off or left out', async () => {
    expect(await treatment({ droppedAt: AT, answer: 'yes' })).toBe(CHECK);
    expect(await treatment({ ...OFF, cancelReason: null })).toBe(CHECK);
    expect(await treatment(OFF)).toBeUndefined();
    expect(await treatment({ cancelledAt: null, cancelledBy: null, cancelReason: null })).toBe(
      DENIED,
    );
    expect(await treatment({ answer: 'yes' })).toBe(DENIED);
  });

  it('is done with a yes or without one, and is not taken off then', async () => {
    expect(await treatment({ doneOn: '2026-12-29' })).toBeUndefined();
    expect(await treatment({ doneOn: '2026-12-29', answer: 'yes' })).toBeUndefined();
    expect(await treatment(OFF)).toBe(CHECK);
  });
});

describe('a plan', () => {
  it('moves its version with every write, and forward alone', async () => {
    expect(await plan({ name: 'اسم آخر' })).toBe(DENIED);
    expect(await plan({ version: 2, offered: 2 })).toBe(DENIED);
    expect(await plan({ version: 2, draft: null })).toBe(CHECK);
    expect(await plan({ version: 2, draft: null, offered: 1, answersVersion: 1 })).toBeUndefined();
    expect(await plan({ version: 3, answersVersion: 0 })).toBe(DENIED);
  });

  it('stays as it is once it is stopped', async () => {
    expect(await plan({ version: 2, offered: 1, ...STOP })).toBe(CHECK);
    expect(await plan({ version: 2, offered: 1, draft: null, ...STOP })).toBeUndefined();
    expect(await plan({ version: 3, name: 'اسم آخر' })).toBe(DENIED);
    expect(await plan({ version: 3, stoppedAt: null, stoppedBy: null, stopReason: null })).toBe(
      DENIED,
    );
  });

  it('moves to another chart after its papers did, and remembers its own', async () => {
    const move = { version: 2, patientId: SECOND };
    expect(await plan({ ...move, fromPatientId: OWN })).toBe(DENIED);
    await inClinic((tx) =>
      tx.update(clinicalDocument).set({ patientId: SECOND, fromPatientId: OWN, version: 2 }),
    );
    expect(await plan(move)).toBe(DENIED);
    expect(await plan({ version: 2, fromPatientId: SECOND })).toBe(DENIED);
    expect(await plan({ ...move, fromPatientId: OWN })).toBeUndefined();
  });

  it('has a paper that is neither cancelled nor shown to the patient', async () => {
    const cancel = { state: 'cancelled', cancelledAt: AT, cancelledBy: ACTOR, version: 2 } as const;
    expect(
      await refusal((tx) =>
        tx.update(clinicalDocument).set({ ...cancel, cancelReason: 'wrong_content' }),
      ),
    ).toBe(CHECK);
    expect(
      await refusal((tx) =>
        tx.insert(patientRelease).values({ ...releaseRow(TENANT), documentId: OFFER_PAPER }),
      ),
    ).toBe(CHECK);
  });
});

describe('a service', () => {
  const add = (n: number, row: object) =>
    refusal((tx) =>
      tx.insert(service).values({
        ...serviceRow(TENANT),
        ...{ id: fixtureId(`service ${String(n)}`), code: null },
        ...{ name: `علاج ${String(n)}`, nameKey: `علاج ${String(n)}`, ...row },
      }),
    );

  it('has a price, unless it is a dental treatment', async () => {
    expect(await add(1, { priceMinor: null })).toBe(CHECK);
    expect(await add(2, { priceMinor: null, dental: { readyKey: null } })).toBeUndefined();
    expect(
      await refusal((tx) =>
        tx.update(service).set({ priceMinor: null }).where(eq(service.id, SERVICE)),
      ),
    ).toBe(CHECK);
  });

  it('is one of Shifa’s ready treatments once, switched off too', async () => {
    const dental = { readyKey: 'composite' };
    expect(await add(1, { dental, active: false })).toBeUndefined();
    expect(await add(2, { dental })).toBe('23505');
    expect(await add(3, { dental: { readyKey: null } })).toBeUndefined();
    expect(await add(4, { dental: { readyKey: null } })).toBeUndefined();
  });
});
