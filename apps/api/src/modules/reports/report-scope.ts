// What a report covers and what its reader may see of it (spec A-12 criteria 1, 2, 6, 12, 26,
// Permissions; slice A-12-02), resolved once and answered back as the filters used:
// * the money reports need `reports.finance` in a branch; the visit reports `reports.activity`;
//   «الذمم» and «الأقساط» `billing.view`, and their totals `reports.finance` in every branch
//   covered. Branches without the right are left out; none left answers 403;
// * a doctor whose only granting role there is the doctor's is held to their own (visits by their
//   name, debts of the charts they treat), whatever the request names;
// * archived branches count: their past does not change;
// * days are each branch's own; «today» and the answer's zone are the first branch's.
import {
  REPORT_LIMITS,
  type ReportGroupBy,
  type ReportKey,
  type ReportQuery,
} from '@shifa/contracts';
import { branch, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { asc } from 'drizzle-orm';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  billingValues,
  type RateSeries,
  rateHistory,
  receiveSeries,
  UNIT_SERIES,
} from '../billing/index.ts';
import { DEFAULT_TIME_ZONE, memberOfUser, todayIn } from '../scheduling/index.ts';
import { type Period, resolvePeriod } from './periods.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

export interface ReportBranch {
  id: string;
  name: string;
  timeZone: string;
  /** A doctor held to their own here: their membership (or no one's); null: everyone's. */
  own: string | null;
}

export interface ReportScope {
  key: ReportKey;
  period: Period;
  branches: ReportBranch[];
  ofBranches: number;
  memberIds: string[];
  currency: Currency;
  base: Currency;
  groupBy: ReportGroupBy | null;
  basis: 'due' | 'overdue' | null;
  /** The clinic's totals may be shown. */
  totals: boolean;
  /** The reader may record a call about an installment in one of the branches. */
  calls: boolean;
  now: Date;
  today: string;
  timeZone: string;
  /** Receive rates by branch and currency. */
  rates: ReadonlyMap<string, Readonly<Record<Currency, RateSeries>>>;
  /** The most groups of an answer and rows of a page: a file takes more than a screen (A-12-03). */
  limits: { groups: number; rows: number };
}

export const SCREEN_LIMITS: ReportScope['limits'] = {
  groups: REPORT_LIMITS.maxGroups,
  rows: REPORT_LIMITS.rowsPage,
};

type Right = 'finance' | 'activity' | 'debts';
export const RIGHT_OF: Readonly<Record<ReportKey, Right>> = {
  revenue: 'finance',
  receivables: 'debts',
  installments: 'debts',
  expenses: 'finance',
  rounding: 'finance',
  sessions: 'finance',
  appointments: 'activity',
  new_patients: 'activity',
  follow_ups: 'activity',
};

/** What each report may be grouped by, the first when nothing is asked. */
const GROUPS: Readonly<Record<ReportKey, readonly ReportGroupBy[]>> = {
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

/** No member has it: a doctor's role without a membership sees nothing. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

/** Every branch of the clinic, archived ones too, oldest first. */
export async function clinicBranches(tx: Tx) {
  return tx
    .select({ id: branch.id, name: branch.name, timeZone: branch.timeZone })
    .from(branch)
    .orderBy(asc(branch.createdAt), asc(branch.id));
}

const financeIn = (who: Who, branchId: string): boolean =>
  who.permissions.holdsIn(who.principal, 'reports.finance', branchId);

/** `null`: no right there; else whether the reader is held to their own. */
function reachOf(who: Who, right: Right, branchId: string): { limited: boolean } | null {
  if (right === 'finance') return financeIn(who, branchId) ? { limited: false } : null;
  const key = right === 'activity' ? 'reports.activity' : 'billing.view';
  const { here } = who.permissions.rolesGranting(who.principal, key, branchId);
  if (here.length === 0) return null;
  return { limited: who.principal.support === undefined && here.every((r) => r === 'doctor') };
}

/** The ids of a comma-joined list, once each, lower-cased. */
export const idList = (value: string | undefined): string[] =>
  value === undefined ? [] : [...new Set(value.toLowerCase().split(','))];

/** The clinic's facts every report of one request shares. */
export interface ClinicFacts {
  branches: { id: string; name: string; timeZone: string }[];
  base: Currency;
  currency: Currency;
  rates: ReportScope['rates'];
  me: string | null;
}

export async function clinicFacts(
  tx: Tx,
  who: Who,
  asked: { currency?: Currency | undefined },
): Promise<ClinicFacts> {
  const branches = await clinicBranches(tx);
  const { base, sypDisplay } = await billingValues(tx, who.scope.tenantId);
  const rows = await rateHistory(tx, base);
  const rates = new Map(
    branches.map((b) => {
      const of = (c: Currency) => (c === base ? UNIT_SERIES : receiveSeries(rows, c, b.id));
      return [b.id, { SYP: of('SYP'), TRY: of('TRY'), USD: of('USD') }] as const;
    }),
  );
  return {
    branches,
    base,
    currency: asked.currency ?? (sypDisplay ? 'SYP' : base),
    rates,
    me: await memberOfUser(tx, who.scope.userId),
  };
}

/** The branches the reader may see `key` of, among those asked for (all when none is). */
export function readable(
  who: Who,
  facts: ClinicFacts,
  key: ReportKey,
  asked: readonly string[],
): ReportBranch[] {
  return facts.branches.flatMap((b) => {
    if (asked.length > 0 && !asked.includes(b.id)) return [];
    const reach = reachOf(who, RIGHT_OF[key], b.id);
    if (!reach) return [];
    return [{ ...b, own: reach.limited ? (facts.me ?? NOBODY) : null }];
  });
}

/** The scope of one report; 403 `forbidden` when the reader sees none of its branches. */
export function reportScope(
  who: Who,
  facts: ClinicFacts,
  key: ReportKey,
  query: ReportQuery,
  clock: Clock,
): ReportScope {
  const branches = readable(who, facts, key, idList(query.branchIds));
  if (branches.length === 0) throw new ApiError(403, 'forbidden');
  const groups = GROUPS[key];
  if (query.groupBy !== undefined && !groups.includes(query.groupBy)) {
    throw new RequestValidationError([
      { path: 'query.groupBy', code: 'custom', reason: 'unknown_group_by' },
    ]);
  }
  const timeZone = branches[0]?.timeZone ?? DEFAULT_TIME_ZONE;
  const today = todayIn(timeZone, clock);
  const held = branches.every((b) => b.own !== null) ? branches[0]?.own : null;
  return {
    key,
    period: resolvePeriod(query, today),
    branches,
    ofBranches: facts.branches.length,
    memberIds: held ? [held] : idList(query.memberIds),
    currency: facts.currency,
    base: facts.base,
    groupBy: query.groupBy ?? groups[0] ?? null,
    basis: key === 'installments' ? (query.basis ?? 'overdue') : null,
    totals:
      RIGHT_OF[key] !== 'debts' || branches.every((b) => b.own === null && financeIn(who, b.id)),
    calls:
      who.principal.support === undefined &&
      branches.some((b) => who.permissions.holdsIn(who.principal, 'billing.charge', b.id)),
    now: clock.now(),
    today,
    timeZone,
    rates: facts.rates,
    limits: SCREEN_LIMITS,
  };
}

/** Whether the report is of what is owed now, with no period (criterion 51). */
export const isNow = (s: Pick<ReportScope, 'key' | 'basis'>): boolean =>
  s.key === 'receivables' || (s.key === 'installments' && s.basis === 'overdue');
