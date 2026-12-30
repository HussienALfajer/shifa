// What a drug and a dose are on every screen that writes a prescription (spec A-08 criteria 1, 3, 4,
// 6; slice A-08-02; the screen contract's `Drug` and `Dose`), whether the drug is of the platform's
// list or the clinic's own.
import { z } from 'zod';

/** The forms a drug comes in (i18n keys). */
export const DrugForm = z
  .enum([
    'tablet',
    'chewable',
    'effervescent',
    'capsule',
    'syrup',
    'suspension',
    'oral_drops',
    'sachet',
    'lozenge',
    'mouthwash',
    'oral_gel',
    'sublingual',
    'cream',
    'ointment',
    'gel',
    'lotion',
    'solution',
    'shampoo',
    'powder',
    'patch',
    'eye_drops',
    'eye_ointment',
    'ear_drops',
    'nasal_drops',
    'nasal_spray',
    'inhaler',
    'nebuliser',
    'suppository',
    'enema',
    'vaginal_tablet',
    'vaginal_cream',
    'injection',
    'other',
  ])
  .meta({ id: 'DrugForm' });
export type DrugForm = z.infer<typeof DrugForm>;

/** How a form is given (i18n keys); it follows the form. */
export const DrugRoute = z
  .enum([
    'oral',
    'mouth',
    'skin',
    'eye',
    'ear',
    'nose',
    'inhaled',
    'rectal',
    'vaginal',
    'injection',
    'other',
  ])
  .meta({ id: 'DrugRoute' });
export type DrugRoute = z.infer<typeof DrugRoute>;

export const DrugSource = z.enum(['platform', 'clinic']).meta({ id: 'DrugSource' });
export type DrugSource = z.infer<typeof DrugSource>;

/** `archived`: a clinic drug put away; `withdrawn`: a platform drug a newer list no longer has. */
export const DrugState = z.enum(['active', 'archived', 'withdrawn']).meta({ id: 'DrugState' });
export type DrugState = z.infer<typeof DrugState>;

/** Of a drug of the clinic's own. */
export const ClinicDrugState = z.enum(['active', 'archived']).meta({ id: 'ClinicDrugState' });
export type ClinicDrugState = z.infer<typeof ClinicDrugState>;

export const Drug = z
  .object({
    source: DrugSource,
    /** The platform list's key, or the clinic drug's id. */
    id: z.string(),
    /** One of the two names at least; a clinic drug has the one it was typed in. */
    nameLatin: z.string().nullable(),
    nameAr: z.string().nullable(),
    /** As printed, such as `500 mg`; null when the clinic gave none. */
    strength: z.string().nullable(),
    form: DrugForm,
    route: DrugRoute,
    /** A key of `@shifa/clinical-templates/drug-groups`; null: unknown, so never checked. */
    group: z.string().nullable(),
    tradeNames: z.array(z.string()),
    /** «يحتاج وصفة خاصة». */
    special: z.boolean(),
    state: DrugState,
  })
  .meta({ id: 'Drug' });
export type Drug = z.infer<typeof Drug>;

/** What `amount` counts (an i18n key). */
export const DoseUnit = z
  .enum([
    'tablet',
    'capsule',
    'ml',
    'drop',
    'puff',
    'spray',
    'sachet',
    'suppository',
    'application',
    'injection',
    'mg',
    'iu',
  ])
  .meta({ id: 'DoseUnit' });
export type DoseUnit = z.infer<typeof DoseUnit>;

export const DoseFrequencyKind = z
  .enum(['perDay', 'everyHours', 'once'])
  .meta({ id: 'DoseFrequencyKind' });

/** `value`: 1 to 6 times a day, or 1 to 72 hours between; null with `once`. */
export const DoseFrequency = z
  .object({ kind: DoseFrequencyKind, value: z.int().min(1).max(72).nullable() })
  .refine(({ kind, value }) =>
    kind === 'once' ? value === null : value !== null && (kind === 'everyHours' || value <= 6),
  )
  .meta({ id: 'DoseFrequency' });
export type DoseFrequency = z.infer<typeof DoseFrequency>;

export const DoseTiming = z
  .enum(['before', 'with', 'after', 'bedtime', 'none'])
  .meta({ id: 'DoseTiming' });

export const DoseDurationUnit = z
  .enum(['day', 'week', 'month', 'ongoing'])
  .meta({ id: 'DoseDurationUnit' });

/** `count` is null with `ongoing`. */
export const DoseDuration = z
  .object({ unit: DoseDurationUnit, count: z.int().min(1).max(365).nullable() })
  .refine(({ unit, count }) => (unit === 'ongoing') === (count === null))
  .meta({ id: 'DoseDuration' });

/** Every field may still be null: a draft line or a favourite may leave any of them open. */
export const Dose = z
  .object({
    /** A decimal above zero, as text. */
    amount: z
      .string()
      .regex(/^(0|[1-9][0-9]{0,5})(\.[0-9]{1,3})?$/)
      .refine((a) => /[1-9]/.test(a))
      .nullable(),
    unit: DoseUnit.nullable(),
    frequency: DoseFrequency.nullable(),
    /** «عند اللزوم», added to a frequency. */
    asNeeded: z.boolean(),
    timing: DoseTiming.nullable(),
    duration: DoseDuration.nullable(),
  })
  .meta({ id: 'Dose' });
export type Dose = z.infer<typeof Dose>;

/** Of the two who review Shifa's texts of consents (B-02-09, spec B-02c criterion 2). */
export const ReviewerProfession = z.enum(['dentist', 'lawyer']).meta({ id: 'ReviewerProfession' });
export type ReviewerProfession = z.infer<typeof ReviewerProfession>;

/** The super admin's view of the profession of who reviewed a list (spec A-08 criterion 57). */
export const ReviewerRole = z.enum(['pharmacist', 'doctor']).meta({ id: 'ReviewerRole' });
export type ReviewerRole = z.infer<typeof ReviewerRole>;
