// The money shapes on the wire (spec A-06; screen contract, "Money on the wire"), apart from the
// billing routes so the error envelope can carry an invoice without an import cycle: an amount is
// `{ currency, minor }` with minor units as an integer string, never a JSON number.
import { z } from 'zod';

/** Release 1's currencies (BIL-02): SYP is the new pound, «ليرة سورية جديدة». */
export const BillingCurrency = z.enum(['SYP', 'TRY', 'USD']).meta({ id: 'BillingCurrency' });
export type BillingCurrency = z.infer<typeof BillingCurrency>;

/** Minor units as an integer string (`"222625"` is 2,226.25). */
export const MinorUnits = z
  .string()
  .regex(/^-?(0|[1-9]\d{0,17})$/)
  .meta({ id: 'MinorUnits' });

export const Money = z
  .object({ currency: BillingCurrency, minor: MinorUnits })
  .meta({ id: 'Money' });
export type Money = z.infer<typeof Money>;

/** Installments past their day, and since which day the oldest is (B-02-07). */
export const OverdueAmount = z
  .object({ amount: Money, since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
  .meta({ id: 'OverdueAmount' });
export type OverdueAmount = z.infer<typeof OverdueAmount>;
