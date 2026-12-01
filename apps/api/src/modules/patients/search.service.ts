// Patient search (spec A-03 criteria 4–6, 21, 24; slice A-03-03; ADR-0052). One box: a file
// number, a previous number, a phone or its tail, a name however it was spelled. The term
// arrives in the body and is never logged, traced, audited or put in an error (criterion 6);
// search writes no `patient.chart_viewed` row (criterion 18). Before searching, a request writes
// a bounded number of the clinic's stale name keys (key version 0 or older), each batch in its
// own short transaction; a READ ONLY scope (a support session) skips that and searches the keys
// already written. Each search statement is capped by a transaction-local statement timeout.
import { Inject, Injectable } from '@nestjs/common';
import {
  keyWords,
  normaliseName,
  normalisePhone,
  type PatientMatchKind,
  type PatientSearchRequest,
  type PatientSearchResult,
  type PatientSearchResults,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { familySizes } from './family.ts';
import { byFieldValue } from './fields/field-values.ts';
import { MemberLimit } from './member-limit.ts';
import { backfillNameKeys } from './name-keys.ts';
import { byName, bySimilarName, type NameHit, type NameHits } from './name-search.ts';
import { chartNoShows } from './no-shows.ts';
import {
  asciiDigits,
  byFileNumber,
  byPhone,
  byPhoneTail,
  byPreviousNumber,
  type ChartRow,
  displayNameOf,
  PER_PATH,
} from './search.ts';
import { type Viewer, viewerOf, visibleIds } from './visibility.ts';

/** Searches a member may make per window (spec: a per-member rate limit). */
export const SEARCH_LIMIT = { max: 60, windowMs: 60_000 } as const;
/** Distinct name words looked up; more are ignored (a name has three parts). */
export const MAX_WORDS = 6;
/** Stale name keys written per request: BACKFILL_BATCHES transactions of BACKFILL_BATCH. */
const BACKFILL_BATCH = 200;
const BACKFILL_BATCHES = 3;
/** One search statement may take this long (ms) before PostgreSQL stops it. */
const STATEMENT_TIMEOUT_MS = 2000;
const SHOWN = 20;
/** The longest file number looked up (an int column). */
const FILE_NUMBER_DIGITS = 9;

/** The term as digits only, when it holds digits and phone punctuation and nothing else. */
function digitsOf(term: string): string | null {
  const compact = asciiDigits(term).replace(/[\s\u{00A0}().+-]/gu, '');
  return /^\d+$/.test(compact) ? compact : null;
}

/** The distinct key words a name search looks up: two characters or more, holding a letter. */
const nameWordsOf = (key: string) =>
  [...new Set(keyWords(key).filter((w) => /\p{L}/u.test(w) && Array.from(w).length >= 2))].slice(
    0,
    MAX_WORDS,
  );

/** Each word of `term` as typed is the start of a word of the display name. */
function typedAsStored(term: string, displayName: string): boolean {
  const stored = displayName.normalize('NFC').split(/\s+/u);
  return term
    .normalize('NFC')
    .split(/\s+/u)
    .filter((w) => /\p{L}/u.test(w))
    .every((w) => stored.some((s) => s.startsWith(w)));
}

/** Why a name hit matched (criterion 24): a typo or spelling, part order, or as stored. */
function nameKind(hit: NameHit, term: string): PatientMatchKind {
  if (hit.fuzzy) return 'name_variant';
  const firsts = hit.wordParts.map((parts) => Math.min(...parts));
  if (firsts.some((part, i) => i > 0 && part < (firsts[i - 1] ?? 0))) return 'name_order';
  return typedAsStored(term, displayNameOf(hit.row)) ? 'name' : 'name_variant';
}

export interface Hit {
  row: ChartRow;
  matchedBy: PatientMatchKind;
  matchedParts: number[];
  mergedFileNumber: number | null;
}

/** `sizes`: active charts per contact phone; an archived result counts itself too. */
function resultOf(
  hit: Hit,
  sizes: ReadonlyMap<string, number>,
): Omit<PatientSearchResult, 'noShowCount'> {
  const { row } = hit;
  const active = sizes.get(row.contactPhone) ?? 0;
  return {
    id: row.id,
    displayName: displayNameOf(row),
    givenName: row.givenName,
    fatherName: row.fatherName,
    familyName: row.familyName,
    fileNumber: row.fileNumber,
    sex: row.sex,
    birthDate: row.birthDate,
    birthDateEstimated: row.birthDateEstimated,
    contactPhone: row.contactPhone,
    state: row.state,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    matchedBy: hit.matchedBy,
    matchedParts: hit.matchedParts,
    mergedFileNumber: hit.mergedFileNumber,
    familySize: Math.max(1, row.state === 'active' ? active : active + 1),
    relation: row.relation,
  };
}

const tooShort = () => new RequestValidationError([{ path: 'body.term', code: 'too_small' }]);

/** A search as the paths read it. */
export interface SearchQuery {
  readonly term: string;
  readonly key: string;
  /** The term as digits, when it is only digits and phone punctuation. */
  readonly digits: string | null;
  readonly words: readonly string[];
  /**
   * The typed words keyed one by one (no particle join), when that differs: «آم الح» is the start
   * of «آمنة الحلبي», but keyed whole it joins «ام» (a particle) to the next word. Looked up only
   * when `words` find no chart.
   */
  readonly unjoined: readonly string[] | null;
  readonly states: readonly ChartRow['state'][];
  /**
   * The states an exact file number finds: as `states`, and archived ones too for the merge picker
   * (A-03-08: archived charts only on an exact file number, merged ones never).
   */
  readonly numberStates: readonly ChartRow['state'][];
  /** A chart left out of the results (the merge picker's own chart). */
  readonly excludeId: string | null;
}

/**
 * The term read (criterion 21): digits search numbers and phones; words of 2 letters or more
 * search names; any term holding a digit also looks up a previous number («123/2019»). A term
 * with none of these answers 400.
 */
export function parseSearch(input: PatientSearchRequest): SearchQuery {
  const term = input.term.trim();
  const key = normaliseName(term);
  const digits = digitsOf(term);
  const words = digits === null ? nameWordsOf(key) : [];
  if (digits === null && words.length === 0 && !/\p{Nd}/u.test(term)) throw tooShort();
  const forMerge = input.forMerge === true;
  const states: ChartRow['state'][] =
    input.includeArchived === true && !forMerge ? ['active', 'archived'] : ['active'];
  const numberStates: ChartRow['state'][] = forMerge ? ['active', 'archived'] : states;
  const separate = nameWordsOf(
    term
      .split(/\s+/u)
      .map((w) => normaliseName(w))
      .join(' '),
  );
  const unjoined = words.length > 0 && separate.join(' ') !== words.join(' ') ? separate : null;
  return {
    term,
    key,
    digits,
    words,
    unjoined,
    states,
    numberStates,
    excludeId: input.excludeId ?? null,
  };
}

/** The name path: tokens, the words one by one, then the typo fallback. */
async function names(tx: Tx, q: SearchQuery): Promise<NameHits> {
  const found = await byName(tx, q.words, q.key, q.states);
  if (found.hits.length > 0) return found;
  if (q.unjoined) {
    const separate = await byName(tx, q.unjoined, q.key, q.states);
    if (separate.hits.length > 0) return separate;
  }
  return bySimilarName(tx, q.unjoined ?? q.words, q.key, q.states);
}

/**
 * Every path's hits in answer order: numbers, phones, names, then custom field values the
 * member's `roles` may view (A-03-06; exported for the benchmark).
 */
export async function findHits(
  tx: Tx,
  q: SearchQuery,
  roles: readonly string[],
): Promise<{ hits: Hit[]; capped: boolean }> {
  const hits: Hit[] = [];
  let capped = false;
  const add = (row: ChartRow, matchedBy: PatientMatchKind, more: Partial<Hit> = {}) =>
    hits.push({ row, matchedBy, matchedParts: [], mergedFileNumber: null, ...more });
  if (q.digits !== null && q.digits.length <= FILE_NUMBER_DIGITS) {
    const hit = await byFileNumber(tx, Number(q.digits), q.numberStates);
    if (hit) add(hit.row, 'file_number', { mergedFileNumber: hit.mergedFileNumber });
  }
  if (/\p{Nd}/u.test(q.term)) {
    const previous = await byPreviousNumber(tx, q.term, q.states);
    if (previous) {
      add(previous.row, 'previous_file_number', { mergedFileNumber: previous.mergedFileNumber });
    }
  }
  if (q.digits !== null && q.digits.length >= 7) {
    const phone = normalisePhone(q.term);
    if (phone.ok) for (const row of await byPhone(tx, phone.e164, q.states)) add(row, 'phone');
    for (const row of await byPhoneTail(tx, q.digits, q.states)) add(row, 'phone_tail');
  }
  if (q.words.length > 0) {
    const found = await names(tx, q);
    capped = found.capped;
    for (const hit of found.hits) {
      add(hit.row, nameKind(hit, q.term), {
        matchedParts: [...new Set(hit.wordParts.flat())].sort((a, b) => a - b),
      });
    }
  }
  for (const row of await byFieldValue(tx, q.term, roles, q.states, PER_PATH)) {
    add(row, 'custom_field');
  }
  return { hits, capped };
}

@Injectable()
export class PatientSearchService {
  /** Searches per member in the current window (one process; ADR-0052). */
  readonly #limit: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) clock: Clock,
  ) {
    this.#limit = new MemberLimit(SEARCH_LIMIT, clock);
  }

  /** `onLimited` is told (ids only) when the member is past the limit, before the 429. */
  async search(
    scope: RequestScope,
    roles: readonly string[],
    input: PatientSearchRequest,
    onLimited: () => void,
  ): Promise<PatientSearchResults> {
    const query = parseSearch(input);
    if (!this.#limit.take(scope)) {
      onLimited();
      throw new ApiError(429, 'rate_limited');
    }
    if (scope.readOnly !== true) {
      for (let i = 0; i < BACKFILL_BATCHES; i += 1) {
        const written = await this.tenants.run(scope, (tx) => backfillNameKeys(tx, BACKFILL_BATCH));
        if (written < BACKFILL_BATCH) break;
      }
    }
    return this.tenants.run(scope, async (tx) => {
      await tx.execute(
        sql`select set_config('statement_timeout', ${String(STATEMENT_TIMEOUT_MS)}, true)`,
      );
      const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
      const { hits, capped } = await findHits(tx, query, roles);
      const kept = hits.filter((h) => h.row.id !== query.excludeId);
      return answer(tx, { hits: kept, capped }, viewer);
    });
  }
}

/**
 * The first hit of each chart `viewer` may see (A-03-07), in path order; at most 20, `truncated`
 * when more matched; each with its family size (A-03-04). Each path reads its own capped
 * candidates before this filter, so a limited doctor can miss a chart of theirs behind many
 * others' (backlog: the visibility predicate inside the path queries).
 */
async function answer(
  tx: Tx,
  { hits, capped }: { hits: readonly Hit[]; capped: boolean },
  viewer: Viewer,
): Promise<PatientSearchResults> {
  const visible = await visibleIds(
    tx,
    viewer,
    hits.map((h) => h.row.id),
  );
  const seen = new Set<string>();
  const unique = hits.filter(
    (h) => visible.has(h.row.id) && !seen.has(h.row.id) && seen.add(h.row.id),
  );
  const shown = unique.slice(0, SHOWN);
  const sizes = await familySizes(
    tx,
    shown.map((h) => h.row.contactPhone),
    viewer,
  );
  const noShows = await chartNoShows(
    tx,
    shown.map((h) => h.row.id),
  );
  return {
    results: shown.map((h) => ({ ...resultOf(h, sizes), noShowCount: noShows.get(h.row.id) ?? 0 })),
    truncated: capped || unique.length > SHOWN,
    limitedToMyPatients: viewer.limited,
  };
}
