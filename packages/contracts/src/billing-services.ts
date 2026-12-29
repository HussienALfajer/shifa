// The clinic's price list (spec A-06 criteria 10, 51, 33; slice A-06-04a; screen contract rows
// «الأسعار والخدمات», «أضف خدمة» and the appointment-type link): services with a price in one
// currency, a price per branch in the same currency, the appointment types that start with each
// and every price change. Prices are minor units as integer strings, as all money on the wire.
// * `POST /billing/services/search` (`billing.setup.manage`; a support session reads): the list,
//   the text in the body (never in a URL).
// * `GET /billing/services?branchId=` (`billing.charge` in the branch): the active services with
//   the branch's price applied, for «أضف خدمة».
// * `GET /billing/services/:id`: one service with its price history.
// * `POST /billing/services`, `PUT /billing/services/:id` (`billing.setup.manage`): a service is
//   deactivated, never deleted (gap 48). Prices, services and types are edited online only.
// The frequent services (improvement 6) and the use counts read invoices: A-06-04b (OD-194).
import { z } from 'zod';
import { BillingCurrency, Money } from './billing.ts';
import { defineContract } from './define.ts';
import { ServiceDental, ServiceDentalInput } from './dental-service-shapes.ts';
import { ErrorEnvelope } from './errors.ts';

export const SERVICE_RULES = {
  nameMax: 60,
  codeMax: 20,
  searchMax: 60,
  pageMax: 100,
  pageDefault: 50,
  branchPricesMax: 50,
  typesMax: 100,
} as const;

/** A price in minor units, zero or more (a free service is allowed): `"150000"` is 1,500.00. */
export const PriceMinor = z
  .string()
  .regex(/^(0|[1-9]\d{0,14})$/)
  .meta({ id: 'PriceMinor' });

/** A branch's own price, always in the service's currency (gap 49). */
export const ServiceBranchPrice = z
  .object({ branchId: z.uuid(), price: Money })
  .meta({ id: 'ServiceBranchPrice' });
export type ServiceBranchPrice = z.infer<typeof ServiceBranchPrice>;

/** One service (contract, `Service`). */
export const Service = z
  .object({
    id: z.uuid(),
    /** As the clinic typed it. */
    name: z.string(),
    code: z.string().nullable(),
    currency: BillingCurrency,
    /** Null: a dental treatment picked and not priced yet (B-02-02); no list that charges has it. */
    price: Money.nullable(),
    branchPrices: z.array(ServiceBranchPrice),
    /** What it treats on the teeth (B-02-02); null: no dental treatment. */
    dental: ServiceDental.nullable(),
    /** The appointment types that start with this service (SCH-05; one service per type). */
    appointmentTypeIds: z.array(z.uuid()),
    active: z.boolean(),
    /** Invoice lines that name it (A-06-04b counts them; 0 until then, OD-194). */
    usedCount: z.int().min(0),
    updatedAt: z.iso.datetime(),
    /** Who saved last, as the clinic typed the name; null when no longer a member. */
    updatedByName: z.string().nullable(),
    version: z.int().min(0),
  })
  .meta({ id: 'Service' });
export type Service = z.infer<typeof Service>;

/** What a price-history row records (improvement 20). */
export const ServiceChangeKind = z
  .enum(['created', 'price', 'branch_price', 'currency', 'deactivated', 'reactivated'])
  .meta({ id: 'ServiceChangeKind' });
export type ServiceChangeKind = z.infer<typeof ServiceChangeKind>;

/**
 * One change: `created` (to the first price), `price` (from, to), `branch_price` (the branch, from
 * and to; null where it had none or has none now), `currency` (the price before and after),
 * `deactivated` and `reactivated` (no amounts).
 */
export const ServiceChange = z
  .object({
    at: z.iso.datetime(),
    byName: z.string().nullable(),
    kind: ServiceChangeKind,
    branchId: z.uuid().nullable(),
    from: Money.nullable(),
    to: Money.nullable(),
  })
  .meta({ id: 'ServiceChange' });
export type ServiceChange = z.infer<typeof ServiceChange>;

export const ServiceDetail = Service.extend({
  /** Newest first. */
  history: z.array(ServiceChange),
  /** Today's drafts with this service, which keep their price until a line is edited (gap 47; counted from A-06-04b, OD-194). */
  draftsAffected: z.int().min(0),
}).meta({ id: 'ServiceDetail' });
export type ServiceDetail = z.infer<typeof ServiceDetail>;

/** A type linked here that was linked to another service (gap 52) → a note on the form. */
export const ServiceTypeMoved = z
  .object({ typeId: z.uuid(), fromServiceId: z.uuid() })
  .meta({ id: 'ServiceTypeMoved' });

export const ServiceSaved = Service.extend({ moved: z.array(ServiceTypeMoved) }).meta({
  id: 'ServiceSaved',
});
export type ServiceSaved = z.infer<typeof ServiceSaved>;

/** The list filter: active ones, inactive ones, or both (active first). */
export const ServiceActiveFilter = z.enum(['all', 'true', 'false']).meta({
  id: 'ServiceActiveFilter',
});

export const ServiceSearchRequest = z
  .strictObject({
    /** Part of the name (folded as names are) or the start of the code; absent lists all. */
    text: z.string().trim().max(SERVICE_RULES.searchMax).optional(),
    active: ServiceActiveFilter.optional(),
    /** True: dental treatments only (B-02-02). */
    dental: z.boolean().optional(),
    cursor: z
      .string()
      .regex(/^\d{1,9}$/)
      .optional(),
    limit: z.int().min(1).max(SERVICE_RULES.pageMax).optional(),
  })
  .meta({ id: 'ServiceSearchRequest' });
export type ServiceSearchRequest = z.infer<typeof ServiceSearchRequest>;

export const ServicePage = z
  .object({
    /** By name (Arabic order), active ones first. */
    items: z.array(Service),
    total: z.int().min(0),
    nextCursor: z.string().nullable(),
  })
  .meta({ id: 'ServicePage' });
export type ServicePage = z.infer<typeof ServicePage>;

/** Where a line's price comes from: the branch's own, or the clinic's (gap 9). */
export const ServicePriceSource = z.enum(['branch', 'clinic']).meta({ id: 'ServicePriceSource' });

/** A service as one branch charges it («أضف خدمة»). */
export const BranchService = z
  .object({
    id: z.uuid(),
    name: z.string(),
    code: z.string().nullable(),
    currency: BillingCurrency,
    /** The branch's price where it has one, else the clinic's. */
    price: Money,
    priceSource: ServicePriceSource,
    appointmentTypeIds: z.array(z.uuid()),
  })
  .meta({ id: 'BranchService' });
export type BranchService = z.infer<typeof BranchService>;

export const BranchServiceList = z
  .object({ items: z.array(BranchService) })
  .meta({ id: 'BranchServiceList' });
export type BranchServiceList = z.infer<typeof BranchServiceList>;

export const BranchServicesQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'BranchServicesQuery' });

export const ServiceIdParams = z.object({ id: z.uuid() }).meta({ id: 'ServiceIdParams' });

const name = z.string().trim().min(1).max(SERVICE_RULES.nameMax);
const code = z.string().trim().min(1).max(SERVICE_RULES.codeMax);
const branchPrices = z.array(ServiceBranchPrice).max(SERVICE_RULES.branchPricesMax);
const typeIds = z.array(z.uuid()).max(SERVICE_RULES.typesMax);

export const CreateServiceRequest = z
  .strictObject({
    name,
    code: code.optional(),
    currency: BillingCurrency,
    price: PriceMinor,
    branchPrices: branchPrices.optional(),
    appointmentTypeIds: typeIds.optional(),
    active: z.boolean().optional(),
  })
  .meta({ id: 'CreateServiceRequest' });
export type CreateServiceRequest = z.infer<typeof CreateServiceRequest>;

/**
 * Only the fields given change. `branchPrices` and `appointmentTypeIds` replace the lists. A
 * currency change needs a new `price` (400 `price_required`) and clears the branch prices unless
 * new ones in that currency come with it (gap 50). `code: null` removes the code.
 */
export const UpdateServiceRequest = z
  .strictObject({
    expectVersion: z.int().min(0),
    name: name.optional(),
    code: code.nullable().optional(),
    currency: BillingCurrency.optional(),
    price: PriceMinor.optional(),
    branchPrices: branchPrices.optional(),
    appointmentTypeIds: typeIds.optional(),
    active: z.boolean().optional(),
    /** Its dental details, whole (B-02-02; 403 `feature_unavailable` without `pack.dental`). */
    dental: ServiceDentalInput.optional(),
  })
  .meta({ id: 'UpdateServiceRequest' });
export type UpdateServiceRequest = z.infer<typeof UpdateServiceRequest>;

export const billingServicesSearch = defineContract({
  operationId: 'billingServicesSearch',
  method: 'POST',
  path: '/billing/services/search',
  summary: 'The clinic’s price list, searched by name or code (the text in the body)',
  request: { body: ServiceSearchRequest },
  responses: { 200: ServicePage },
});

export const billingBranchServices = defineContract({
  operationId: 'billingBranchServices',
  method: 'GET',
  path: '/billing/services',
  summary: 'The active services with the branch’s prices applied',
  // 403 `branch_not_held`; 404 (a branch the clinic does not have).
  request: { query: BranchServicesQuery },
  responses: { 200: BranchServiceList, 404: ErrorEnvelope },
});

export const billingService = defineContract({
  operationId: 'billingService',
  method: 'GET',
  path: '/billing/services/:id',
  summary: 'One service with its price history',
  request: { params: ServiceIdParams },
  responses: { 200: ServiceDetail, 404: ErrorEnvelope },
});

export const billingServiceCreate = defineContract({
  operationId: 'billingServiceCreate',
  method: 'POST',
  path: '/billing/services',
  summary: 'Add a service to the price list',
  // 400 `validation_failed` (`branch_price_currency`, `branch`, `appointment_type`); 409
  // `name_taken` and `code_taken` (with `serviceId`, `serviceCode`).
  request: { body: CreateServiceRequest },
  responses: { 201: ServiceSaved, 409: ErrorEnvelope },
});

export const billingServiceUpdate = defineContract({
  operationId: 'billingServiceUpdate',
  method: 'PUT',
  path: '/billing/services/:id',
  summary: 'Change a service: name, code, price, branch prices, types, or deactivate it',
  // 400 `validation_failed` (`price_required`, `branch_price_currency`, `branch`,
  // `appointment_type`); 404; 409 `stale`, `name_taken`, `code_taken`.
  request: { params: ServiceIdParams, body: UpdateServiceRequest },
  responses: { 200: ServiceSaved, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
