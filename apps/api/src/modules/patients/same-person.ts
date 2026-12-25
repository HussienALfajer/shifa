// Whether two records name one person (spec A-11b criteria 8, 9, 74; ADR-0034's normalising). The
// answer is only ever yes or no: what differed is said to nobody but the clinic that settles it.
import { normaliseName } from '@shifa/contracts';

export interface NameParts {
  givenName: string;
  fatherName: string | null;
  familyName: string;
}

const same = (a: string, b: string): boolean => {
  const key = normaliseName(a);
  return key !== '' && key === normaliseName(b);
};

/** Given and family name agree, and the father's where both sides have one. */
export const sameName = (a: NameParts, b: NameParts): boolean =>
  same(a.givenName, b.givenName) &&
  same(a.familyName, b.familyName) &&
  (a.fatherName === null || b.fatherName === null || same(a.fatherName, b.fatherName));

export const yearOf = (day: string): number => Number(day.slice(0, 4));

/** One year either way where either side only knows an age. */
export const sameYear = (year: number, birth: { day: string; estimated: boolean }): boolean =>
  Math.abs(yearOf(birth.day) - year) <= (birth.estimated ? 1 : 0);
