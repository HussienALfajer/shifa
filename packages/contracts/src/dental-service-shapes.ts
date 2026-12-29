// What a service of the price list says of the teeth (spec B-02a criteria 1–3; slice B-02-02): apart
// from the routes, so the price list and the plans read one shape. The rules are
// `@shifa/dental-plans`'.

import { DETAILS } from '@shifa/dental-chart';
import { CONSENT_KINDS, needsNoRecord, PER, TOOTH_KINDS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { ToothDetail, ToothItem } from './clinical-teeth-shapes.ts';

export const DENTAL_SERVICE_RULES = {
  fitsMax: 6,
  minutesMax: 480,
  nameEnMax: 80,
  plainMax: 120,
  picksMax: 60,
  pricesMax: 200,
} as const;

export const ToothKind = z.enum(TOOTH_KINDS).meta({ id: 'ToothKind' });
/** What a treatment is counted by. */
export const TreatmentPer = z.enum(PER).meta({ id: 'TreatmentPer' });
export type TreatmentPer = z.infer<typeof TreatmentPer>;
export const ConsentKind = z.enum(CONSENT_KINDS).meta({ id: 'ConsentKind' });
export type ConsentKind = z.infer<typeof ConsentKind>;

const unique = (all: readonly unknown[]) => new Set(all).size === all.length;

/** `details`: of these materials; none: of any. */
export const TreatmentFit = z
  .object({ item: ToothItem, details: z.array(ToothDetail).max(DETAILS.length).refine(unique) })
  .meta({ id: 'TreatmentFit' });

const dental = {
  /** What it treats on the chart; none: it is not on the chart. */
  fits: z
    .array(TreatmentFit)
    .max(DENTAL_SERVICE_RULES.fitsMax)
    .refine((all) => unique(all.map((f) => f.item))),
  /** None: any tooth. */
  teeth: z.array(ToothKind).max(TOOTH_KINDS.length).refine(unique),
  per: TreatmentPer,
  minutes: z.int().min(5).max(DENTAL_SERVICE_RULES.minutesMax),
  /** «يحتاج مختبرًا». */
  lab: z.boolean(),
  /** The consent it needs (B-02c), or none. */
  consentKind: ConsentKind.nullable(),
  nameEn: z.string().trim().min(1).max(DENTAL_SERVICE_RULES.nameEnMax).nullable(),
  /** What the patient reads. */
  plain: z.string().trim().min(1).max(DENTAL_SERVICE_RULES.plainMax),
};
export const ServiceDental = z
  .object({
    /** Of Shifa's list; null: the clinic's own. */
    readyKey: z.string().nullable(),
    ...dental,
  })
  .meta({ id: 'ServiceDental' });
export type ServiceDental = z.infer<typeof ServiceDental>;

/** One with nothing on the chart is counted by mouth or visit: else no plan could hold it. */
export const ServiceDentalInput = z
  .strictObject(dental)
  .refine((d) => d.fits.length > 0 || needsNoRecord(d), {
    path: ['per'],
    params: { reason: 'per_without_chart' },
  })
  .meta({ id: 'ServiceDentalInput' });
export type ServiceDentalInput = z.infer<typeof ServiceDentalInput>;
