// Dental plans at reception (spec B-02a criteria 20, 22, 25; slice B-02-04): the plans that were
// offered, and «ردود جديدة من التطبيق», what patients answered from their phones until a member
// followed it up. No chart, record, diagnosis, note, reason nor draft is in these answers.
// * Names and phones are null in a support session.
import { z } from 'zod';
import { ClinicalChartParams } from './clinical-history.ts';
import { ToothNumber } from './clinical-teeth-shapes.ts';
import { defineContract } from './define.ts';
import { PlanItemBooking } from './dental-plan-copy.ts';
import { DeskPlan, PlanGuardian } from './dental-plan-shapes.ts';
import { AnswerHandled } from './error-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { Sex } from './patient-card.ts';

const Stamp = z.iso.datetime();

export const DeskPlans = z
  .object({
    /** Offered or later; those not over first, then the newest. */
    plans: z.array(DeskPlan),
  })
  .meta({ id: 'DeskPlans' });
export type DeskPlans = z.infer<typeof DeskPlans>;

export const AppAnswerPatient = z
  .object({
    id: z.uuid(),
    name: z.string().nullable(),
    fileNumber: z.int().min(1),
    sex: Sex,
  })
  .meta({ id: 'AppAnswerPatient' });
export const AppAnswerItem = z
  .object({ id: z.uuid(), name: z.string(), teeth: z.array(ToothNumber) })
  .meta({ id: 'AppAnswerItem' });
/** What one patient said of one plan since a member last followed it up, the last word on each. */
export const AppAnswerRow = z
  .object({
    /** Of the latest answer: following it up closes this one and those before it. */
    id: z.uuid(),
    patient: AppAnswerPatient,
    /** Whom to call. */
    phone: z.string().nullable(),
    planId: z.uuid(),
    branchId: z.uuid(),
    at: Stamp,
    /** Who answered for a child. */
    guardian: PlanGuardian.nullable(),
    yes: z.array(AppAnswerItem),
    no: z.array(AppAnswerItem),
    open: z.array(AppAnswerItem),
    /** How many treatments the plan has, those taken off aside, several choices as one. */
    asked: z.int().min(0),
    /** «قبل الخطة كلها»: nothing of the plan waits or was refused. */
    whole: z.boolean(),
    /** An accepted treatment was taken back whose appointment stands: nothing cancelled it. */
    takesBack: PlanItemBooking.nullable(),
  })
  .meta({ id: 'AppAnswerRow' });
export type AppAnswerRow = z.infer<typeof AppAnswerRow>;
export const AppAnswers = z
  .object({
    /** Those with `takesBack` first, the nearest appointment first; then the oldest answer first. */
    rows: z.array(AppAnswerRow),
    /** All that wait; more than `rows` when there are more than the list shows. */
    count: z.int().min(0),
  })
  .meta({ id: 'AppAnswers' });
export type AppAnswers = z.infer<typeof AppAnswers>;
export const APP_ANSWERS_MAX = 200;

export const AppAnswersQuery = z
  .object({
    /** Absent: every branch the member works in. */
    branchId: z.uuid().optional(),
  })
  .meta({ id: 'AppAnswersQuery' });
export type AppAnswersQuery = z.infer<typeof AppAnswersQuery>;
export const AppAnswerParams = z.object({ id: z.uuid() }).meta({ id: 'AppAnswerParams' });
export const HandleAppAnswer = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'HandleAppAnswer' });
export type HandleAppAnswer = z.infer<typeof HandleAppAnswer>;

export const billingPatientPlans = defineContract({
  operationId: 'billingPatientPlans',
  method: 'GET',
  path: '/billing/patients/:id/plans',
  summary: 'The patient’s offered plans as reception sees them (one audit row)',
  request: { params: ClinicalChartParams },
  responses: { 200: DeskPlans, 404: ErrorEnvelope },
});

export const billingPlanAnswers = defineContract({
  operationId: 'billingPlanAnswers',
  method: 'GET',
  path: '/billing/plan-answers',
  summary: 'What patients answered from the app and nobody followed up yet',
  background: true,
  // 403 `branch_not_held` for a branch the member does not work in.
  request: { query: AppAnswersQuery },
  responses: { 200: AppAnswers },
});

export const billingPlanAnswerHandled = defineContract({
  operationId: 'billingPlanAnswerHandled',
  method: 'POST',
  path: '/billing/plan-answers/:id/handled',
  summary: '«تمت متابعته»: this answer and those before it leave the list',
  // 409 `already_handled` with who and when, `command_id_taken`.
  request: { params: AppAnswerParams, body: HandleAppAnswer },
  responses: { 200: AnswerHandled, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
