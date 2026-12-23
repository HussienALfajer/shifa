// The curated diagnosis list as clinics use it (spec A-07 criteria 11, 12, 37, 40, 60; slice
// A-07-04): which version is live, the names a stored code is shown with (always its own version's,
// which never changes), and the search over the live one. Pure but for `diagnosisList`.
import type { DiagnosisItem, DiagnosisList } from '@shifa/clinical-templates';
import {
  type DiagnosisListItem,
  type DiagnosisMatch,
  foldArabic,
  type NamedDiagnosis,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { listState, versionsGiven } from '../clinical-lists/index.ts';

/** Injection token of the published diagnosis lists, oldest first (production's by default). */
export const DIAGNOSIS_LISTS = Symbol('DIAGNOSIS_LISTS');
export type DiagnosisLists = readonly DiagnosisList[];

/** What a diagnosis row says it is. */
export interface NamedRow {
  readonly kind: 'list' | 'free_text';
  readonly code: string | null;
  readonly listVersion: string | null;
  readonly text: string | null;
}

/** The version clinics see now, null while the list is hidden (or was never enabled). */
export async function liveList(tx: Tx, lists: DiagnosisLists): Promise<DiagnosisList | null> {
  const { live, hidden } = await listState(tx, 'diagnoses');
  return hidden ? null : (lists.find((l) => l.version === live) ?? null);
}

export const itemOf = (list: DiagnosisList | null | undefined, code: string) =>
  list?.items.find((i) => i.code === code);

const listItem = (list: DiagnosisList, item: DiagnosisItem): DiagnosisListItem => ({
  codeSystem: list.codeSystem,
  codeVersion: list.codeVersion,
  code: item.code,
  nameAr: item.nameAr,
  nameEn: item.nameEn,
  listVersion: list.version,
  lateral: item.lateral,
});

/** A row as answers show it, with the names of the version it was chosen from. */
export function namedOf(lists: DiagnosisLists, row: NamedRow): NamedDiagnosis {
  if (row.kind === 'free_text') return { kind: 'free_text', list: null, text: row.text };
  const list = lists.find((l) => l.version === row.listVersion);
  const item = itemOf(list, row.code ?? '');
  if (!list || !item) throw new Error('a stored diagnosis of a list version not published');
  return { kind: 'list', list: listItem(list, item), text: null };
}

/** A favourite or recent one as it would be added now: from the live version when that has it. */
export function offeredOf(
  lists: DiagnosisLists,
  live: DiagnosisList | null,
  row: NamedRow,
): NamedDiagnosis {
  const has = row.code !== null && itemOf(live, row.code) !== undefined;
  return namedOf(lists, has && live ? { ...row, listVersion: live.version } : row);
}

/** The newest version clinics were given that holds `code`: the live one first. */
export async function givenWith(
  tx: Tx,
  lists: DiagnosisLists,
  code: string,
): Promise<DiagnosisList | null> {
  const live = await liveList(tx, lists);
  if (live && itemOf(live, code)) return live;
  const given = await versionsGiven(tx, 'diagnoses');
  return lists.findLast((l) => given.has(l.version) && itemOf(l, code)) ?? null;
}

/** A name as two spellings of it compare: Arabic folded, no case, single spaces. */
export const squashed = (text: string): string =>
  foldArabic(text).toLowerCase().trim().replace(/\s+/gu, ' ');

/** The names a diagnosis goes by, folded: two rows sharing one are the same diagnosis (gap 10). */
export function namesOf({ list, text }: NamedDiagnosis): string[] {
  return (list ? [list.nameAr, list.nameEn] : [text ?? '']).map(squashed);
}

export const sameDiagnosis = (a: NamedDiagnosis, b: NamedDiagnosis): boolean =>
  a.list && b.list ? a.list.code === b.list.code : namesOf(a).some((n) => namesOf(b).includes(n));

// ---- Search ----

interface Word {
  /** Folded, without the article «ال». */
  readonly key: string;
  /** Folded, as written. */
  readonly full: string;
  /** Where it starts in the name. */
  readonly start: number;
  readonly raw: string;
}
const ARTICLE = '\u{0627}\u{0644}';
/** Letters, digits and the marks they carry; everything else parts words. */
const WORD = /[\p{L}\p{N}\p{M}]+/gu;

const bare = (word: string) =>
  word.startsWith(ARTICLE) && word.length > ARTICLE.length + 1 ? word.slice(ARTICLE.length) : word;

const wordsOf = (name: string): Word[] =>
  [...name.matchAll(WORD)].map((m) => {
    const full = foldArabic(m[0]).toLowerCase();
    return { full, key: bare(full), start: m.index, raw: m[0] };
  });

/** How many of `raw`'s characters its first `length` folded ones take. */
function rawLength(raw: string, length: number): number {
  for (let end = 0; end <= raw.length; end += 1) {
    if (foldArabic(raw.slice(0, end)).length >= length) return end;
  }
  return raw.length;
}

interface Range {
  start: number;
  end: number;
}

/** Where every word of `query` starts a word of `name` (its own article aside), or null. */
function matchName(name: readonly Word[], query: readonly string[]): Range[] | null {
  const ranges: Range[] = [];
  const used = new Set<Word>();
  for (const q of query) {
    const word = name.find(
      (w) => !used.has(w) && (w.full.startsWith(q) || w.key.startsWith(bare(q))),
    );
    if (!word) return null;
    used.add(word);
    const asTyped = word.full.startsWith(q);
    const offset = asTyped ? 0 : word.full.length - word.key.length;
    const length = asTyped ? q.length : offset + bare(q).length;
    ranges.push({
      start: word.start + rawLength(word.raw, offset),
      end: word.start + rawLength(word.raw, length),
    });
  }
  return ranges.sort((a, b) => a.start - b.start);
}

const plainCode = (text: string) => foldArabic(text).toUpperCase().replace(/[\s.]/gu, '');

/** The part of `code` that `query` (with or without its dot) starts with. */
function matchCode(code: string, query: string): Range | null {
  const q = plainCode(query);
  if (!/^[A-Z][0-9]*$/.test(q) || !plainCode(code).startsWith(q)) return null;
  return { start: 0, end: q.length > 3 ? q.length + 1 : q.length };
}

interface Indexed {
  readonly item: DiagnosisItem;
  readonly ar: readonly Word[];
  readonly en: readonly Word[];
}
/** Each published list's words, folded once. */
const INDEXES = new WeakMap<DiagnosisList, readonly Indexed[]>();

function indexOf(list: DiagnosisList): readonly Indexed[] {
  const held = INDEXES.get(list);
  if (held) return held;
  const index = list.items.map((item) => ({
    item,
    ar: wordsOf(item.nameAr),
    en: wordsOf(item.nameEn),
  }));
  INDEXES.set(list, index);
  return index;
}

export interface Found {
  readonly item: DiagnosisListItem;
  readonly match: DiagnosisMatch[];
}

/**
 * The items `query` finds: by code (`E11.9`, `e119`), or by words that start words of the Arabic or
 * the English name, Arabic spelling folded. Codes first, then names that begin with it, then the
 * shorter names.
 */
export function searchList(list: DiagnosisList, query: string, limit: number): Found[] {
  const words = wordsOf(query).map((w) => w.full);
  const found = indexOf(list).flatMap(({ item, ar, en }) => {
    const code = matchCode(item.code, query);
    const inAr = words.length > 0 ? matchName(ar, words) : null;
    const inEn = words.length > 0 ? matchName(en, words) : null;
    if (!code && !inAr && !inEn) return [];
    const match: DiagnosisMatch[] = [
      ...(code ? [{ field: 'code' as const, ...code }] : []),
      ...(inAr ?? []).map((r) => ({ field: 'nameAr' as const, ...r })),
      ...(inEn ?? []).map((r) => ({ field: 'nameEn' as const, ...r })),
    ];
    const first = (name: readonly Word[], q = words[0] ?? '') =>
      name[0] !== undefined && (name[0].full.startsWith(q) || name[0].key.startsWith(bare(q)));
    const leads = (inAr !== null && first(ar)) || (inEn !== null && first(en));
    const rank = code ? 0 : leads ? 1 : 2;
    return [
      { item: listItem(list, item), match, rank, length: item[inAr ? 'nameAr' : 'nameEn'].length },
    ];
  });
  found.sort((a, b) => a.rank - b.rank || (a.rank === 0 ? 0 : a.length - b.length));
  return found.slice(0, limit).map(({ item, match }) => ({ item, match }));
}
