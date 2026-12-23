// What the vitals dialog knows while a person types (slice A-07-12; spec A-07 criteria 8, 9, 44,
// 45), pure: which text is a value, the decimal slip it may be, its mark by the range in force, BMI
// and what is sent. Values stay decimal text; the server checks, marks and computes again.
import type { Schemas } from '@shifa/api-client-ts';
import {
  bmiOf,
  markOf,
  VITAL_RULES,
  VITALS,
  type Vital,
  type VitalMark,
  vitalProblem,
} from '@shifa/clinical-templates/vitals';
import type { ClinicalKey } from '@shifa/i18n';
import { acceptedDecimal } from '@shifa/ui';

export type VitalsContext = Schemas['VitalsContext'];
export type VitalsSet = Schemas['VitalsSet'];
export type VitalValues = Schemas['VitalValues'];
type Ranged = VitalsContext['ranges'][number]['vital'];

/** The text of each field as typed. */
export type VitalsForm = Readonly<Record<Vital, string>>;

export const UNIT: Readonly<Record<Vital, string>> = {
  systolic: 'mmHg',
  diastolic: 'mmHg',
  pulse: '/min',
  temperature: '°C',
  weight: 'kg',
  height: 'cm',
  spo2: '%',
};

/** The vital's name in a sentence. */
export const VITAL_WORD: Readonly<Record<Vital, ClinicalKey>> = {
  systolic: 'vitalSystolicField',
  diastolic: 'vitalDiastolicField',
  pulse: 'vitalPulse',
  temperature: 'vitalTemperature',
  weight: 'vitalWeight',
  height: 'vitalHeight',
  spo2: 'vitalSpo2Name',
};

export const formOf = (values: VitalValues | null): VitalsForm => ({
  systolic: values?.systolic ?? '',
  diastolic: values?.diastolic ?? '',
  pulse: values?.pulse ?? '',
  temperature: values?.temperature ?? '',
  weight: values?.weight ?? '',
  height: values?.height ?? '',
  spo2: values?.spo2 ?? '',
});

/** «45» for «45.0»: a limit as people say it. */
export const plain = (value: string) => value.replace(/\.0$/, '');

/** The value to send, or null while the field is empty or refused. */
export function valueOf(vital: Vital, text: string): string | null {
  const value = acceptedDecimal(text, VITAL_RULES[vital]);
  return value === null || value === '' ? null : value;
}

/** A whole number past the vital's limit («379»): said at once, more digits never mend it. */
export const pastLimit = (vital: Vital, text: string): boolean =>
  /^\d{1,5}$/.test(text) &&
  vitalProblem(vital, text.replace(/^0+(?=\d)/, '')) === 'implausible' &&
  Number.parseInt(text, 10) > Number.parseFloat(VITAL_RULES[vital].max);

/** «37.9» for «379»: implausible, but plausible with one decimal place (improvement 11). */
export function slipOf(vital: Vital, text: string): string | null {
  if (VITAL_RULES[vital].scale === 0 || !pastLimit(vital, text) || text.length < 2) return null;
  const meant = `${text.slice(0, -1)}.${text.slice(-1)}`;
  return vitalProblem(vital, meant) === null ? meant : null;
}

export interface Range {
  low: string;
  high: string;
}

export function rangeFor(context: VitalsContext | undefined, vital: Ranged): Range | null {
  const { low, high } = context?.ranges.find((r) => r.vital === vital) ?? { low: null, high: null };
  return low === null || high === null ? null : { low, high };
}

/** «مرتفع» or «منخفض» of a text that is a value; null when neither, or without a range. */
export function offOf(value: string | null, range: Range | null): 'high' | 'low' | null {
  if (value === null) return null;
  const mark: VitalMark = markOf(value, range);
  return mark === 'high' || mark === 'low' ? mark : null;
}

/** A systolic that is not above the diastolic. */
export function pressureOrder(form: VitalsForm): boolean {
  const high = valueOf('systolic', form.systolic);
  const low = valueOf('diastolic', form.diastolic);
  return high !== null && low !== null && Number.parseInt(high, 10) <= Number.parseInt(low, 10);
}

export function bmiFor(form: VitalsForm): string | null {
  const weight = valueOf('weight', form.weight);
  const height = valueOf('height', form.height);
  return weight === null || height === null ? null : bmiOf(weight, height);
}

/** The values to send; null while one is refused or none is written. */
export function valuesOf(form: VitalsForm): Partial<Record<Vital, string>> | null {
  const values: Partial<Record<Vital, string>> = {};
  for (const vital of VITALS) {
    if (form[vital] === '') continue;
    const value = valueOf(vital, form[vital]);
    if (value === null) return null;
    values[vital] = value;
  }
  return Object.keys(values).length === 0 || pressureOrder(form) ? null : values;
}

/** What was typed, as a set's values. */
export const sentValues = (sent: Partial<Record<Vital, string>>): VitalValues => ({
  systolic: sent.systolic ?? null,
  diastolic: sent.diastolic ?? null,
  pulse: sent.pulse ?? null,
  temperature: sent.temperature ?? null,
  weight: sent.weight ?? null,
  height: sent.height ?? null,
  spo2: sent.spo2 ?? null,
});

/** «130/85 · 37.9 °C · 88 /min»: a set in one line. */
export function lineOf(values: VitalValues): string {
  const pressure =
    values.systolic === null && values.diastolic === null
      ? []
      : [`${values.systolic ?? '—'}/${values.diastolic ?? '—'} ${UNIT.systolic}`];
  const rest = (['temperature', 'pulse', 'spo2', 'weight', 'height'] as const).flatMap((v) => {
    const value = values[v];
    return value === null ? [] : [`${value} ${UNIT[v]}`];
  });
  return [...pressure, ...rest].join(' · ');
}
