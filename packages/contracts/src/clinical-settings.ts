// «الإعدادات السريرية» (spec A-07 criteria 9, 21, 56; slice A-07-03; the screen contract's rows),
// for `clinical.setup.manage` (the owner; a support session reads). One set for every branch: the
// reference ranges by age band over the platform's defaults, and the hours after which a draft is
// «بانتظار التوقيع». A change applies to new readings only (gap 25). A new version of the
// platform's defaults waits for the owner; the clinic's own values stay (gap 26).
import { z } from 'zod';
import { AgeBand } from './clinical-shapes.ts';
import { RangedVital } from './clinical-vital-shapes.ts';
import { VitalRangeSource } from './clinical-vitals.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const CLINICAL_SETTING_RULES = {
  unsignedHoursMin: 4,
  unsignedHoursMax: 72,
  /** Rows of «سجل التغييرات» in one answer. */
  changesPage: 30,
} as const;

/** A vital's range in one age band; `setByName` and `setOn` with a clinic value only. */
export const ClinicalRange = z
  .object({
    vital: RangedVital,
    band: AgeBand,
    low: z.string().nullable(),
    high: z.string().nullable(),
    source: VitalRangeSource,
    setByName: z.string().nullable(),
    setOn: Stamp.nullable(),
  })
  .meta({ id: 'ClinicalRange' });
export type ClinicalRange = z.infer<typeof ClinicalRange>;

/** The platform's defaults in force here, their review, and a newer version waiting. */
export const ClinicalPlatformRanges = z
  .object({
    version: z.string(),
    /** Null, both, until the clinical advisor's review. */
    reviewedByName: z.string().nullable(),
    reviewedOn: CalendarDate.nullable(),
    newVersion: z.string().nullable(),
    /** The platform took its ranges from every clinic: only the clinic's own mark a reading. */
    hidden: z.boolean(),
  })
  .meta({ id: 'ClinicalPlatformRanges' });

/** The bounds a range may have, fixed for every clinic. */
export const ClinicalRangeLimit = z
  .object({ vital: RangedVital, min: z.string(), max: z.string(), scale: z.int().min(0).max(1) })
  .meta({ id: 'ClinicalRangeLimit' });

export const ClinicalSettings = z
  .object({
    ranges: z.array(ClinicalRange),
    platform: ClinicalPlatformRanges,
    limits: z.array(ClinicalRangeLimit),
    unsignedAfterHours: z.int(),
    /** Moves with every save; sent back as `expectVersion`. */
    version: z.int().min(0),
  })
  .meta({ id: 'ClinicalSettings' });
export type ClinicalSettings = z.infer<typeof ClinicalSettings>;

const Bound = z.string().min(1).max(8);

/** Both bounds, or both null to restore the platform's default. */
export const ClinicalRangeInput = z
  .strictObject({
    vital: RangedVital,
    band: AgeBand,
    low: Bound.nullable(),
    high: Bound.nullable(),
  })
  .refine((r) => (r.low === null) === (r.high === null))
  .meta({ id: 'ClinicalRangeInput' });
export type ClinicalRangeInput = z.infer<typeof ClinicalRangeInput>;

/**
 * Only what changes. `clinicId`: the clinic whose settings were on the screen. Another window may
 * have moved the session to another clinic, whose version can be the same number: 409 `stale` then.
 */
export const UpdateClinicalSettingsRequest = z
  .strictObject({
    clinicId: z.uuid(),
    expectVersion: z.int().min(0),
    ranges: z
      .array(ClinicalRangeInput)
      .max(18)
      .refine((list) => new Set(list.map((r) => `${r.vital}:${r.band}`)).size === list.length)
      .optional(),
    unsignedAfterHours: z.int().optional(),
  })
  .meta({ id: 'UpdateClinicalSettingsRequest' });
export type UpdateClinicalSettingsRequest = z.infer<typeof UpdateClinicalSettingsRequest>;

export const AcceptPlatformRangesRequest = z
  .strictObject({ clinicId: z.uuid(), version: z.string().min(1).max(20) })
  .meta({ id: 'AcceptPlatformRangesRequest' });
export type AcceptPlatformRangesRequest = z.infer<typeof AcceptPlatformRangesRequest>;

/**
 * One side of a change: a range's bounds (both null: the platform's default), or `value` for the
 * hours and the platform version.
 */
export const ClinicalSettingValue = z
  .object({
    low: z.string().nullable(),
    high: z.string().nullable(),
    value: z.string().nullable(),
  })
  .meta({ id: 'ClinicalSettingValue' });

export const ClinicalSettingsChange = z
  .object({
    id: z.uuid(),
    at: Stamp,
    /** Null when they are no longer a member. */
    byName: z.string().nullable(),
    /** `range:<vital>:<band>`, `unsigned_after_hours` or `platform_ranges`. */
    key: z.string(),
    before: ClinicalSettingValue,
    after: ClinicalSettingValue,
  })
  .meta({ id: 'ClinicalSettingsChange' });
export type ClinicalSettingsChange = z.infer<typeof ClinicalSettingsChange>;

export const ClinicalSettingsChanges = z
  .object({
    items: z.array(ClinicalSettingsChange),
    /** Sent back as `before` for older changes; null: none. */
    next: z.uuid().nullable(),
  })
  .meta({ id: 'ClinicalSettingsChanges' });
export type ClinicalSettingsChanges = z.infer<typeof ClinicalSettingsChanges>;

export const ClinicalSettingsChangesQuery = z
  .object({ before: z.uuid().optional() })
  .meta({ id: 'ClinicalSettingsChangesQuery' });

export const clinicalSettingsGet = defineContract({
  operationId: 'clinicalSettingsGet',
  method: 'GET',
  path: '/clinical/settings',
  summary:
    'The clinic’s reference ranges, the platform’s defaults behind them, the unsigned period',
  responses: { 200: ClinicalSettings },
});

export const clinicalSettingsUpdate = defineContract({
  operationId: 'clinicalSettingsUpdate',
  method: 'PUT',
  path: '/clinical/settings',
  summary: 'Set or restore reference ranges and the unsigned period; new readings only',
  // 400 `validation_failed` (`low_above_high`, `outside_limits`, `scale`, `band_not_classified`,
  // `hours_range`); 409 `stale` with who saved and when.
  request: { body: UpdateClinicalSettingsRequest },
  responses: { 200: ClinicalSettings, 409: ErrorEnvelope },
});

export const clinicalSettingsAcceptPlatform = defineContract({
  operationId: 'clinicalSettingsAcceptPlatform',
  method: 'POST',
  path: '/clinical/settings/accept-platform-version',
  summary: 'Take the platform’s new default ranges; the clinic’s own values stay',
  // 409 `stale`: `version` is not the one waiting.
  request: { body: AcceptPlatformRangesRequest },
  responses: { 200: ClinicalSettings, 409: ErrorEnvelope },
});

export const clinicalSettingsChanges = defineContract({
  operationId: 'clinicalSettingsChanges',
  method: 'GET',
  path: '/clinical/settings/changes',
  summary: '«سجل التغييرات»: who changed which range or period, when, before and after',
  request: { query: ClinicalSettingsChangesQuery },
  responses: { 200: ClinicalSettingsChanges },
});
