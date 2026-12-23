// Drugs as clinics use them (spec A-08 criteria 1–4, 54; slice A-08-02): the platform's list while
// a reviewed version is live, and the clinic's own rows, both as the contract's `Drug` and found by
// the same words. Pure but for the reads of what is live.
import { DRUG_FORM_ROUTES, type DrugItem, type DrugList } from '@shifa/clinical-templates';
import { type Drug, DrugForm, type PlatformListState } from '@shifa/contracts';
import type { clinicDrug, Tx } from '@shifa/db';
import {
  drugById,
  type ListState,
  listState,
  matchesWords,
  versionsGiven,
  wordsOf,
} from '../clinical-lists/index.ts';

/** Injection token of the published drug lists, oldest first (production's by default). */
export const DRUG_LISTS = Symbol('DRUG_LISTS');
export type DrugLists = readonly DrugList[];

export type ClinicDrugRow = typeof clinicDrug.$inferSelect;

/** The platform's drugs for clinics now. */
export interface PlatformDrugs {
  /** Null while hidden or never enabled. */
  readonly live: DrugList | null;
  /** The version enabled last, hidden or not: what says whether a drug was withdrawn. */
  readonly newest: DrugList | null;
}

/** What clinics are told about a list; a live version the code does not know counts as hidden. */
export const visibleList = (version: string | null): PlatformListState => ({
  state: version === null ? 'hidden' : 'live',
  version,
});

/** The version clinics have now, among `versions`; null while hidden. */
export function liveOf<T extends { readonly version: string }>(
  versions: readonly T[],
  { live, hidden }: ListState,
): T | null {
  return hidden ? null : (versions.find((v) => v.version === live) ?? null);
}

export async function platformDrugs(tx: Tx, lists: DrugLists): Promise<PlatformDrugs> {
  const state = await listState(tx, 'drugs');
  return {
    live: liveOf(lists, state),
    newest: liveOf(lists, { ...state, hidden: false }),
  };
}

/** The drug as clinics were ever given it; null for an id of no version they had. */
export async function givenDrug(tx: Tx, lists: DrugLists, id: string): Promise<DrugItem | null> {
  const given = await versionsGiven(tx, 'drugs');
  return (
    drugById(
      lists.filter((l) => given.has(l.version)),
      id,
    ) ?? null
  );
}

export const platformView = (item: DrugItem, state: Drug['state'] = 'active'): Drug => ({
  source: 'platform',
  id: item.id,
  nameLatin: item.nameLatin,
  nameAr: item.nameAr,
  strength: item.strength,
  form: item.form,
  route: item.route,
  group: item.group,
  tradeNames: [...item.tradeNames],
  special: item.special,
  state,
});

/** A platform drug named by id, with the newest list's words when that still has it. */
export function platformDrugOf(
  lists: DrugLists,
  { newest }: Pick<PlatformDrugs, 'newest'>,
  id: string,
): Drug {
  const now = newest?.items.find((d) => d.id === id);
  if (now) return platformView(now);
  const before = drugById(lists, id);
  if (!before) throw new Error('a stored platform drug of no published version');
  return platformView(before, 'withdrawn');
}

const ARABIC = /\p{Script=Arabic}/u;

export function clinicView(row: ClinicDrugRow): Drug {
  const form = DrugForm.parse(row.form);
  const arabic = ARABIC.test(row.name);
  return {
    source: 'clinic',
    id: row.id,
    nameLatin: arabic ? null : row.name,
    nameAr: arabic ? row.name : null,
    strength: row.strength,
    form,
    route: DRUG_FORM_ROUTES[form],
    group: row.groupKey,
    tradeNames: row.tradeName === null ? [] : [row.tradeName],
    special: false,
    state: row.archivedAt === null ? 'active' : 'archived',
  };
}

// ---- Search ----

interface Indexed {
  readonly drug: Drug;
  readonly words: readonly string[];
  /** The first word of each name: what leads the results. */
  readonly firsts: readonly string[];
  readonly length: number;
}

function indexed(drug: Drug): Indexed {
  const names = [drug.nameAr, drug.nameLatin, ...drug.tradeNames].filter((n) => n !== null);
  return {
    drug,
    words: wordsOf(...names, drug.strength),
    firsts: names.flatMap((n) => wordsOf(n).slice(0, 1)),
    length: (drug.nameLatin ?? drug.nameAr ?? '').length,
  };
}

/** Each published list's words, folded once. */
const INDEXES = new WeakMap<DrugList, readonly Indexed[]>();

function listIndex(list: DrugList): readonly Indexed[] {
  const held = INDEXES.get(list);
  if (held) return held;
  const index = list.items.map((item) => indexed(platformView(item)));
  INDEXES.set(list, index);
  return index;
}

/** The best first: a name that begins with the query, then the shorter name, then the strength. */
function found(index: readonly Indexed[], query: readonly string[]): Drug[] {
  if (query.length === 0) return [];
  const leads = ({ firsts }: Indexed) => firsts.some((f) => f.startsWith(query[0] ?? ''));
  return index
    .filter(({ words }) => matchesWords(words, query))
    .map((entry) => ({ ...entry, rank: leads(entry) ? 0 : 1 }))
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.length - b.length ||
        a.drug.id.localeCompare(b.drug.id, 'en', { numeric: true }),
    )
    .map(({ drug }) => drug);
}

export const searchDrugs = (drugs: readonly Drug[], query: string): Drug[] =>
  found(drugs.map(indexed), wordsOf(query));

export const searchPlatform = (list: DrugList, query: string): Drug[] =>
  found(listIndex(list), wordsOf(query));

export const sameDrug = (a: Drug, b: Drug): boolean => a.source === b.source && a.id === b.id;
