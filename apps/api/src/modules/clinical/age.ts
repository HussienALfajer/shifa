// A patient's age as the clinical screens show it (spec A-07 criterion 9): whole years, whole months
// under two years, and the band the vitals ranges use. Days are `YYYY-MM-DD` in the branch's zone.
import type { AgeBand, ClinicalAge, PatientHead } from '@shifa/contracts';
import type { ClinicalChart } from '../patients/index.ts';

const partsOf = (day: string): [number, number, number] => {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
  return [y, m, d];
};

/** Whole months from `birthDate` to `today`, never below zero. */
export function monthsOn(birthDate: string, today: string): number {
  const [by, bm, bd] = partsOf(birthDate);
  const [ty, tm, td] = partsOf(today);
  return Math.max(0, (ty - by) * 12 + (tm - bm) - (td < bd ? 1 : 0));
}

export function clinicalAge(birthDate: string, today: string, estimated: boolean): ClinicalAge {
  const months = monthsOn(birthDate, today);
  return { years: Math.floor(months / 12), months: months < 24 ? months : null, estimated };
}

/** Under 1, 1–17, 18 and over. */
export function ageBandOf(age: ClinicalAge): AgeBand {
  if (age.years < 1) return 'infant';
  return age.years < 18 ? 'child' : 'adult';
}

/** The chart as every clinical header names it, its age on `today`. */
export function headOf(
  chart: ClinicalChart,
  today: string,
  overdue?: PatientHead['overdue'],
): PatientHead {
  const age = clinicalAge(chart.birthDate, today, chart.birthDateEstimated);
  return {
    id: chart.id,
    displayName: chart.displayName,
    fileNumber: chart.fileNumber,
    sex: chart.sex,
    age,
    ageBand: ageBandOf(age),
    mergedInto: chart.mergedInto,
    ...(overdue ? { overdue } : {}),
  };
}
