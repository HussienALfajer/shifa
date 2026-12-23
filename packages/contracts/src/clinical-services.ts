// The services a doctor adds in their visit, and copying a section of the previous visit (spec A-07
// criteria 6, 17, 34, 36; slice A-07-06; the screen contract's «الزيارة» rows).
// * A service becomes a line of the visit's draft invoice at the price list's price, so reception
//   sees it in «بانتظار الدفع اليوم»; the doctor removes only what a doctor added, while a draft.
// * Prices are in an answer only for a member who may see them (`billing.view`), never null.
import { z } from 'zod';
import { INVOICE_RULES } from './billing-invoices.ts';
import { SectionCopiedFrom, VisitService } from './clinical-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Money } from './money-shapes.ts';

/** An active service of the price list; `price` as the visit's branch charges it. */
export const VisitServiceChoice = z
  .object({
    serviceId: z.uuid(),
    name: z.string(),
    code: z.string().nullable(),
    price: Money.optional(),
  })
  .meta({ id: 'VisitServiceChoice' });
export type VisitServiceChoice = z.infer<typeof VisitServiceChoice>;

export const VisitServiceChoices = z
  .object({
    /** By name. */
    items: z.array(VisitServiceChoice),
    /** The visit type's service («معاينة»), null when it has none. */
    typeServiceId: z.uuid().nullable(),
    /** The doctor's most used services of the last 30 days, most used first. */
    frequentIds: z.array(z.uuid()),
  })
  .meta({ id: 'VisitServiceChoices' });
export type VisitServiceChoices = z.infer<typeof VisitServiceChoices>;

export const AddVisitServiceRequest = z
  .strictObject({
    commandId: z.uuid(),
    serviceId: z.uuid(),
    quantity: z.int().min(1).max(INVOICE_RULES.quantityMax),
  })
  .meta({ id: 'AddVisitServiceRequest' });
export type AddVisitServiceRequest = z.infer<typeof AddVisitServiceRequest>;

export const VisitServiceParams = z
  .object({ id: z.uuid(), invoiceLineId: z.uuid() })
  .meta({ id: 'VisitServiceParams' });

export const PreviousSectionParams = z
  .object({ id: z.uuid(), linkId: z.string().min(1).max(64) })
  .meta({ id: 'PreviousSectionParams' });

/** A section of the chart's last signed visit, for «نفس الزيارة السابقة». */
export const PreviousSection = z
  .object({ text: z.string(), copiedFrom: SectionCopiedFrom })
  .meta({ id: 'PreviousSection' });
export type PreviousSection = z.infer<typeof PreviousSection>;

export const clinicalPreviousSection = defineContract({
  operationId: 'clinicalPreviousSection',
  method: 'GET',
  path: '/clinical/visits/:id/previous-section/:linkId',
  summary:
    'A section of the chart’s last signed visit before one’s own draft (writes one `clinical.visit_viewed` audit row of that visit)',
  // 404 `no_previous`: no earlier signed visit the member may read, nothing written in the section
  // there, or the chief complaint, which is never copied. 409 `visit_signed`; 403 `forbidden`
  // (another doctor's visit); 404 `not_found` as for a visit's read.
  request: { params: PreviousSectionParams },
  responses: { 200: PreviousSection, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalServiceChoices = defineContract({
  operationId: 'clinicalServiceChoices',
  method: 'GET',
  path: '/clinical/visits/:id/services/choices',
  summary: 'The active services a doctor may add to their visit, with the usual ones named',
  // 403 `forbidden` (another doctor's visit); 404 as for a visit's read.
  request: { params: VisitParams },
  responses: { 200: VisitServiceChoices, 404: ErrorEnvelope },
});

export const clinicalServiceAdd = defineContract({
  operationId: 'clinicalServiceAdd',
  method: 'POST',
  path: '/clinical/visits/:id/services',
  summary: 'Add a service to one’s own draft visit: a line of its draft invoice, opened if none',
  // 409 `visit_signed`, `command_id_taken`, `no_rate_today` (priced in a currency without a rate),
  // `invoice_full`; 403 `forbidden` (another doctor's visit); 404 a service not active, a repeated
  // command whose line is gone, or as for a visit's read.
  request: { params: VisitParams, body: AddVisitServiceRequest },
  responses: { 200: VisitService, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalServiceRemove = defineContract({
  operationId: 'clinicalServiceRemove',
  method: 'DELETE',
  path: '/clinical/visits/:id/services/:invoiceLineId',
  summary: 'Remove a service a doctor added, while its invoice is a draft',
  // 409 `invoice_not_draft`, `visit_signed`, `discount_exceeds` (the invoice's discount would be
  // more than what is left); 403 `forbidden` (another doctor's visit, or reception's line),
  // `own_line` (reception set its lab cost); 404 also once removed.
  request: { params: VisitServiceParams },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
