// The clinic's price list (spec A-06 criteria 10, 51; slice A-06-04a). Tenant tables: tenant_id
// leads every key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an
// isolation case each.
// * service: one priced item, in one currency (`price_minor` minor units, bigint). Deactivated,
//   never deleted (gap 48: invoices keep it). `name_key` is the name folded as the API folds it
//   (`placeKey()`), unique among the active services; `code` is optional and unique in the clinic
//   whatever its case or state (gap 51). `version` is the form's `expectVersion`.
// * service_branch_price: a branch's own price, in the service's currency (gap 49): the composite
//   key to `service (tenant_id, id, currency)` refuses any other currency, so the service's
//   currency changes only once its branch prices are gone (gap 50). Replaced and deleted freely.
// * service_price_event: each change of price, branch price, currency or state, with the amounts
//   before and after (improvement 20). Append-only.
// Names and codes are what the owner typed: they never reach audit data, logs or errors.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { BILLING_CURRENCIES, type BillingCurrency } from './billing.ts';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch } from './tenancy.ts';

const CURRENCY_CHECK = sql.raw(BILLING_CURRENCIES.map((c) => `'${c}'`).join(', '));

export const SERVICE_CHANGE_KINDS = [
  'created',
  'price',
  'branch_price',
  'currency',
  'deactivated',
  'reactivated',
] as const;
export type ServiceChangeKind = (typeof SERVICE_CHANGE_KINDS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const minor = (name: string) => bigint(name, { mode: 'bigint' });

export const service = pgTable(
  'service',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    name: text('name').notNull(),
    nameKey: text('name_key').notNull(),
    code: text('code'),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    /** Null: a dental treatment picked and not priced yet (B-02-02); once priced, always priced. */
    priceMinor: minor('price_minor'),
    /** What it treats on the teeth: the contract's `ServiceDental`; null: no dental treatment. */
    dental: jsonb('dental').$type<Record<string, unknown>>(),
    active: boolean('active').notNull().default(true),
    version: integer('version').notNull().default(0),
    /** User ids of who added and who last saved (audit actors; no foreign key). */
    createdBy: uuid('created_by').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'service_pkey', columns: [t.tenantId, t.id] }),
    unique('service_tenant_id_id_currency_key').on(t.tenantId, t.id, t.currency),
    uniqueIndex('service_tenant_id_name_key_active_key')
      .on(t.tenantId, t.nameKey)
      .where(sql`${t.active}`),
    uniqueIndex('service_tenant_id_code_key')
      .on(t.tenantId, sql`lower(${t.code})`)
      .where(sql`${t.code} is not null`),
    // One of Shifa's ready treatments is picked once (B-02-02).
    uniqueIndex('service_tenant_id_ready_key_key')
      .on(t.tenantId, sql`(${t.dental} ->> 'readyKey')`)
      .where(sql`${t.dental} ->> 'readyKey' is not null`),
    check(
      'service_name_check',
      sql`char_length(${t.name}) between 1 and 60 and ${t.name} = btrim(${t.name}) and char_length(${t.nameKey}) between 1 and 60`,
    ),
    check(
      'service_code_check',
      sql`${t.code} is null or (char_length(${t.code}) between 1 and 20 and ${t.code} = btrim(${t.code}))`,
    ),
    check('service_currency_check', sql`${t.currency} in (${CURRENCY_CHECK})`),
    // Fifteen digits at most (the contract's `PriceMinor`): invoices multiply prices (A-06-04b).
    check('service_price_check', sql`${t.priceMinor} between 0 and 999999999999999`),
    check(
      'service_dental_check',
      sql`(${t.priceMinor} is not null or ${t.dental} is not null) and (${t.dental} is null or (jsonb_typeof(${t.dental}) = 'object' and octet_length(${t.dental}::text) <= 8192))`,
    ),
    check('service_version_check', sql`${t.version} >= 0`),
    check('service_updated_at_check', sql`${t.updatedAt} >= ${t.createdAt}`),
  ],
);

export const serviceBranchPrice = pgTable(
  'service_branch_price',
  {
    tenantId: tenantId(),
    serviceId: uuid('service_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    /** Always the service's currency (the key below). */
    currency: text('currency').$type<BillingCurrency>().notNull(),
    priceMinor: minor('price_minor').notNull(),
  },
  (t) => [
    primaryKey({
      name: 'service_branch_price_pkey',
      columns: [t.tenantId, t.serviceId, t.branchId],
    }),
    index('service_branch_price_tenant_id_branch_id_idx').on(t.tenantId, t.branchId),
    foreignKey({
      name: 'service_branch_price_service_fk',
      columns: [t.tenantId, t.serviceId, t.currency],
      foreignColumns: [service.tenantId, service.id, service.currency],
    }),
    foreignKey({
      name: 'service_branch_price_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check('service_branch_price_price_check', sql`${t.priceMinor} between 0 and 999999999999999`),
  ],
);

export const servicePriceEvent = pgTable(
  'service_price_event',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    serviceId: uuid('service_id').notNull(),
    kind: text('kind').$type<ServiceChangeKind>().notNull(),
    /** The branch of a `branch_price` change; null otherwise. */
    branchId: uuid('branch_id'),
    fromCurrency: text('from_currency').$type<BillingCurrency>(),
    fromMinor: minor('from_minor'),
    toCurrency: text('to_currency').$type<BillingCurrency>(),
    toMinor: minor('to_minor'),
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'service_price_event_pkey', columns: [t.tenantId, t.id] }),
    index('service_price_event_tenant_id_service_id_idx').on(t.tenantId, t.serviceId),
    foreignKey({
      name: 'service_price_event_service_fk',
      columns: [t.tenantId, t.serviceId],
      foreignColumns: [service.tenantId, service.id],
    }),
    foreignKey({
      name: 'service_price_event_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check(
      'service_price_event_kind_check',
      sql`${t.kind} in (${sql.raw(SERVICE_CHANGE_KINDS.map((k) => `'${k}'`).join(', '))})`,
    ),
    check(
      'service_price_event_amounts_check',
      sql`(${t.fromCurrency} is null) = (${t.fromMinor} is null) and (${t.toCurrency} is null) = (${t.toMinor} is null) and (${t.fromCurrency} is null or ${t.fromCurrency} in (${CURRENCY_CHECK})) and (${t.toCurrency} is null or ${t.toCurrency} in (${CURRENCY_CHECK}))`,
    ),
    check(
      'service_price_event_branch_check',
      sql`(${t.kind} = 'branch_price') = (${t.branchId} is not null)`,
    ),
  ],
);
