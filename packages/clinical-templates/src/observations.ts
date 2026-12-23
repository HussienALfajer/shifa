// What signing a visit extracts from its vitals (spec A-07 criterion 19; CLN-31; slice A-07-07): each
// value as a record a report can query, by a fixed definition: its LOINC code and UCUM unit. A
// record keeps the version of the definitions it was extracted by. Published definitions never
// change: add a version (test/observations.test.ts). LOINC is © Regenstrief Institute, Inc.,
// free to use under the licence at https://loinc.org/license.
import { VITALS, type Vital, type VitalMark } from './vitals.ts';

export type Observed = Vital | 'bmi';

export interface ObservationDefinition {
  /** LOINC. */
  readonly code: string;
  /** UCUM. */
  readonly unit: string;
}

export interface ObservationDefinitions {
  readonly version: string;
  readonly items: Readonly<Record<Observed, ObservationDefinition>>;
}

export const OBSERVATIONS_2026_1: ObservationDefinitions = {
  version: '2026.1',
  items: {
    systolic: { code: '8480-6', unit: 'mm[Hg]' },
    diastolic: { code: '8462-4', unit: 'mm[Hg]' },
    pulse: { code: '8867-4', unit: '/min' },
    temperature: { code: '8310-5', unit: 'Cel' },
    weight: { code: '29463-7', unit: 'kg' },
    height: { code: '8302-2', unit: 'cm' },
    spo2: { code: '59408-5', unit: '%' },
    bmi: { code: '39156-5', unit: 'kg/m2' },
  },
};

/** One extracted value. */
export interface ObservationValue extends ObservationDefinition {
  readonly observed: Observed;
  readonly definitionVersion: string;
  readonly value: string;
  readonly mark: VitalMark | null;
}

/** The values of a set, BMI last, each by its definition in force. */
export function observationsOf(
  set: Readonly<Record<Observed, string | null>>,
  marks: Readonly<Partial<Record<Observed, VitalMark>>>,
): ObservationValue[] {
  const { version, items } = OBSERVATIONS_2026_1;
  return ([...VITALS, 'bmi'] as const).flatMap((observed) => {
    const value = set[observed];
    if (value === null) return [];
    return [
      {
        ...items[observed],
        observed,
        definitionVersion: version,
        value,
        mark: marks[observed] ?? null,
      },
    ];
  });
}
