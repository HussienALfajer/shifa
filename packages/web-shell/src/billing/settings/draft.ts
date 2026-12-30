// «إعدادات الفوترة»'s draft (slice A-06-10 checkpoint 3; `A06Settings`, one page saved at once):
// what the owner changed against what was read, and the save body with only those parts. The
// cash units and percentages stay text from the field to the body (OD-214), compared as decimals;
// one the field refuses keeps the page from saving. Categories go as the whole list in its order
// when any changed.
import { CURRENCIES, type Currency, dec } from '@shifa/money';
import { acceptedDecimal, type DecimalRules } from '@shifa/ui';
import { PCT_RULES } from '../percent.ts';
import type { BillingSettings, UpdateBillingSettingsRequest } from '../setup-data.ts';

export interface CategoryDraft {
  /** The server's id; a new one has none until saved. */
  id: string | undefined;
  /** A key for the list, stable while the draft lives. */
  key: string;
  label: string;
  archived: boolean;
  useCount: number;
}

/** What each number field accepts, as the contract does; the tighter bounds are the server's. */
export const UNIT_RULES = { scale: 2, min: '0.01' } as const;
export const CLOSE_RULES = { scale: 0, min: '0', max: '100' } as const;

export interface SettingsDraft {
  branches: Record<string, Currency[]>;
  units: Partial<Record<Currency, string>>;
  sypDisplay: boolean;
  staleHours: number | null;
  confirmChangePct: string;
  overrideMaxPct: string;
  discountLimitPct: string;
  closeThresholdUnits: string;
  /** How long an offer of a treatment plan usually stands (B-02-03). */
  offerDays: number | null;
  categories: CategoryDraft[];
}

export type SettingsPart =
  | 'currencies'
  | 'units'
  | 'display'
  | 'staleHours'
  | 'confirm'
  | 'override'
  | 'discount'
  | 'close'
  | 'offerDays'
  | 'categories';

export function draftOf(s: BillingSettings): SettingsDraft {
  return {
    branches: Object.fromEntries(s.branches.map((b) => [b.branchId, [...b.enabled]])),
    units: Object.fromEntries(s.cashUnits.map((u) => [u.currency, u.unit])),
    sypDisplay: s.sypDisplay,
    staleHours: s.staleHours,
    confirmChangePct: s.confirmChangePct,
    overrideMaxPct: s.overrideMaxPct,
    discountLimitPct: s.discountLimitPct,
    closeThresholdUnits: String(s.closeThresholdUnits),
    offerDays: s.offerDays,
    categories: s.expenseCategories.map((c) => ({
      id: c.id,
      key: c.id,
      label: c.label,
      archived: c.archived,
      useCount: c.useCount,
    })),
  };
}

/** The currencies in the contract's order. */
export const ordered = (list: readonly Currency[]): Currency[] =>
  CURRENCIES.filter((c) => list.includes(c));

/** The number typed, or the saved one while its field is empty or refused. */
export const typedOr = (typed: string | undefined, saved: string, rules: DecimalRules): string =>
  typed === undefined || typed === '' ? saved : (acceptedDecimal(typed, rules) ?? saved);

/** Whether two numbers differ (`12.50` and `12.5` do not). */
export const differs = (a: string, b: string): boolean => !dec(a).equals(dec(b));

/** The cash unit typed for a currency, or the saved one while its field is empty or refused. */
export const unitOf = (draft: SettingsDraft, currency: Currency, saved: string): string =>
  typedOr(draft.units[currency], saved, UNIT_RULES);

const refused = (typed: string | undefined, rules: DecimalRules) =>
  acceptedDecimal(typed ?? '', rules) === null;

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

export interface SettingsChanges {
  body: Omit<UpdateBillingSettingsRequest, 'expectVersion'>;
  parts: SettingsPart[];
  /** A number a field refuses: nothing is saved until it is corrected. */
  invalid: boolean;
}

/** The save body (without `expectVersion`) and the parts it changes, a refused number included. */
export function changesOf(draft: SettingsDraft, read: BillingSettings): SettingsChanges {
  const body: SettingsChanges['body'] = {};
  const parts: SettingsPart[] = [];
  let invalid = false;
  const branches = read.branches
    .filter((b) => !sameSet(draft.branches[b.branchId] ?? b.enabled, b.enabled))
    .map((b) => ({ branchId: b.branchId, enabled: ordered(draft.branches[b.branchId] ?? []) }));
  if (branches.length > 0) {
    body.branches = branches;
    parts.push('currencies');
  }
  const units = read.cashUnits
    .filter((u) => differs(unitOf(draft, u.currency, u.unit), u.unit))
    .map((u) => ({ currency: u.currency, unit: unitOf(draft, u.currency, u.unit) }));
  if (units.length > 0) body.cashUnits = units;
  const badUnit = read.cashUnits.some((u) => refused(draft.units[u.currency], UNIT_RULES));
  if (badUnit) invalid = true;
  if (units.length > 0 || badUnit) parts.push('units');
  if (draft.sypDisplay !== read.sypDisplay) {
    body.sypDisplay = draft.sypDisplay;
    parts.push('display');
  }
  if (draft.staleHours !== null && draft.staleHours !== read.staleHours) {
    body.staleHours = draft.staleHours;
    parts.push('staleHours');
  }
  const pct = [
    ['confirmChangePct', 'confirm'],
    ['overrideMaxPct', 'override'],
    ['discountLimitPct', 'discount'],
  ] as const;
  for (const [field, part] of pct) {
    const typed = typedOr(draft[field], read[field], PCT_RULES);
    if (refused(draft[field], PCT_RULES)) {
      invalid = true;
      parts.push(part);
    } else if (differs(typed, read[field])) {
      body[field] = typed;
      parts.push(part);
    }
  }
  const close = Number(
    typedOr(draft.closeThresholdUnits, String(read.closeThresholdUnits), CLOSE_RULES),
  );
  if (refused(draft.closeThresholdUnits, CLOSE_RULES)) {
    invalid = true;
    parts.push('close');
  } else if (close !== read.closeThresholdUnits) {
    body.closeThresholdUnits = close;
    parts.push('close');
  }
  if (draft.offerDays !== null && draft.offerDays !== read.offerDays) {
    body.offerDays = draft.offerDays;
    parts.push('offerDays');
  }
  const before = read.expenseCategories.map((c) => `${c.id}:${c.label}:${String(c.archived)}`);
  const after = draft.categories.map((c) => `${c.id ?? ''}:${c.label}:${String(c.archived)}`);
  if (before.join('|') !== after.join('|')) {
    body.expenseCategories = draft.categories.map((c) => ({
      ...(c.id === undefined ? {} : { id: c.id }),
      label: c.label,
      archived: c.archived,
    }));
    parts.push('categories');
  }
  return { body, parts, invalid };
}

/** The draft part a `validation_failed` path names (`body.cashUnits.0.unit`). */
export function partOfPath(path: string | null): SettingsPart | null {
  if (path === null) return null;
  const field = path.replace(/^body\./, '').split('.')[0];
  const map: Record<string, SettingsPart> = {
    branches: 'currencies',
    cashUnits: 'units',
    sypDisplay: 'display',
    staleHours: 'staleHours',
    confirmChangePct: 'confirm',
    overrideMaxPct: 'override',
    discountLimitPct: 'discount',
    closeThresholdUnits: 'close',
    offerDays: 'offerDays',
    expenseCategories: 'categories',
  };
  return field === undefined ? null : (map[field] ?? null);
}
