// What a history item may say (spec A-07 criteria 14, 50, 51; slice A-07-05): the fields its type
// has, a year not after this one, a pregnancy's date not before today, a disease of a list version
// clinics were given, and no second active allergy to one agent. An agent goes by both its names in
// the common list, so «البنسلين» and "Penicillin" are one allergy.
import type { AllergenVersion } from '@shifa/clinical-templates';
import {
  HISTORY_FIELDS,
  type HistoryField,
  historyFieldProblems,
  type ValidationIssue,
} from '@shifa/contracts';
import type { HistoryItemFields, Tx } from '@shifa/db';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { versionsGiven } from '../clinical-lists/index.ts';
import { type DiagnosisLists, itemOf, squashed } from './diagnosis-list.ts';
import type { HistoryRow, HistoryType } from './history-store.ts';

/** Injection token of the published allergen lists, oldest first (production's by default). */
export const ALLERGEN_LISTS = Symbol('ALLERGEN_LISTS');
export type AllergenLists = readonly AllergenVersion[];

type Said = Readonly<Partial<Record<HistoryField, unknown>>>;
type Reason = NonNullable<ValidationIssue['reason']>;

export const invalidHistory = (field: string, reason: Reason) =>
  new RequestValidationError([{ path: `body.${field}`, code: 'custom', reason }]);

/** `sent` over `current`: a field sent null goes, one not sent stays. Keys in one order. */
export function fieldsAfter(current: HistoryItemFields, sent: Said): HistoryItemFields {
  const held = current as Said;
  const next = HISTORY_FIELDS.flatMap((field) => {
    const value = sent[field] === undefined ? held[field] : sent[field];
    return value === undefined || value === null ? [] : [[field, value] as const];
  });
  // The drug and the document an item came from stay with it while it names the same medicine.
  const { drugId, clinicDrugId, documentId } = current;
  const link =
    next.find(([field]) => field === 'name')?.[1] === current.name
      ? { drugId, clinicDrugId, documentId }
      : {};
  const linked = Object.entries(link).filter(([, value]) => value !== undefined);
  return Object.fromEntries([...next, ...linked]);
}

export const sameFields = (a: HistoryItemFields, b: HistoryItemFields): boolean =>
  HISTORY_FIELDS.every((field) => (a as Said)[field] === (b as Said)[field]);

/** 400 for a field its type needs or lacks, a year to come, or a pregnancy's date gone by. */
export function assertFields(
  type: HistoryType,
  next: HistoryItemFields,
  before: HistoryItemFields,
  today: string,
): void {
  const [wrong] = historyFieldProblems(type, next);
  if (wrong) throw invalidHistory(wrong, 'history_field');
  const year = Number(today.slice(0, 4));
  for (const field of ['sinceYear', 'year'] as const) {
    if ((next[field] ?? 0) > year) throw invalidHistory(field, 'future_year');
  }
  const { expectedDate } = next;
  // A date kept as it was may have gone by: another change of the item does not ask it again.
  if (expectedDate !== undefined && expectedDate !== before.expectedDate && expectedDate < today) {
    throw invalidHistory('expectedDate', 'expected_date_past');
  }
}

/** 400 `unknown_diagnosis` unless the disease's code is of a version clinics were given. */
export async function assertDisease(
  tx: Tx,
  lists: DiagnosisLists,
  { code, listVersion }: HistoryItemFields,
  before: HistoryItemFields,
): Promise<void> {
  if (code === undefined) return;
  if (code === before.code && listVersion === before.listVersion) return;
  const list = lists.find((l) => l.version === listVersion);
  const known =
    list !== undefined &&
    itemOf(list, code) !== undefined &&
    (await versionsGiven(tx, 'diagnoses')).has(list.version);
  if (!known) throw invalidHistory('code', 'unknown_diagnosis');
}

/** The names an agent goes by, folded. */
export function namesOfAgent(lists: AllergenLists, agent: string): Set<string> {
  const typed = squashed(agent);
  const names = new Set([typed]);
  for (const { nameAr, nameEn } of lists.flatMap((l) => l.items)) {
    const both = [squashed(nameAr), squashed(nameEn)];
    if (both.includes(typed)) for (const name of both) names.add(name);
  }
  return names;
}

/** 409 `duplicate_agent` when another active allergy of `active` is to `agent`. */
export function assertNewAgent(
  lists: AllergenLists,
  active: readonly HistoryRow[],
  agent: string,
  itemId?: string,
): void {
  const names = namesOfAgent(lists, agent);
  const held = active.some(
    (r) => r.type === 'allergy' && r.id !== itemId && names.has(squashed(r.fields.agent ?? '')),
  );
  if (held) throw new ApiError(409, 'duplicate_agent');
}
