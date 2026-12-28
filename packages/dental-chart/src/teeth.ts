// The teeth of a mouth by their FDI numbers (spec B-01a criteria 5–7): permanent 11–48, milk teeth
// 51–85, and which of them stand in this mouth. A milk tooth and the permanent one that replaces it
// share a place.

export const DENTITIONS = ['primary', 'mixed', 'permanent'] as const;
export type Dentition = (typeof DENTITIONS)[number];

/** Mesial, occlusal or incisal, distal, buccal or labial, lingual or palatal, cervical (class V). */
export const SURFACES = ['M', 'O', 'D', 'B', 'L', 'V'] as const;
export type Surface = (typeof SURFACES)[number];

export const AREAS = ['mouth', 'upper', 'lower', 'q1', 'q2', 'q3', 'q4'] as const;
export type Area = (typeof AREAS)[number];

const numbers = (quadrants: readonly number[], last: number) =>
  quadrants.flatMap((q) => Array.from({ length: last }, (_, i) => q * 10 + i + 1));
export const PERMANENT_TEETH: readonly number[] = numbers([1, 2, 3, 4], 8);
export const MILK_TEETH: readonly number[] = numbers([5, 6, 7, 8], 5);

export const isTooth = (n: number) => PERMANENT_TEETH.includes(n) || MILK_TEETH.includes(n);
export const isMilk = (n: number) => n > 50;
export const isUpper = (n: number) => [1, 2, 5, 6].includes(Math.floor(n / 10));

/** The other tooth of the same place; null for a permanent molar, which has no milk tooth. */
export function sharesPlace(n: number): number | null {
  if (isMilk(n)) return n - 40;
  return n % 10 <= 5 ? n + 40 : null;
}

/** Which teeth stand: the kind, and the milk teeth that are there where it is not `primary`. */
export interface Teeth {
  readonly dentition: Dentition;
  readonly milkTeeth: readonly number[];
}

/** Under 6 primary, 6 to 12 mixed, else permanent; an unknown age is an adult's (criterion 5). */
export function dentitionOf(age: number | null): Dentition {
  if (age === null || age > 12) return 'permanent';
  return age < 6 ? 'primary' : 'mixed';
}

/** About eight years old: the front teeth and the first molars have changed. */
const MIXED_MILK = MILK_TEETH.filter((n) => n % 10 >= 3);
export const startingTeeth = (dentition: Dentition): Teeth => ({
  dentition,
  milkTeeth: dentition === 'mixed' ? MIXED_MILK : [],
});

const LAST: Readonly<Record<Dentition, number>> = { primary: 5, mixed: 7, permanent: 8 };

/** The teeth of an arch from the patient's right to left, as they stand. */
export function archOf({ dentition, milkTeeth }: Teeth, upper: boolean): number[] {
  const [right, left] = upper ? [1, 2] : [4, 3];
  const seat = (n: number) => {
    const milk = sharesPlace(n);
    return milk !== null && (dentition === 'primary' || milkTeeth.includes(milk)) ? milk : n;
  };
  const places = Array.from({ length: LAST[dentition] }, (_, i) => i + 1);
  return [
    ...places.toReversed().map((p) => seat(right * 10 + p)),
    ...places.map((p) => seat(left * 10 + p)),
  ];
}
export const teethIn = (teeth: Teeth) => [...archOf(teeth, true), ...archOf(teeth, false)];
export const stands = (teeth: Teeth, n: number) => teethIn(teeth).includes(n);

/** The chosen teeth as one unbroken span of an arch, or null. */
export function spanOf(teeth: Teeth, chosen: readonly number[]): number[] | null {
  const [first] = chosen;
  if (first === undefined) return null;
  const arch = archOf(teeth, isUpper(first));
  const places = chosen.map((n) => arch.indexOf(n)).toSorted((a, b) => a - b);
  const from = places[0] ?? -1;
  const to = places.at(-1) ?? -1;
  if (from < 0 || to - from + 1 !== chosen.length || new Set(places).size !== places.length) {
    return null;
  }
  return arch.slice(from, to + 1);
}

/** Whether `area` holds all of `other`. */
export function coversArea(area: Area, other: Area): boolean {
  if (area === 'mouth' || area === other) return true;
  if (area === 'upper') return other === 'q1' || other === 'q2';
  return area === 'lower' && (other === 'q3' || other === 'q4');
}
