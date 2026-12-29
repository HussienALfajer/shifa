// What a plan holds that is not offered yet, as its row keeps it (`dental_plan.draft`; B-02-02): no
// price, name or tooth, so what is read from it is priced from today's list each time. Read through
// its schema: a row that does not fit it is an error, never a plan with something left out.
import {
  BillingCurrency,
  DiscountKind,
  DiscountReasonCode,
  PlanDraftPhase,
} from '@shifa/contracts';
import { z } from 'zod';

const discount = { kind: DiscountKind, value: z.string() };
const DraftItem = z.strictObject({
  id: z.uuid(),
  serviceId: z.uuid(),
  recordIds: z.array(z.uuid()),
  count: z.int().min(1),
  phase: z.int().min(0),
  /** An amount is of the currency it was given in: when the price moves to another it falls away. */
  discount: z.strictObject({ ...discount, currency: BillingCurrency }).nullable(),
  choice: z.strictObject({ groupId: z.uuid(), recommended: z.boolean() }).nullable(),
  /** The patient refused it, and is asked again. */
  again: z.boolean(),
});
export type DraftItem = z.infer<typeof DraftItem>;

/**
 * A discount above the clinic's limit, as A-06 keeps one: it stands while neither the share nor the
 * money taken off in any currency is more than it was given for. Whoever saves or offers.
 */
const Approval = z.strictObject({
  reason: DiscountReasonCode,
  by: z.uuid(),
  pct: z.string(),
  /** `groupId`: of choices priced in several currencies, one of which is taken. */
  off: z.array(
    z.strictObject({
      currency: BillingCurrency,
      groupId: z.uuid().nullable(),
      minor: z.string(),
    }),
  ),
});
export type Approval = z.infer<typeof Approval>;

const Draft = z.strictObject({
  phases: z.array(PlanDraftPhase).min(1),
  /** Of an offered plan: only what the patient has not settled. */
  items: z.array(DraftItem),
  totalDiscounts: z.array(z.strictObject({ ...discount, currency: BillingCurrency })),
  approval: Approval.nullable(),
});
export type Draft = z.infer<typeof Draft>;

export const draftOf = (stored: unknown): Draft | null =>
  stored === null ? null : Draft.parse(stored);
