// A-12-02 (spec A-12 criterion 56): the calls about unpaid installments.
// * installment_call (tenant, append-only): each call with its result; a promise carries its date
//   and nothing else does. The last call shows on the installment's line of the report.
// `command_id` makes a repeated request answer the first one's row. No name, phone or note here.
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { installment } from './billing-plans.ts';
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';

export const INSTALLMENT_CALL_RESULTS = ['promised', 'no_answer', 'wrong_number'] as const;
export type InstallmentCallResultName = (typeof INSTALLMENT_CALL_RESULTS)[number];

const RESULTS = sql.raw(INSTALLMENT_CALL_RESULTS.map((r) => `'${r}'`).join(', '));

export const installmentCall = pgTable(
  'installment_call',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    installmentId: uuid('installment_id').notNull(),
    result: text('result').$type<InstallmentCallResultName>().notNull(),
    promisedOn: date('promised_on', { mode: 'string' }),
    commandId: uuid('command_id').notNull(),
    /** The user who called (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'installment_call_pkey', columns: [t.tenantId, t.id] }),
    unique('installment_call_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    index('installment_call_tenant_id_installment_id_created_at_idx').on(
      t.tenantId,
      t.installmentId,
      t.createdAt,
    ),
    foreignKey({
      name: 'installment_call_installment_fk',
      columns: [t.tenantId, t.installmentId],
      foreignColumns: [installment.tenantId, installment.id],
    }),
    check(
      'installment_call_result_check',
      sql`${t.result} in (${RESULTS}) and (${t.result} = 'promised') = (${t.promisedOn} is not null)`,
    ),
  ],
);
