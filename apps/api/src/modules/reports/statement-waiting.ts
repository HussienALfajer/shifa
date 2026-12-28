// What waits for the owner's approval (A-13-02; spec A-12 criteria 16, 47): the ended months of the
// clinic's doctors that hold something, for the home's count and the list «بانتظار الموافقة». Their
// statements are worked out as one month's is (statement-build.ts), only read several at once.
import type { Tx } from '@shifa/db';
import { rulesOf } from '../billing/index.ts';
import { monthOf, monthSpan, shiftMonth } from './periods.ts';
import {
  type BuiltStatement,
  type Ledger,
  labChanges,
  liveIn,
  monthFrom,
  pricedOf,
  settlements,
} from './statement-build.ts';
import { collectedRows, frozenStatements, monthsOf } from './statement-reads.ts';

export interface WaitingMonth {
  memberId: string;
  month: string;
}

/**
 * Each ended month of any doctor that holds something and waits for the owner's approval; `known`:
 * a ledger's `active`, when it is open already.
 */
export async function waitingStatements(
  tx: Tx,
  today: string,
  known?: Ledger['active'],
): Promise<WaitingMonth[]> {
  const current = monthOf(today);
  const frozen = Map.groupBy(await frozenStatements(tx), (s) => s.memberId);
  // What an approved month holds is of that month or before: only the rest can wait.
  const active = known
    ? new Map([...known].map(([member, months]) => [member, months.filter((a) => a.left)]))
    : await monthsOf(tx, { left: true });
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

/** One month costs half of what six do: the receipts' tables are read whole each time. */
const MONTHS_AT_ONCE = 6;

/**
 * The statements of `wanted`, by month, the oldest first. Months that follow each other are read
 * together, only so many at once: a year of a large clinic's lines is too much to hold in memory.
 */
export async function buildMonths(
  tx: Tx,
  l: Ledger,
  wanted: readonly WaitingMonth[],
): Promise<BuiltStatement[][]> {
  const membersOf = new Map(
    [...Map.groupBy(wanted, (w) => w.month)]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([month, of]) => [month, of.map((w) => w.memberId)]),
  );
  const runs: string[][] = [];
  for (const month of membersOf.keys()) {
    const run = runs.at(-1);
    const last = run?.at(-1);
    if (run && last && run.length < MONTHS_AT_ONCE && shiftMonth(last, 1) === month) {
      run.push(month);
    } else {
      runs.push([month]);
    }
  }
  const behind = await settlements(tx, l, [...new Set(wanted.map((w) => w.memberId))]);
  const out: BuiltStatement[][] = [];
  for (const run of runs) {
    const live = new Map(run.map((m) => [m, new Set(liveIn(l, m, membersOf.get(m) ?? []))]));
    const [first = '', last = first] = [run[0], run.at(-1)];
    const span = { from: monthSpan(first).from, to: monthSpan(last).to };
    const members = [...new Set([...live.values()].flatMap((of) => [...of]))];
    const rows = (await collectedRows(tx, l.scope, members, span)).filter((r) =>
      live.get(monthOf(r.day))?.has(r.memberId),
    );
    const priced = await pricedOf(tx, rows);
    const byMonth = Map.groupBy(rows, (r) => monthOf(r.day));
    for (const month of run) {
      out.push(
        monthFrom(l, month, membersOf.get(month) ?? [], {
          rows: byMonth.get(month) ?? [],
          priced,
          behind,
        }),
      );
    }
  }
  return out;
}
