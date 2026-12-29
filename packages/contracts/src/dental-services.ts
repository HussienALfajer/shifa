// Shifa's ready treatments, picking and pricing them, and the list a dentist plans with (spec B-02a
// criteria 1–3; slice B-02-02; the B-02 screen contract's «الأسعار والخدمات» rows). A treatment is a
// service of the price list (billing-services.ts) with its dental details: there is no second list.
// * One picked without a price waits for it: it is in the list of the owner, and nowhere else.
// * Picks are made all or none, and so are many prices at once: one stale row saves nothing.
import { READY_GROUPS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { PriceMinor, Service, ServicePriceSource } from './billing-services.ts';
import { defineContract } from './define.ts';
import { DENTAL_SERVICE_RULES, ServiceDental } from './dental-service-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency, Money } from './money-shapes.ts';

export * from './dental-service-shapes.ts';

export const ReadyGroup = z.enum(READY_GROUPS).meta({ id: 'ReadyGroup' });
export const ReadyTreatment = z
  .object({
    key: z.string(),
    group: ReadyGroup,
    name: z.string(),
    dental: ServiceDental,
    /** The clinic has it in its list, active or not. */
    taken: z.boolean(),
  })
  .meta({ id: 'ReadyTreatment' });
export const ReadyTreatments = z
  .object({ items: z.array(ReadyTreatment) })
  .meta({ id: 'ReadyTreatments' });
export type ReadyTreatments = z.infer<typeof ReadyTreatments>;

export const TreatmentPick = z
  .strictObject({
    readyKey: z.string().min(1).max(40),
    /** Null: priced later. */
    price: PriceMinor.nullable(),
    currency: BillingCurrency,
  })
  .meta({ id: 'TreatmentPick' });
export const PickTreatmentsRequest = z
  .strictObject({
    commandId: z.uuid(),
    picks: z
      .array(TreatmentPick)
      .min(1)
      .max(DENTAL_SERVICE_RULES.picksMax)
      .refine((all) => new Set(all.map((p) => p.readyKey)).size === all.length),
  })
  .meta({ id: 'PickTreatmentsRequest' });
export type PickTreatmentsRequest = z.infer<typeof PickTreatmentsRequest>;

export const ServicePriceRow = z
  .strictObject({
    id: z.uuid(),
    expectVersion: z.int().min(0),
    price: PriceMinor,
    /** Another one than now clears the branches' prices, as on one service. */
    currency: BillingCurrency,
  })
  .meta({ id: 'ServicePriceRow' });
export const SetPricesRequest = z
  .strictObject({
    commandId: z.uuid(),
    rows: z
      .array(ServicePriceRow)
      .min(1)
      .max(DENTAL_SERVICE_RULES.pricesMax)
      .refine((all) => new Set(all.map((r) => r.id)).size === all.length),
  })
  .meta({ id: 'SetPricesRequest' });
export type SetPricesRequest = z.infer<typeof SetPricesRequest>;
/** The services made or priced, in the order asked. */
export const ServiceRows = z.object({ items: z.array(Service) }).meta({ id: 'ServiceRows' });
export type ServiceRows = z.infer<typeof ServiceRows>;

/** A treatment a plan can hold now: active, priced, in a currency its branch takes. */
export const PlanTreatment = z
  .object({
    serviceId: z.uuid(),
    name: z.string(),
    dental: ServiceDental,
    /** Of the branch, or the clinic's; absent without `billing.view`. */
    price: Money.optional(),
    priceSource: ServicePriceSource.optional(),
  })
  .meta({ id: 'PlanTreatment' });
export type PlanTreatment = z.infer<typeof PlanTreatment>;
export const DentalServicesQuery = z
  .object({
    /** Whose prices; absent: of the branch the member works in now. */
    branchId: z.uuid().optional(),
  })
  .meta({ id: 'DentalServicesQuery' });
export type DentalServicesQuery = z.infer<typeof DentalServicesQuery>;
export const PlanTreatments = z
  .object({ items: z.array(PlanTreatment) })
  .meta({ id: 'PlanTreatments' });
export type PlanTreatments = z.infer<typeof PlanTreatments>;

export const billingDentalReady = defineContract({
  operationId: 'billingDentalReady',
  method: 'GET',
  path: '/billing/services/dental-ready',
  summary: 'Shifa’s ready dental treatments, without prices, and which the clinic has',
  responses: { 200: ReadyTreatments },
});

export const billingDentalPick = defineContract({
  operationId: 'billingDentalPick',
  method: 'POST',
  path: '/billing/services/dental',
  summary: 'Take ready treatments into the price list, with or without a price, all or none',
  // 409 `name_taken` with `readyKey` (its pick) and `serviceId`: the clinic has the treatment, or
  // another service of its name; `command_id_taken`; 400 `validation_failed` (a key the list does
  // not have); 403 `feature_unavailable`.
  request: { body: PickTreatmentsRequest },
  responses: { 201: ServiceRows, 409: ErrorEnvelope },
});

export const billingPricesSet = defineContract({
  operationId: 'billingPricesSet',
  method: 'PUT',
  path: '/billing/services/prices',
  summary: 'Price several services at once, all or none; one line of history each',
  // 409 `stale` with `serviceIds`, `command_id_taken`; 404: one the clinic does not have.
  request: { body: SetPricesRequest },
  responses: { 200: ServiceRows, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalDentalServices = defineContract({
  operationId: 'clinicalDentalServices',
  method: 'GET',
  path: '/clinical/dental-services',
  summary: 'The dental treatments a plan can hold in a branch, with its prices',
  // 404: a branch the clinic does not have, or none asked for and none worked in.
  request: { query: DentalServicesQuery },
  responses: { 200: PlanTreatments, 404: ErrorEnvelope },
});
