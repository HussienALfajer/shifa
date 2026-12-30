// The rows of an installment plan as they are written (spec A-06 criterion 19; B-02b criterion 12).
import { installment, installmentPlan, type Tx } from '@shifa/db';

export interface ScheduleRowInput {
  readonly dueDate: string;
  readonly amount: bigint;
}
export interface Schedule {
  readonly downPayment: bigint;
  /** What the invoice was paid before the plan was made. */
  readonly paidBefore: bigint;
  readonly rows: readonly ScheduleRowInput[];
}
interface Writer {
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
}

/** The rows from the place `from` on; those before it stay as they are. */
export async function insertRows(
  tx: Tx,
  { tenantId, at: createdAt }: Pick<Writer, 'tenantId' | 'at'>,
  planId: string,
  rows: readonly ScheduleRowInput[],
  from = 0,
): Promise<void> {
  const values = rows.flatMap(({ dueDate, amount: amountMinor }, position) =>
    position < from ? [] : [{ tenantId, planId, position, dueDate, amountMinor, createdAt }],
  );
  if (values.length > 0) await tx.insert(installment).values(values);
}

/** The first plan of an invoice; its id. */
export async function insertSchedule(
  tx: Tx,
  { tenantId, userId, at }: Writer,
  invoiceId: string,
  { downPayment, paidBefore, rows }: Schedule,
): Promise<string> {
  const [made] = await tx
    .insert(installmentPlan)
    .values({
      ...{ tenantId, invoiceId, downPaymentMinor: downPayment, paidBeforeMinor: paidBefore },
      ...{ createdBy: userId, updatedBy: userId, createdAt: at, updatedAt: at },
    })
    .returning({ id: installmentPlan.id });
  if (!made) throw new Error('plan not written');
  await insertRows(tx, { tenantId, at }, made.id, rows);
  return made.id;
}
