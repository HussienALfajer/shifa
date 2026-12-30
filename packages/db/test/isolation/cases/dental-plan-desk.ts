// Isolation cases of the B-02-04 tables: an answer that came from the patient's app (followed up
// once, never deleted) and what an appointment was booked for (append-only). The same ids in both
// clinics: unique within a clinic only. Every value is invented.
import { and, eq, inArray, isNull } from 'drizzle-orm';
import {
  appointment,
  dentalAnswer,
  dentalAppAnswer,
  dentalItemBooking,
  dentalPlanItem,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { ISOLATION_APPOINTMENT } from './appointments.ts';
import { answerRow, PLAN, prepareTerms, TREATMENT, treatmentRow } from './dental-plans.ts';

const ACTOR = fixtureId('isolation desk actor');
export const APP_ANSWER = fixtureId('isolation answer of the app');
export const BOOKING = fixtureId('isolation treatment booking');
const AT = new Date('2026-12-30T08:00:00Z');

/** An answer nobody signed: the account and its session say who. */
export const answerOfApp = (tenantId: string) => ({
  ...answerRow(tenantId),
  ...{ id: APP_ANSWER, answersVersion: 2, how: 'app' as const, signatureFileId: null },
});
export const appAnswerRow = (tenantId: string) => ({
  tenantId,
  answerId: APP_ANSWER,
  planId: PLAN,
  accountId: fixtureId('isolation app account'),
  personId: fixtureId('isolation app person'),
  sessionId: fixtureId('isolation app session'),
  commandId: fixtureId('isolation app command'),
  body: 'a'.repeat(64),
  lock: 'proven' as const,
});
export const bookingRow = (tenantId: string) => ({
  tenantId,
  id: BOOKING,
  planId: PLAN,
  itemId: TREATMENT,
  appointmentId: ISOLATION_APPOINTMENT,
  bookedBy: ACTOR,
  bookedAt: AT,
});

export async function prepareAppAnswer(ctx: PrepareContext): Promise<void> {
  await prepareTerms(ctx);
  for (const tenantId of ctx.tenants)
    await ctx.inTenant(tenantId, (tx) => tx.insert(dentalAnswer).values(answerOfApp(tenantId)));
}
/** An accepted treatment and an appointment of the same patient. */
export async function prepareBooking(ctx: PrepareContext): Promise<void> {
  await prepareTerms(ctx);
  for (const tenantId of ctx.tenants)
    await ctx.inTenant(tenantId, async (tx) => {
      await tx.insert(dentalPlanItem).values({ ...treatmentRow(tenantId), answer: 'yes' as const });
    });
}

export const dentalAppAnswerCase = defineIsolationCase({
  table: 'dental_app_answer',
  prepare: prepareAppAnswer,
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalAppAnswer).values(appAnswerRow(tenantId));
  },
  paths: {
    'the answers nobody followed up': (tx) =>
      tx.select().from(dentalAppAnswer).where(isNull(dentalAppAnswer.handledAt)),
    'an account’s command, sent again': (tx) =>
      tx
        .select()
        .from(dentalAppAnswer)
        .where(
          and(
            eq(dentalAppAnswer.accountId, fixtureId('isolation app account')),
            eq(dentalAppAnswer.commandId, fixtureId('isolation app command')),
          ),
        ),
  },
});

export const dentalItemBookingCase = defineIsolationCase({
  table: 'dental_item_booking',
  prepare: prepareBooking,
  seed: async (tx, tenantId) => {
    await tx.insert(dentalItemBooking).values(bookingRow(tenantId));
  },
  paths: {
    'what some plans are booked for, with the appointment': (tx) =>
      tx
        .select({ tenantId: dentalItemBooking.tenantId, at: appointment.startsAt })
        .from(dentalItemBooking)
        .innerJoin(
          appointment,
          and(
            eq(appointment.tenantId, dentalItemBooking.tenantId),
            eq(appointment.id, dentalItemBooking.appointmentId),
          ),
        )
        .where(inArray(dentalItemBooking.planId, [PLAN])),
  },
});
