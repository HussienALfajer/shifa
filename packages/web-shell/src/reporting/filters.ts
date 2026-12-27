// The reports' filters (slice A-12-05; spec A-12 criteria 1, 6, 13, 44): one period, branch, doctor
// and currency shared by every report, and how each one is grouped. They are kept on the device per
// clinic and member as days, ids and codes only, never a name; a support session keeps nothing. What
// a report does not use is never sent with it.
import type { Schemas } from '@shifa/api-client-ts';
import { REPORT_LIMITS } from '@shifa/contracts';
import { useState } from 'react';
import { addDays } from '../scheduling/format.ts';
import type { GroupBy, ReportKey } from './text.ts';

export type Currency = Schemas['Money']['currency'];
export type PeriodKind = Schemas['ReportPeriod'];
export type ServerFilters = Schemas['ReportFilters'];

/** What a report is asked with. */
export interface ReportQuery {
  period?: PeriodKind;
  from?: string;
  to?: string;
  branchIds?: string;
  memberIds?: string;
  currency?: Currency;
  groupBy?: GroupBy;
  basis?: 'due' | 'overdue';
}

export interface Filters {
  /** Null until one is chosen: the last month up to the 5th, then this one. */
  period: PeriodKind | null;
  /** With `custom`. */
  from: string | null;
  to: string | null;
  branchId: string | null;
  memberId: string | null;
  /** Null: the clinic's own. */
  currency: Currency | null;
  basis: 'due' | 'overdue';
  groupBy: Partial<Record<ReportKey, GroupBy>>;
}

export const NO_FILTERS: Filters = {
  period: null,
  from: null,
  to: null,
  branchId: null,
  memberId: null,
  currency: null,
  basis: 'overdue',
  groupBy: {},
};

/** How each report is grouped, the first unless another is picked; none: a list. */
export const GROUPS: Readonly<Record<ReportKey, readonly GroupBy[]>> = {
  revenue: ['doctor', 'branch', 'service', 'day', 'month'],
  receivables: [],
  installments: [],
  expenses: ['category', 'branch', 'day'],
  rounding: [],
  sessions: [],
  appointments: ['doctor', 'branch', 'day', 'source'],
  new_patients: ['day', 'month', 'branch'],
  follow_ups: ['doctor', 'branch', 'day'],
};

/** The reports a doctor is chosen in. */
export const BY_DOCTOR: ReadonlySet<ReportKey> = new Set([
  'revenue',
  'receivables',
  'installments',
  'appointments',
  'new_patients',
  'follow_ups',
]);
/** The reports that show money. */
export const OF_MONEY: ReadonlySet<ReportKey> = new Set([
  'revenue',
  'receivables',
  'installments',
  'expenses',
  'rounding',
  'sessions',
]);

/** The last day of the month a member opens on the month before (criterion 44). */
export const LAST_MONTH_UNTIL = 5;

export const openingPeriod = (today: string): 'month' | 'last_month' =>
  Number(today.slice(8)) <= LAST_MONTH_UNTIL ? 'last_month' : 'month';

export type PeriodProblem = 'missing' | 'reversed' | 'long';

/** Why a chosen period can not be asked for; null when it can. */
export function periodProblem({ period, from, to }: Filters): PeriodProblem | null {
  if (period !== 'custom') return null;
  if (from === null || to === null) return 'missing';
  if (from > to) return 'reversed';
  return to > addDays(from, REPORT_LIMITS.maxDays - 1) ? 'long' : null;
}

/** Whether the report is of a period, or of what is owed now. */
export const hasPeriod = (key: ReportKey, { basis }: Pick<Filters, 'basis'>): boolean =>
  key === 'installments' ? basis === 'due' : key !== 'receivables';

export const groupOf = (key: ReportKey, { groupBy }: Filters): GroupBy | null => {
  const picked = groupBy[key];
  return picked !== undefined && GROUPS[key].includes(picked) ? picked : (GROUPS[key][0] ?? null);
};

/** What `key` is asked with; only what it uses. */
export function queryOf(key: ReportKey, filters: Filters, today: string): ReportQuery {
  const { from, to, branchId, memberId, currency } = filters;
  const period = filters.period ?? openingPeriod(today);
  const groupBy = groupOf(key, filters);
  return {
    ...(hasPeriod(key, filters)
      ? period === 'custom' && from !== null && to !== null
        ? { period, from, to }
        : { period: period === 'custom' ? openingPeriod(today) : period }
      : {}),
    ...(branchId === null ? {} : { branchIds: branchId }),
    ...(memberId === null || !BY_DOCTOR.has(key) ? {} : { memberIds: memberId }),
    ...(currency === null || !OF_MONEY.has(key) ? {} : { currency }),
    ...(groupBy === null ? {} : { groupBy }),
    ...(key === 'installments' ? { basis: filters.basis } : {}),
  };
}

/** The same report again, from what the server says it used: «جهّزه ثانية». */
export function queryAgain(used: ServerFilters): ReportQuery {
  const dated = used.from !== null && used.to !== null;
  return {
    ...(dated && used.from !== null && used.to !== null
      ? { period: 'custom', from: used.from, to: used.to }
      : {}),
    ...(used.branchIds.length > 0 ? { branchIds: used.branchIds.join(',') } : {}),
    ...(used.memberIds.length > 0 ? { memberIds: used.memberIds.join(',') } : {}),
    currency: used.currency,
    ...(used.groupBy === null ? {} : { groupBy: used.groupBy }),
    ...(used.basis === null ? {} : { basis: used.basis }),
  };
}

export interface FilterOwner {
  tenantId: string;
  userId: string;
  /** A support session: nothing is kept on the device. */
  support: boolean;
}

export const filtersKey = ({ tenantId, userId }: FilterOwner) =>
  `shifa:reports:${tenantId}:${userId}`;

const PERIODS: readonly unknown[] = ['today', 'month', 'last_month', 'custom'];
const CURRENCIES: readonly unknown[] = ['SYP', 'TRY', 'USD'];
const DAY = /^20\d{2}-\d{2}-\d{2}$/;
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const like = (value: unknown, shape: RegExp): string | null =>
  typeof value === 'string' && shape.test(value) ? value : null;

/** What was kept, each part only when it is one of ours. */
export function readFilters(raw: string | null): Filters {
  if (raw === null) return NO_FILTERS;
  try {
    const kept = JSON.parse(raw) as Record<string, unknown> | null;
    if (typeof kept !== 'object' || kept === null) return NO_FILTERS;
    const groups = (kept['groupBy'] ?? {}) as Record<string, unknown>;
    const read: Filters = {
      period: PERIODS.includes(kept['period']) ? (kept['period'] as PeriodKind) : null,
      from: like(kept['from'], DAY),
      to: like(kept['to'], DAY),
      branchId: like(kept['branchId'], ID),
      memberId: like(kept['memberId'], ID),
      currency: CURRENCIES.includes(kept['currency']) ? (kept['currency'] as Currency) : null,
      basis: kept['basis'] === 'due' ? 'due' : 'overdue',
      groupBy: Object.fromEntries(
        Object.entries(GROUPS).flatMap(([key, ways]) => {
          const by = ways.find((g) => g === groups[key]);
          return by === undefined ? [] : [[key, by]];
        }),
      ),
    };
    return periodProblem(read) === null ? read : { ...read, period: null, from: null, to: null };
  } catch {
    return NO_FILTERS;
  }
}

/** A support session's filters live as long as the page does. */
const inMemory = new Map<string, Filters>();

function load(owner: FilterOwner): Filters {
  if (owner.support) return inMemory.get(filtersKey(owner)) ?? NO_FILTERS;
  try {
    return readFilters(localStorage.getItem(filtersKey(owner)));
  } catch {
    return NO_FILTERS;
  }
}

function keep(owner: FilterOwner, filters: Filters): void {
  if (owner.support) {
    inMemory.set(filtersKey(owner), filters);
    return;
  }
  try {
    localStorage.setItem(filtersKey(owner), JSON.stringify(filters));
  } catch {
    // Storage blocked: the filters last as long as the page.
  }
}

/** What a page outside the reports opens one with (the home page, A-13-03); the rest stays as kept. */
export function presetFilters(owner: FilterOwner, part: Partial<Filters>): void {
  keep(owner, { ...load(owner), ...part });
}

/** Another branch is worked in: the branch and the doctor chosen before are not of it (A-13-04). */
export function dropPlaceFilters(owner: FilterOwner): void {
  const kept = load(owner);
  if (kept.branchId !== null || kept.memberId !== null) {
    keep(owner, { ...kept, branchId: null, memberId: null });
  }
}

/** The filters and their change; an unfinished period stays on the page and is not kept. */
export function useFilters(owner: FilterOwner) {
  const [filters, setFilters] = useState(() => load(owner));
  const change = (part: Partial<Filters>) => {
    const next = { ...filters, ...part };
    setFilters(next);
    if (periodProblem(next) === null) keep(owner, next);
  };
  return { filters, change };
}
