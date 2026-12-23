// Recording vitals (spec A-07 criteria 2, 8–10, 43–45; slice A-07-03; the screen contract's
// «العلامات الحيوية» rows), by the assistant or the doctor (`clinical.intake.write`).
// * Values arrive and leave as decimal strings. The server refuses an implausible one (400
//   `vital_implausible` with the limits), a scale the vital does not have, and computes BMI and the
//   marks itself.
// * The first set opens the visit of an appointment that has none (criterion 2).
// * Offline sets are replayed with their `commandId`, the real `takenAt` and the device's time.
import { z } from 'zod';
import { AgeBand } from './clinical-shapes.ts';
import { RangedVital, VitalName, VitalsSet, VitalValues } from './clinical-vital-shapes.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();

export const VITALS_RULES = {
  /** The previous sets the dialog shows (criterion 45). */
  previousMax: 5,
  /** A set whose device time is older than this when it arrives was kept offline. */
  syncedLateMinutes: 2,
  /** How far ahead of the server's clock a device's may be. */
  clockAheadMinutes: 5,
} as const;

/** `platform`, `clinic`; `pending_review`: no values until the advisor's review; `not_classified`. */
export const VitalRangeSource = z
  .enum(['platform', 'clinic', 'pending_review', 'not_classified'])
  .meta({ id: 'VitalRangeSource' });
export type VitalRangeSource = z.infer<typeof VitalRangeSource>;

/** The range in force for the patient's age band; both bounds null when there is none. */
export const VitalContextRange = z
  .object({
    vital: RangedVital,
    low: z.string().nullable(),
    high: z.string().nullable(),
    source: VitalRangeSource,
  })
  .meta({ id: 'VitalContextRange' });
export type VitalContextRange = z.infer<typeof VitalContextRange>;

/** The plausible limits (both included) and the decimal places of a value (criteria 8, 9). */
export const VitalLimit = z
  .object({ vital: VitalName, min: z.string(), max: z.string(), scale: z.int().min(0).max(1) })
  .meta({ id: 'VitalLimit' });
export type VitalLimit = z.infer<typeof VitalLimit>;

export const VitalsPrevious = z
  .object({ takenAt: Stamp, values: VitalValues })
  .meta({ id: 'VitalsPrevious' });

export const VitalsContext = z
  .object({
    ageBand: AgeBand,
    ranges: z.array(VitalContextRange),
    limits: z.array(VitalLimit),
    /** The chart's last sets, newest first. */
    previous: z.array(VitalsPrevious),
    bmiFormulaVersion: z.int().min(1),
  })
  .meta({ id: 'VitalsContext' });
export type VitalsContext = z.infer<typeof VitalsContext>;

export const VitalsContextQuery = z
  .object({ patientId: z.uuid(), visitId: z.uuid().optional() })
  .meta({ id: 'VitalsContextQuery' });

const Value = z.string().min(1).max(8);

/** The values taken, at least one; the server checks each one's scale and limits. */
export const VitalValuesInput = z
  .strictObject({
    systolic: Value.optional(),
    diastolic: Value.optional(),
    pulse: Value.optional(),
    temperature: Value.optional(),
    weight: Value.optional(),
    height: Value.optional(),
    spo2: Value.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined))
  .meta({ id: 'VitalValuesInput' });
export type VitalValuesInput = z.infer<typeof VitalValuesInput>;

/** For a visit, or for an appointment whose visit is opened when it has none. */
export const RecordVitalsRequest = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: Stamp,
    patientId: z.uuid(),
    visitId: z.uuid().optional(),
    appointmentId: z.uuid().optional(),
    takenAt: Stamp,
    values: VitalValuesInput,
  })
  .refine((b) => (b.visitId === undefined) !== (b.appointmentId === undefined), {
    path: ['visitId'],
    params: { reason: 'visit_or_appointment' },
  })
  .meta({ id: 'RecordVitalsRequest' });
export type RecordVitalsRequest = z.infer<typeof RecordVitalsRequest>;

/** A set corrected while its visit is a draft: every value as it should now be. */
export const CorrectVitalsRequest = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.int().min(1),
    takenAt: Stamp,
    values: VitalValuesInput,
  })
  .meta({ id: 'CorrectVitalsRequest' });
export type CorrectVitalsRequest = z.infer<typeof CorrectVitalsRequest>;

export const VitalsSaved = z
  .object({ visitId: z.uuid(), set: VitalsSet })
  .meta({ id: 'VitalsSaved' });
export type VitalsSaved = z.infer<typeof VitalsSaved>;

export const VitalsParams = z.object({ id: z.uuid() }).meta({ id: 'VitalsParams' });

export const clinicalVitalsContext = defineContract({
  operationId: 'clinicalVitalsContext',
  method: 'GET',
  path: '/clinical/vitals/context',
  summary: 'What the vitals dialog needs: the age band, its ranges, the limits, the last five sets',
  // Writes one `clinical.chart_viewed` row (the previous values are the chart's). 404
  // `not_found`: a chart or visit the member does not reach.
  request: { query: VitalsContextQuery },
  responses: { 200: VitalsContext, 404: ErrorEnvelope },
});

export const clinicalVitalsRecord = defineContract({
  operationId: 'clinicalVitalsRecord',
  method: 'POST',
  path: '/clinical/vitals',
  summary:
    'Record a set of vitals in a draft visit, opening the appointment’s visit if it has none',
  // 400 `vital_implausible` with `fields`; 400 `validation_failed` (`scale`, `systolic_not_above`,
  // `taken_at`, `visit_or_appointment`, `appointment_not_arrived`); 404 a chart, visit or
  // appointment the member does not reach; 409 `visit_signed`, `command_id_taken`.
  request: { body: RecordVitalsRequest },
  responses: { 200: VitalsSaved, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalVitalsCorrect = defineContract({
  operationId: 'clinicalVitalsCorrect',
  method: 'PUT',
  path: '/clinical/vitals/:id',
  summary: 'Correct a set of vitals while its visit is a draft; the replaced values are kept',
  // As recording; 409 `stale` when the set changed since it was read.
  request: { params: VitalsParams, body: CorrectVitalsRequest },
  responses: { 200: VitalsSaved, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
