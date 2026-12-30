// What a consent covers, and until when (spec B-02c criteria 11, 12, and its edge cases; slice
// B-02-09): the treatments and teeth it names, by whichever dentist, until they are done, it is taken
// back or it is too old. The patient's last word counts. Pure: the server asks it at «تم اليوم», for
// the list of a chart and for a treatment of a plan, and the screen while it is offline.
import type { Area, Item } from '@shifa/dental-chart';
import type { ConsentKind } from './treatments.ts';

/** `old`: signed too long ago, or by a guardian before the patient turned 18. */
export type ConsentWord = 'signed' | 'none' | 'refused' | 'withdrawn' | 'old';

/** What identifies a treatment: of a plan, by its records on the chart, or by its place. */
export interface ConsentPlace {
  readonly planItemId: string | null;
  readonly recordIds: readonly string[];
  readonly teeth: readonly number[];
  readonly area: Area | null;
}
export interface ConsentNeeded extends ConsentPlace {
  readonly kind: ConsentKind;
}
/** A treatment a consent names; `kind`: what it needed then, or none. */
export interface ConsentNamed extends ConsentPlace {
  readonly kind: ConsentKind | null;
}
/** One the patient answered: a draft, one that waits and a cancelled one say nothing. */
export interface ConsentGiven {
  readonly id: string;
  /** Of its text: how long it covers. */
  readonly kind: ConsentKind;
  readonly state: 'signed' | 'refused' | 'withdrawn';
  /** The day it was signed, refused or withdrawn. */
  readonly on: string;
  /** When that was recorded, to tell two of one day apart. */
  readonly at: number;
  /** The day the patient turns 18, when a guardian signed for one under it. */
  readonly adultOn: string | null;
  readonly items: readonly ConsentNamed[];
}
/** Work that is done and stands, with the kind of consent it needed. */
export interface ConsentDone extends ConsentPlace {
  readonly kind: ConsentKind;
  /** When it was recorded. */
  readonly at: number;
}

const MONTHS: Readonly<Partial<Record<ConsentKind, number>>> = {
  extraction: 6,
  root_canal: 6,
  whitening: 6,
  implant: 12,
};
/** A treatment that goes on for months is not over because a part of it was done. */
const LASTING: readonly ConsentKind[] = ['orthodontics'];

/** For how long after its day a consent of this kind covers; null: no limit. */
export const consentMonths = (kind: ConsentKind): number | null => MONTHS[kind] ?? null;

const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);
function monthsLater(day: string, months: number): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const end = Date.UTC(year, month - 1 + months + 1, 0);
  return dayOf(Math.min(Date.UTC(year, month - 1 + months, date), end));
}
const dayBefore = (day: string) => dayOf(Date.parse(`${day}T00:00:00Z`) - 86_400_000);

/** The last day it covers, itself included; null: no limit. */
export function consentUntil({
  kind,
  on,
  adultOn,
}: Pick<ConsentGiven, 'kind' | 'on' | 'adultOn'>): string | null {
  const months = MONTHS[kind];
  const aged = months === undefined ? null : monthsLater(on, months);
  const grown = adultOn === null ? null : dayBefore(adultOn);
  if (aged === null || grown === null) return aged ?? grown;
  return aged < grown ? aged : grown;
}

const meet = (a: ConsentPlace, b: ConsentPlace): boolean =>
  (a.planItemId !== null && a.planItemId === b.planItemId) ||
  a.recordIds.some((id) => b.recordIds.includes(id));
const holds = (teeth: readonly number[], of: ConsentPlace, need: ConsentPlace): boolean =>
  need.teeth.length > 0
    ? need.teeth.every((t) => teeth.includes(t))
    : of.teeth.length === 0 && of.area === need.area;

/** The very treatment of a plan that a consent names without a place: it has none before it is done. */
const isWhole = (of: ConsentPlace, need: ConsentPlace): boolean =>
  of.planItemId !== null &&
  of.planItemId === need.planItemId &&
  of.teeth.length === 0 &&
  of.area === null;

/** Whether what a consent names was done since: another treatment there needs its own. */
function isSpent(item: ConsentNamed, { at }: ConsentGiven, done: readonly ConsentDone[]): boolean {
  if (item.kind !== null && LASTING.includes(item.kind)) return false;
  return done.some(
    (d) => meet(d, item) || (d.at >= at && d.kind === item.kind && holds(item.teeth, item, d)),
  );
}

/**
 * Whether a consent names this treatment: itself, or the same need at the same place. «General» is no
 * need of one treatment: it covers those it names, and nothing else at their place.
 */
export function isNamed(
  need: ConsentNeeded,
  consent: ConsentGiven,
  done: readonly ConsentDone[],
): boolean {
  const itself = consent.items.some(
    (i) =>
      meet(i, need) &&
      (i.kind === null || i.kind === need.kind) &&
      (holds(i.teeth, i, need) || isWhole(i, need)),
  );
  if (itself) return true;
  if (need.kind === 'general') return false;
  const open = consent.items.filter((i) => i.kind === need.kind && !isSpent(i, consent, done));
  const teeth = open.flatMap((i) => i.teeth);
  return open.some((i) => holds(teeth, i, need));
}

export interface ConsentStands {
  readonly word: ConsentWord;
  /** The consent the word speaks of; null with `none`. */
  readonly consent: ConsentGiven | null;
}
/** How a treatment stands on `today`: by the last word of the patient about it. */
export function consentFor(
  need: ConsentNeeded,
  all: readonly ConsentGiven[],
  { done, today }: { readonly done: readonly ConsentDone[]; readonly today: string },
): ConsentStands {
  const said = all
    .filter((c) => isNamed(need, c, done))
    .toSorted((a, b) => (a.on === b.on ? b.at - a.at : a.on < b.on ? 1 : -1));
  const [last] = said;
  if (!last) return { word: 'none', consent: null };
  if (last.state !== 'signed') return { word: last.state, consent: last };
  const ended = said.findIndex((c) => c.state !== 'signed');
  const signed = ended < 0 ? said : said.slice(0, ended);
  const covers = signed.find((c) => {
    const until = consentUntil(c);
    return until === null || today <= until;
  });
  return covers ? { word: 'signed', consent: covers } : { word: 'old', consent: last };
}

const GRAVE: readonly ConsentWord[] = ['refused', 'withdrawn', 'old', 'none', 'signed'];
/** Of several works recorded by one command, the one the question is about; null: of none. */
export const gravest = <T extends Pick<ConsentStands, 'word'>>(all: readonly T[]): T | null =>
  all.toSorted((a, b) => GRAVE.indexOf(a.word) - GRAVE.indexOf(b.word))[0] ?? null;

const BY_ITEM: Readonly<Partial<Record<Item, ConsentKind>>> = {
  extracted: 'extraction',
  root_canal: 'root_canal',
  implant: 'implant',
};
/** What work of the chart needs where no treatment of the price list says it. */
export const consentKindOf = (item: Item): ConsentKind | null => BY_ITEM[item] ?? null;
