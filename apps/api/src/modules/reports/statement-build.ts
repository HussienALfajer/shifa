// A doctor's month worked out live (spec A-12 criteria 16–19, 45–48; A-12-01 gaps 1, 4–6; slice
// A-12-03), for the statement not approved yet; an approved one is read back as it was frozen.
// * Lines are what was collected and given back in the month on the doctor's lines, each by the rule
//   of the day it was collected.
// * What was given back of an earlier month's collection is an adjustment (`refund`) of that month.
// * The doctor's first month after the last approved one also settles what changed behind it: a
//   receipt that arrived late, a refund dated there, a lab cost set or changed since; and it takes
//   the negative total the last one ended with.
// * Months are approved in order: `blockedBy` is the first one before this that holds something.
import type { StatementCause } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { type DoctorRow, doctorRows, type RuleRow, rulesOf } from '../billing/index.ts';
import { DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { monthOf, monthSpan, shiftMonth } from './periods.ts';
import { type ClinicFacts, type ReportScope, SCREEN_LIMITS } from './report-scope.ts';
import { givenBack, ruleOn, shareOf, splitBy } from './statement-math.ts';
import {
  type ActiveMonth,
  type CollectedRow,
  collectedRows,
  type FrozenStatement,
  frozenStatements,
  historyOf,
  type LineFacts,
  labSources,
  lineFacts,
  monthsOf,
  settledRules,
} from './statement-reads.ts';

export interface BuiltLine {
  kind: 'line' | 'adjustment';
  cause: StatementCause | null;
  /** The month it belongs to. */
  month: string;
  allocationId: string;
  receiptId: string;
  lineId: string;
  day: string;
  own: bigint;
  currency: Currency;
  collected: bigint;
  lab: bigint;
  share: bigint;
  ruleId: string | null;
  labCost: bigint | null;
}

export interface BuiltStatement {
  memberId: string;
  month: string;
  lines: BuiltLine[];
  adjustments: BuiltLine[];
  collected: bigint;
  lab: bigint;
  share: bigint;
  adjusted: bigint;
  carriedIn: bigint;
  total: bigint;
  /** Collected in the month, given back of earlier ones included: what the revenue report says. */
  reported: bigint;
  blockedBy: string | null;
  frozen: FrozenStatement | null;
  /** Behind the last approved month with nothing of its own: nothing is due and nothing to do. */
  settled: boolean;
}

/** What the clinic's statements stand on, read once for a request. */
export interface Ledger {
  scope: ReportScope;
  /** Doctors who work here now, by name. */
  doctors: DoctorRow[];
  frozen: Map<string, FrozenStatement[]>;
  active: Map<string, ActiveMonth[]>;
  rules: Map<string, RuleRow[]>;
}

/** The whole clinic in its base currency; each read sets its own days. */
export function statementScope(facts: ClinicFacts, now: Date): ReportScope {
  const today = todayIn(DEFAULT_TIME_ZONE, { now: () => now });
  const span = { from: today, to: today };
  return {
    key: 'revenue',
    period: { kind: 'custom', now: span, before: span, bucket: 'day' },
    branches: facts.branches.map((b) => ({ ...b, own: null })),
    ofBranches: facts.branches.length,
    memberIds: [],
    currency: facts.base,
    base: facts.base,
    groupBy: 'doctor',
    basis: null,
    totals: true,
    calls: false,
    now,
    today,
    timeZone: DEFAULT_TIME_ZONE,
    rates: facts.rates,
    limits: SCREEN_LIMITS,
  };
}

export async function ledgerOf(tx: Tx, facts: ClinicFacts, now: Date): Promise<Ledger> {
  const doctors = await doctorRows(tx);
  const frozen = Map.groupBy(await frozenStatements(tx), (s) => s.memberId);
  const active = await monthsOf(tx);
  const members = [...new Set([...doctors.map((d) => d.memberId), ...active.keys()])];
  return {
    scope: statementScope(facts, now),
    doctors,
    frozen,
    active,
    rules: Map.groupBy(await rulesOf(tx, members), (r) => r.memberId),
  };
}

const closedOf = (l: Ledger, memberId: string): FrozenStatement | null =>
  l.frozen.get(memberId)?.at(-1) ?? null;

/** The first month a doctor has a statement of: they joined, or something was collected before. */
export function startOf(l: Ledger, memberId: string): string | null {
  const joined = l.doctors.find((d) => d.memberId === memberId)?.joinedAt;
  const months = [
    ...(joined ? [monthOf(joined)] : []),
    ...(l.active.get(memberId) ?? []).slice(0, 1).map((a) => a.month),
    ...(l.frozen.get(memberId) ?? []).slice(0, 1).map((f) => f.month),
  ];
  return months.sort()[0] ?? null;
}

/** The first month not behind an approved one. */
const firstOpen = (l: Ledger, memberId: string): string | null => {
  const closed = closedOf(l, memberId);
  return closed ? shiftMonth(closed.month, 1) : startOf(l, memberId);
};

export interface WaitingMonth {
  memberId: string;
  month: string;
}

/** Each ended month of any doctor that holds something and waits for the owner's approval. */
export async function waitingStatements(tx: Tx, today: string): Promise<WaitingMonth[]> {
  const current = monthOf(today);
  const frozen = Map.groupBy(await frozenStatements(tx), (s) => s.memberId);
  // What an approved month holds is of that month or before: only the rest can wait.
  const active = await monthsOf(tx, { left: true });
  const members = [...frozen.keys()];
  const rules = Map.groupBy(await rulesOf(tx, members), (r) => r.memberId);
  const changed = new Set((await labChanges(tx, members, rules)).map((x) => x.memberId));
  const waiting: WaitingMonth[] = [];
  for (const member of new Set([...members, ...active.keys()])) {
    const closed = frozen.get(member)?.at(-1);
    const mine = active.get(member) ?? [];
    const months = new Set(mine.map((a) => a.month));
    // A negative total and what changed behind an approved month wait in the one after it.
    const behind =
      closed !== undefined &&
      (closed.totalMinor < 0n ||
        changed.has(member) ||
        mine.some((a) => a.left && a.month <= closed.month));
    if (behind) months.add(shiftMonth(closed.month, 1));
    for (const month of months) {
      if (month > (closed?.month ?? '') && month < current)
        waiting.push({ memberId: member, month });
    }
  }
  return waiting;
}

/** Months of the ledger's doctors whose collections came after their approval. */
const lateMonths = (l: Ledger, memberId: string): string[] => {
  const closed = closedOf(l, memberId)?.month;
  if (closed === undefined) return [];
  return (l.active.get(memberId) ?? [])
    .filter((a) => a.left && a.month <= closed)
    .map((a) => a.month);
};

interface Priced {
  history: Awaited<ReturnType<typeof historyOf>>;
  facts: Map<string, LineFacts>;
  settled: Map<string, string | null>;
}

async function pricedOf(tx: Tx, rows: readonly CollectedRow[]): Promise<Priced> {
  const back = rows.filter((r) => r.own < 0n).map((r) => r.lineId);
  const history = await historyOf(tx, [...new Set(back)]);
  const ids = [...history.values()].flatMap((h) =>
    h.filter((a) => a.own > 0n).map((a) => a.allocationId),
  );
  return {
    history,
    facts: await lineFacts(tx, [...new Set(rows.map((r) => r.lineId))]),
    settled: await settledRules(tx, ids),
  };
}

/** The rows of the statement one collection (or what was given back) makes. */
function linesOfRow(
  row: CollectedRow,
  { history, facts, settled }: Priced,
  rules: readonly RuleRow[],
  late: boolean,
): BuiltLine[] {
  const line = facts.get(row.lineId);
  if (!line) throw new Error('statement line without its invoice line');
  const here = monthOf(row.day);
  const priced = (rule: RuleRow | null, base: bigint) =>
    shareOf(base, { net: line.net, labCost: line.labCost ?? 0n }, rule);
  const common = {
    allocationId: row.allocationId,
    receiptId: row.receiptId,
    lineId: row.lineId,
    day: row.day,
    currency: row.currency,
    labCost: line.labCost,
  };
  if (row.own >= 0n) {
    const rule = ruleOn(rules, row.day);
    return [
      {
        ...common,
        kind: late ? 'adjustment' : 'line',
        cause: late ? 'late_receipt' : null,
        month: here,
        own: row.own,
        collected: row.base,
        ...priced(rule, row.base),
        ruleId: rule?.id ?? null,
      },
    ];
  }
  const parts = givenBack(history.get(row.lineId) ?? []).get(row.allocationId) ?? [
    { from: null, own: -row.own },
  ];
  const worth = splitBy(row.base, parts);
  // One row for each month and rule the money came from.
  const sums = new Map<
    string,
    { month: string; rule: RuleRow | null; own: bigint; base: bigint }
  >();
  parts.forEach((p, i) => {
    const month = p.from ? monthOf(p.from.day) : here;
    const kept = p.from ? settled.get(p.from.allocationId) : undefined;
    const rule =
      kept === undefined
        ? ruleOn(rules, p.from?.day ?? row.day)
        : (rules.find((r) => r.id === kept) ?? null);
    const key = `${month}|${rule?.id ?? ''}`;
    const sum = sums.get(key) ?? { month, rule, own: 0n, base: 0n };
    sum.own -= p.own;
    sum.base += worth[i] ?? 0n;
    sums.set(key, sum);
  });
  return [...sums.values()].map((s) => {
    const ordinary = !late && s.month === here;
    return {
      ...common,
      kind: ordinary ? 'line' : 'adjustment',
      cause: ordinary ? null : 'refund',
      month: s.month,
      own: s.own,
      collected: s.base,
      ...priced(s.rule, s.base),
      ruleId: s.rule?.id ?? null,
    };
  });
}

/** What a lab cost set or changed since the approval leaves each of `members` or takes back. */
async function labChanges(
  tx: Tx,
  members: readonly string[],
  rules: ReadonlyMap<string, readonly RuleRow[]>,
): Promise<{ memberId: string; line: BuiltLine }[]> {
  const sources = await labSources(tx, members);
  const facts = await lineFacts(tx, [...new Set(sources.map((s) => s.lineId))]);
  return sources.flatMap((s) => {
    const line = facts.get(s.lineId);
    const rule = rules.get(s.memberId)?.find((r) => r.id === s.ruleId);
    if (!line || !rule) throw new Error('settled line without its rule');
    const now = shareOf(s.collected, { net: line.net, labCost: line.labCost ?? 0n }, rule);
    if (now.share === s.share) return [];
    const change: BuiltLine = {
      kind: 'adjustment',
      cause: 'lab_cost',
      month: s.month,
      allocationId: s.allocationId,
      receiptId: s.receiptId,
      lineId: s.lineId,
      day: s.day,
      own: 0n,
      currency: s.currency,
      collected: 0n,
      lab: now.lab - s.lab,
      share: now.share - s.share,
      ruleId: s.ruleId,
      labCost: line.labCost ?? 0n,
    };
    return [{ memberId: s.memberId, line: change }];
  });
}

/** What changed behind each doctor's last approved month, for their first open one. */
export async function settlements(
  tx: Tx,
  l: Ledger,
  members: readonly string[],
): Promise<Map<string, BuiltLine[]>> {
  const out = new Map<string, BuiltLine[]>();
  const add = (memberId: string, lines: BuiltLine[]) =>
    out.set(memberId, [...(out.get(memberId) ?? []), ...lines]);
  const late = members.flatMap((m) => lateMonths(l, m).map((month) => ({ m, month })));
  const months = late.map((x) => x.month).sort();
  const [first, last] = [months[0], months.at(-1)];
  if (first !== undefined && last !== undefined) {
    const span = { from: monthSpan(first).from, to: monthSpan(last).to };
    const found = await collectedRows(tx, l.scope, [...new Set(late.map((x) => x.m))], span, {
      left: true,
    });
    const rows = found.filter((r) => {
      const closed = closedOf(l, r.memberId)?.month;
      return closed !== undefined && monthOf(r.day) <= closed;
    });
    const priced = await pricedOf(tx, rows);
    for (const r of rows) {
      add(r.memberId, linesOfRow(r, priced, l.rules.get(r.memberId) ?? [], true));
    }
  }
  const closed = members.filter((m) => l.frozen.has(m));
  for (const x of await labChanges(tx, closed, l.rules)) add(x.memberId, [x.line]);
  return out;
}

const sum = (lines: readonly BuiltLine[], of: (l: BuiltLine) => bigint): bigint =>
  lines.reduce((n, x) => n + of(x), 0n);

function totalled(
  head: Pick<BuiltStatement, 'memberId' | 'month' | 'blockedBy' | 'reported'>,
  all: readonly BuiltLine[],
  carriedIn: bigint,
): BuiltStatement {
  const lines = all.filter((x) => x.kind === 'line');
  const adjustments = all.filter((x) => x.kind === 'adjustment');
  const share = sum(lines, (x) => x.share);
  const adjusted = sum(adjustments, (x) => x.share);
  return {
    ...head,
    lines,
    adjustments,
    collected: sum(lines, (x) => x.collected),
    lab: sum(lines, (x) => x.lab),
    share,
    adjusted,
    carriedIn,
    total: share + adjusted + carriedIn,
    frozen: null,
    settled: false,
  };
}

/** An approved month's totals as they were frozen; its lines are read apart. */
function approved(f: FrozenStatement): BuiltStatement {
  return {
    memberId: f.memberId,
    month: f.month,
    lines: [],
    adjustments: [],
    collected: f.collectedMinor,
    lab: f.labMinor,
    share: f.shareMinor,
    adjusted: f.adjustmentsMinor,
    carriedIn: f.carriedInMinor,
    total: f.totalMinor,
    reported: 0n,
    blockedBy: null,
    frozen: f,
    settled: false,
  };
}

/** Each of `members`' statement of `month`, frozen or worked out now, in their order. */
export async function buildMonth(
  tx: Tx,
  l: Ledger,
  month: string,
  members: readonly string[],
  /** `settlements` of these members, when several months are built at once. */
  known?: ReadonlyMap<string, BuiltLine[]>,
): Promise<BuiltStatement[]> {
  const live = members.filter((m) => {
    const closed = closedOf(l, m);
    return closed === null || closed.month < month;
  });
  const rows = live.length > 0 ? await collectedRows(tx, l.scope, live, monthSpan(month)) : [];
  const priced = await pricedOf(tx, rows);
  const mine = Map.groupBy(rows, (r) => r.memberId);
  const behind = known ?? (await settlements(tx, l, live));
  return members.map((memberId) => {
    const frozen = l.frozen.get(memberId)?.find((f) => f.month === month);
    if (frozen) return approved(frozen);
    if (!live.includes(memberId)) {
      const none = { memberId, month, blockedBy: null, reported: 0n };
      return { ...totalled(none, [], 0n), settled: true };
    }
    const own = mine.get(memberId) ?? [];
    const lines = own.flatMap((r) => linesOfRow(r, priced, l.rules.get(memberId) ?? [], false));
    const closed = closedOf(l, memberId);
    const carried = closed && closed.totalMinor < 0n ? closed.totalMinor : 0n;
    const changed = behind.get(memberId) ?? [];
    const open = firstOpen(l, memberId) ?? month;
    const earlier = [
      ...(carried !== 0n || changed.length > 0 ? [open] : []),
      ...(l.active.get(memberId) ?? []).filter((a) => a.month >= open).map((a) => a.month),
    ]
      .filter((m) => m < month)
      .sort();
    const here = open === month;
    return totalled(
      {
        memberId,
        month,
        blockedBy: earlier[0] ?? null,
        reported: own.reduce((n, r) => n + r.base, 0n),
      },
      [...lines, ...(here ? changed : [])],
      here ? carried : 0n,
    );
  });
}
