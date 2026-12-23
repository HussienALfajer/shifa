// The platform's reference ranges by age band (spec A-07 criteria 9, 56; OD-233; CLN-37; slice
// A-07-03), versions in code, oldest first. A published version is never edited: a change adds one
// after it. Clinics are offered one once the super admin has recorded its clinical review and
// enabled it («القوائم السريرية», A-07-04), and take it when their owner accepts it; the first
// version is in force from the start (OD-247).
// * Adults: common resting values (WHO/ESC blood pressure limits, 60–100 beats, WHO BMI).
// * Under 18: no values until the advisor gives them, so readings stay unmarked unless the clinic
//   sets its own (gap 26); BMI is never classified under 18 (criterion 44).
import type { RangedVital, VitalBand, VitalRange } from './vitals.ts';

export interface VitalRangeSet {
  /** Shown as «افتراضي شفاء 2026.1». */
  readonly version: string;
  readonly ranges: Readonly<Record<VitalBand, Readonly<Partial<Record<RangedVital, VitalRange>>>>>;
}

export const VITAL_RANGES_2026_1: VitalRangeSet = {
  version: '2026.1',
  ranges: {
    infant: {},
    child: {},
    adult: {
      systolic: { low: '90', high: '139' },
      diastolic: { low: '60', high: '89' },
      pulse: { low: '60', high: '100' },
      temperature: { low: '36.0', high: '37.4' },
      spo2: { low: '95', high: '100' },
      bmi: { low: '18.5', high: '24.9' },
    },
  },
};

/** Every published version, oldest first. */
export const PUBLISHED_VITAL_RANGES: readonly VitalRangeSet[] = [VITAL_RANGES_2026_1];

/** BMI has no range under 18: a clinic cannot set one either. */
export const isClassified = (vital: RangedVital, band: VitalBand): boolean =>
  vital !== 'bmi' || band === 'adult';
