// B-02-04 (spec B-02a criteria 16 to 20, 23): what the database keeps about a plan in the patient's
// app and at the desk, whoever writes.
// * a plan is shown only once it was offered, once for each plan, and each showing names one of its
//   own offers;
// * the account reads the id of a plan through its open file alone, and a withdrawn plan's state;
// * an answer from the app is of an `app` answer, is followed up once and never removed;
// * an appointment is booked for an accepted treatment of its own patient, and that is never changed.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  appointment,
  chartLink,
  dentalAnswer,
  dentalAppAnswer,
  dentalItemBooking,
  dentalPlan,
  dentalPlanItem,
  patient,
  patientRelease,
  patientReleaseVersion,
  type Tx,
} from '../src/index.ts';
import {
  createTestTenants,
  fixtureId,
  ownerDb,
  testDb,
  testPatientDb,
} from '../test-harness/index.ts';
import { ISOLATION_APPOINTMENT } from './isolation/cases/appointments.ts';
import {
  APP_ANSWER,
  answerOfApp,
  appAnswerRow,
  bookingRow,
  prepareBooking,
} from './isolation/cases/dental-plan-desk.ts';
import { answerRow, OFFER, PLAN, planRow } from './isolation/cases/dental-plans.ts';
import { chartId, secondChart } from './isolation/cases/patients.ts';

const TENANT = fixtureId('plan release tenant');
const OTHER = fixtureId('plan release other tenant');
const ACTOR = fixtureId('plan release actor');
const [MINE, THEIRS] = [fixtureId('plan account mine'), fixtureId('plan account theirs')];
const RELEASE = fixtureId('plan release');
const AT = new Date('2026-12-30T09:00:00Z');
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

type Release = typeof patientRelease.$inferInsert;
const show = (more: Partial<Release> = {}) =>
  refusal((tx) =>
    tx.insert(patientRelease).values({
      ...{ tenantId: TENANT, id: RELEASE, subject: 'plan', planId: PLAN, state: 'shown' },
      ...{ how: 'by_doctor', at: AT, by: ACTOR, ...more },
    } as Release),
  );
const version = (more: Partial<typeof patientReleaseVersion.$inferInsert> = {}) =>
  refusal((tx) =>
    tx.insert(patientReleaseVersion).values({
      ...{ tenantId: TENANT, releaseId: RELEASE, version: 1, state: 'shown' },
      ...{ how: 'by_doctor', at: AT, by: ACTOR, offerId: OFFER, ...more },
    }),
  );
const offeredOnce = () => inClinic((tx) => tx.update(dentalPlan).set({ offered: 1, version: 2 }));

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareBooking({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic((tx) => tx.insert(patient).values(secondChart(TENANT)));
});

describe('a plan in the patient’s app', () => {
  it('was offered first, is shown once, and names nothing else', async () => {
    expect(await show()).toBe(CHECK);
    await offeredOnce();
    expect(await show({ planId: null })).toBe(CHECK);
    expect(await show({ patientId: chartId(0) })).toBe(CHECK);
    expect(await show({ how: 'by_itself' })).toBe(CHECK);
    expect(await show()).toBeUndefined();
    expect(await show({ id: fixtureId('a second showing') })).toBe('23505');
  });

  it('is shown as one of its own offers', async () => {
    await offeredOnce();
    await show();
    expect(await version({ offerId: null })).toBe(CHECK);
    expect(await version({ found: 'أ', todo: '', followUp: '' })).toBe(CHECK);
    expect(await version()).toBeUndefined();
    expect(await version({ version: 2, state: 'withdrawn' })).toBe(CHECK);
    expect(await version({ version: 2, state: 'withdrawn', offerId: null })).toBeUndefined();
    const another = fixtureId('another plan');
    const elsewhere = fixtureId('the other plan shown');
    await inClinic((tx) =>
      tx.insert(dentalPlan).values({ ...planRow(TENANT), id: another, offered: 1 }),
    );
    expect(await show({ id: elsewhere, planId: another })).toBeUndefined();
    expect(await version({ releaseId: elsewhere })).toBe(CHECK);
  });

  it('is found through the account’s open file of its chart alone', async () => {
    await offeredOnce();
    await show();
    await inClinic((tx) =>
      tx.insert(chartLink).values([
        {
          ...{ tenantId: TENANT, accountId: MINE, personId: fixtureId('p'), access: 'file' },
          ...{ why: 'holder', patientId: chartId(0) },
        },
        {
          ...{ tenantId: TENANT, accountId: THEIRS, personId: fixtureId('q'), access: 'file' },
          ...{ why: 'holder', patientId: chartId(1) },
        },
      ] as (typeof chartLink.$inferInsert)[]),
    );
    const plans = (account: string) =>
      testPatientDb().withAccountIn(account, TENANT, async (tx) => ({
        releases: await tx.select({ planId: patientRelease.planId }).from(patientRelease),
        plans: await tx.select({ id: dentalPlan.id }).from(dentalPlan),
      }));
    expect(await plans(MINE)).toEqual({ releases: [{ planId: PLAN }], plans: [{ id: PLAN }] });
    expect(await plans(THEIRS)).toEqual({ releases: [], plans: [] });
    await inClinic((tx) =>
      tx
        .update(chartLink)
        .set({ access: 'appointments', why: null })
        .where(eq(chartLink.accountId, MINE)),
    );
    expect(await plans(MINE)).toEqual({ releases: [], plans: [] });
  });

  it('is an id there: no name, draft, price or answer', async () => {
    for (const query of [
      sql`select name from dental_plan`,
      sql`select draft from dental_plan`,
      sql`select 1 from dental_offer`,
      sql`select 1 from dental_offer_item`,
      sql`select 1 from dental_plan_item`,
      sql`select 1 from dental_answer`,
      sql`select 1 from dental_app_answer`,
      sql`select 1 from dental_item_booking`,
      sql`select offer_id from patient_release_version`,
      sql`update dental_plan set version = 9`,
    ])
      expect(
        await codeOf(testPatientDb().withAccountIn(MINE, TENANT, (tx) => tx.execute(query))),
      ).toBe(DENIED);
  });
});

describe('an answer from the app', () => {
  const HANDLED = { handledAt: AT, handledBy: ACTOR, handledCommandId: fixtureId('handled') };
  const add = (more: Partial<typeof dentalAppAnswer.$inferInsert> = {}) =>
    refusal((tx) => tx.insert(dentalAppAnswer).values({ ...appAnswerRow(TENANT), ...more }));
  const change = (set: Partial<typeof dentalAppAnswer.$inferInsert>) =>
    refusal((tx) => tx.update(dentalAppAnswer).set(set));

  it('is of an answer that came that way, and waits', async () => {
    await inClinic((tx) =>
      tx.insert(dentalAnswer).values([answerRow(TENANT), answerOfApp(TENANT)]),
    );
    expect(await add({ answerId: answerRow(TENANT).id })).toBe(CHECK);
    expect(await add({ ...HANDLED })).toBe(CHECK);
    expect(await add()).toBeUndefined();
  });

  it('is kept once for each command of an account', async () => {
    const again = { ...answerOfApp(TENANT), id: fixtureId('sent again'), answersVersion: 3 };
    await inClinic((tx) => tx.insert(dentalAnswer).values([answerOfApp(TENANT), again]));
    await add();
    expect(await add({ answerId: again.id })).toBe('23505');
    expect(await add({ answerId: again.id, accountId: THEIRS })).toBeUndefined();
  });

  it('is followed up once, and nothing else of it changes', async () => {
    await inClinic((tx) => tx.insert(dentalAnswer).values(answerOfApp(TENANT)));
    await add();
    expect(await change({ lock: 'off' })).toBe(DENIED);
    expect(await change({ handledAt: AT })).toBe(CHECK);
    expect(await change(HANDLED)).toBeUndefined();
    expect(await change(HANDLED)).toBe(DENIED);
    expect(await asOwner(sql`update dental_app_answer set handled_at = null`)).toBe(DENIED);
    expect(await asOwner(sql`delete from dental_app_answer`)).toBe(DENIED);
    expect(APP_ANSWER).toBe(appAnswerRow(TENANT).answerId);
  });
});

describe('an appointment booked for a treatment', () => {
  const book = (more: Partial<typeof dentalItemBooking.$inferInsert> = {}) =>
    refusal((tx) => tx.insert(dentalItemBooking).values({ ...bookingRow(TENANT), ...more }));

  it('is of the same patient, once, and never changed', async () => {
    expect(await book()).toBeUndefined();
    expect(await book({ id: fixtureId('booked again') })).toBe('23505');
    expect(await asOwner(sql`update dental_item_booking set booked_at = now()`)).toBe(DENIED);
    expect(await asOwner(sql`delete from dental_item_booking`)).toBe(DENIED);
  });

  it('is not for another patient’s treatment', async () => {
    await inClinic((tx) =>
      tx
        .update(appointment)
        .set({ patientId: chartId(1) })
        .where(eq(appointment.id, ISOLATION_APPOINTMENT)),
    );
    expect(await book()).toBe(CHECK);
  });

  it('is for one the patient accepted and nobody took off', async () => {
    const treatment = (set: Partial<typeof dentalPlanItem.$inferInsert>) =>
      inClinic((tx) => tx.update(dentalPlanItem).set(set));
    await treatment({ answer: 'no' });
    expect(await book()).toBe(CHECK);
    await treatment({ answer: 'yes' });
    await treatment({ cancelledAt: AT, cancelledBy: ACTOR, cancelReason: 'سبب تجريبي' });
    expect(await book()).toBe(CHECK);
  });

  it('has a length of its own within a working day', async () => {
    const last = (minutes: number | null) =>
      refusal((tx) => tx.update(appointment).set({ durationMinutes: minutes }));
    for (const wrong of [0, 4, 481]) expect(await last(wrong)).toBe(CHECK);
    for (const right of [5, 105, 480, null]) expect(await last(right)).toBeUndefined();
  });
});
