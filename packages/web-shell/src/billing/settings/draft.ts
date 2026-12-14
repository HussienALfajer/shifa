// «إعدادات الفوترة»'s draft (slice A-06-10 checkpoint 3; `A06Settings`, one page saved at once):
// what the owner changed against what was read, and the save body with only those parts. The
// percentages travel as decimal text, compared as decimals; categories go as the whole list in
// its order when any changed.
import { CURRENCIES, type Currency, dec } from '@shifa/money';
import { decimalText } from '../format.ts';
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

export interface SettingsDraft {
  branches: Record<string, Currency[]>;
  units: Partial<Record<Currency, string>>;
  sypDisplay: boolean;
  staleHours: number | null;
  confirmChangePct: string;
  overrideMaxPct: string;
  discountLimitPct: string;
  closeThresholdUnits: number | null;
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
    closeThresholdUnits: s.closeThresholdUnits,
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

const samePct = (a: string, b: string) => {
  try {
    return dec(a).equals(dec(b));
  } catch {
    return false;
  }
};

/** The cash unit typed for a currency, or the saved one while its field is empty. */
export const unitOf = (draft: SettingsDraft, currency: Currency, saved: string): string => {
  const typed = draft.units[currency];
  return typed === undefined || typed === '' ? saved : typed;
};

/** Whether a typed unit differs from the saved one (compared as decimals). */
export const unitChanged = (typed: string, saved: string): boolean => !samePct(typed, saved);

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** The save body (without `expectVersion`) and the parts it changes. */
export function changesOf(
  draft: SettingsDraft,
  read: BillingSettings,
): { body: Omit<UpdateBillingSettingsRequest, 'expectVersion'>; parts: SettingsPart[] } {
  const body: Omit<UpdateBillingSettingsRequest, 'expectVersion'> = {};
  const parts: SettingsPart[] = [];
  const branches = read.branches
    .filter((b) => !sameSet(draft.branches[b.branchId] ?? b.enabled, b.enabled))
    .map((b) => ({ branchId: b.branchId, enabled: ordered(draft.branches[b.branchId] ?? []) }));
  if (branches.length > 0) {
    body.branches = branches;
    parts.push('currencies');
  }
  const units = read.cashUnits
    .filter((u) => unitChanged(unitOf(draft, u.currency, u.unit), u.unit))
    .map((u) => ({ currency: u.currency, unit: unitOf(draft, u.currency, u.unit) }));
  if (units.length > 0) {
    body.cashUnits = units;
    parts.push('units');
  }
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
    if (draft[field] !== '' && !samePct(draft[field], read[field])) {
      body[field] = draft[field];
      parts.push(part);
    }
  }
  if (
    draft.closeThresholdUnits !== null &&
    draft.closeThresholdUnits !== read.closeThresholdUnits
  ) {
    body.closeThresholdUnits = draft.closeThresholdUnits;
    parts.push('close');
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
  return { body, parts };
}

/** A number typed into a percentage field as the contract's text (`12.5`), never `1e-7`. */
export const pctText = (n: number | null): string => decimalText(n);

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
    expenseCategories: 'categories',
  };
  return field === undefined ? null : (map[field] ?? null);
}
