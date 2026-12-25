'use client';
// Whom a booking is for (slice A-11a-05, spec A-11a criteria 19, 34): the people this account booked for,
// or someone typed now, what is still missing, and what the API is told.
import type { NewPerson, Person, PersonRelation } from '@shifa/contracts';
import { isPatientNamePart } from '@shifa/contracts/patient-name';
import type { BookingKey } from '@shifa/i18n/browser';
import { dateIn } from '../lib/time.ts';
import { now } from './call.ts';
import { text } from './when.ts';

export type Sex = NewPerson['sex'];
export interface Typed {
  given: string;
  father: string;
  family: string;
  sex: Sex | null;
  age: number | null;
  relation: PersonRelation | null;
}
export interface Who {
  /** `me`, `other`, a person's id, or nobody yet. */
  choice: string | null;
  me: Typed;
  other: Typed;
  booker: { given: string; family: string };
}

const BLANK: Typed = { given: '', father: '', family: '', sex: null, age: null, relation: null };
export const blankWho = (): Who => ({
  choice: null,
  me: { ...BLANK, relation: 'self' },
  other: BLANK,
  booker: { given: '', family: '' },
});

export type Persons = readonly Person[];
export const holderOf = (persons: Persons): Person | undefined =>
  persons.find((p) => p.relation === 'self');

/** The person chosen among the saved ones: also «لي» typed before the account was known. */
export const savedOf = ({ choice }: Who, persons: Persons): Person | undefined =>
  persons.find((p) => p.id === choice) ?? (choice === 'me' ? holderOf(persons) : undefined);

/** The form that is open: of the one typed now. */
export function formOf(who: Who, persons: Persons): 'me' | 'other' | null {
  if (who.choice === null || savedOf(who, persons)) return null;
  return who.choice === 'me' ? 'me' : who.choice === 'other' ? 'other' : null;
}

/** Whoever books for someone else names themselves, once (criterion 34). */
export function asksBooker(who: Who, persons: Persons): boolean {
  if (holderOf(persons)) return false;
  const saved = savedOf(who, persons);
  return saved ? saved.relation !== 'self' : who.choice === 'other';
}

export type WhoField = keyof Typed | 'bookerGiven' | 'bookerFamily';
export type WhoErrors = Partial<Record<WhoField, BookingKey>>;

const NEED: Record<keyof Typed, BookingKey> = {
  given: 'needGiven',
  father: 'needFather',
  family: 'needFamily',
  sex: 'needSex',
  age: 'needAge',
  relation: 'needRelation',
};

function nameError(value: string, need: BookingKey): BookingKey | undefined {
  if (value.trim() === '') return need;
  return isPatientNamePart(value.trim()) ? undefined : 'badName';
}

export function errorsOf(who: Who, persons: Persons): WhoErrors {
  const out: WhoErrors = {};
  const form = formOf(who, persons);
  if (form !== null) {
    const typed = who[form];
    for (const key of ['given', 'father', 'family'] as const) {
      const error = nameError(typed[key], NEED[key]);
      if (error) out[key] = error;
    }
    for (const key of ['sex', 'age', 'relation'] as const) {
      if (typed[key] === null) out[key] = NEED[key];
    }
  }
  if (asksBooker(who, persons)) {
    const given = nameError(who.booker.given, 'needYourGiven');
    const family = nameError(who.booker.family, 'needYourFamily');
    if (given) out.bookerGiven = given;
    if (family) out.bookerFamily = family;
  }
  return out;
}

export const isWhoReady = (who: Who, persons: Persons): boolean =>
  who.choice !== null &&
  (savedOf(who, persons) !== undefined || formOf(who, persons) !== null) &&
  Object.keys(errorsOf(who, persons)).length === 0;

type Whole = Typed & { sex: Sex; age: number; relation: PersonRelation };
const isWhole = (typed: Typed): typed is Whole =>
  typed.sex !== null && typed.age !== null && typed.relation !== null;

export interface Whom {
  whom: { person: NewPerson } | { personId: string };
  booker: string | null;
}

const join = (...parts: string[]) => parts.map((p) => p.trim()).join(' ');

/** What the API is told; undefined while something is missing. */
export function whomOf(who: Who, persons: Persons): Whom | undefined {
  if (!isWhoReady(who, persons)) return undefined;
  const holder = holderOf(persons);
  const booker = holder
    ? join(holder.name.given, holder.name.family)
    : join(who.booker.given, who.booker.family);
  const saved = savedOf(who, persons);
  if (saved) {
    return { whom: { personId: saved.id }, booker: saved.relation === 'self' ? null : booker };
  }
  const form = formOf(who, persons);
  const typed = form === null ? undefined : who[form];
  if (!typed || !isWhole(typed)) {
    return undefined;
  }
  const { sex, age, relation } = typed;
  const name = {
    given: typed.given.trim(),
    father: typed.father.trim(),
    family: typed.family.trim(),
  };
  return {
    whom: { person: { name, sex, ageYears: age, relation } },
    booker: relation === 'self' ? null : booker,
  };
}

export const nameOf = (name: Person['name']): string =>
  [name.given, name.father, name.family].filter((part) => part !== null).join(' ');

function kinOf(relation: PersonRelation, sex: Sex): string {
  const woman = sex === 'female';
  switch (relation) {
    case 'child':
      return woman ? 'daughter' : 'son';
    case 'parent':
      return woman ? 'mother' : 'father';
    case 'spouse':
      return woman ? 'wife' : 'husband';
    case 'sibling':
      return woman ? 'sister' : 'brother';
    case 'self':
    case 'other':
      return 'other';
  }
}

export function yearsOf(birthDate: string): number {
  const today = dateIn('Asia/Damascus', now());
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return Math.max(0, today.slice(5) < birthDate.slice(5) ? years - 1 : years);
}

/** «أنت», «ابنتك، 8 سنوات». */
function lineOf(relation: PersonRelation, sex: Sex, years: number): string {
  if (relation === 'self') return text('personYou');
  return text('personLine', {
    relation: text('relationOf', { relation: kinOf(relation, sex) }),
    age: text('years', { count: years }),
  });
}

export const personLine = (p: Person): string => lineOf(p.relation, p.sex, yearsOf(p.birthDate));

/** The same of whoever is chosen, typed or saved. */
export function chosenLine(who: Who, persons: Persons): string | undefined {
  const saved = savedOf(who, persons);
  if (saved) return personLine(saved);
  const form = formOf(who, persons);
  const typed = form === null ? undefined : who[form];
  if (!typed || !isWhole(typed)) {
    return undefined;
  }
  return lineOf(typed.relation, typed.sex, typed.age);
}
