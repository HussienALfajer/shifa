// The pure rules of exchange rates (spec A-06 criteria 5–8, 34, 50; slice A-06-03), with no
// database and no clock of their own, so every rule is unit-tested:
// * the rate in force is the latest whose effective time is not in the future (a tie goes to the
//   later entry); a branch's rate is over the clinic's until a row ends it;
// * its state: `none_today` when there is none since the branch day began (the old one is kept
//   beside it), `stale` older than the clinic's hours, otherwise `fresh`; a rate later today is
//   `next` and is not used before its time;
// * entry guards: none for a scope's first rate; a value about ×100 or ÷100 of the previous one is
//   refused (`old_pound`, the old Syrian pound; never overridable); a change over the confirmation
//   limit asks for confirming; the change is a signed percentage to two places;
// * an override is within the clinic's maximum of the rate in force, or of the last rate before
//   today when there is none today (contract row «الدفع» override).
import { RATE_RULES } from '@shifa/contracts';
import { type Currency, Decimal, dec } from '@shifa/money';

export interface RateRow {
  id: string;
  currency: Currency;
  /** Null for a clinic rate. */
  branchId: string | null;
  /** Null on a row that ends a branch rate. */
  receive: string | null;
  give: string | null;
  effectiveAt: Date;
  createdAt: Date;
  endsBranchOverride: boolean;
}

export type RateStateName = 'fresh' | 'stale' | 'none_today';

export interface Chosen<T extends RateRow> {
  state: RateStateName;
  current: T | null;
  clinicRate: T | null;
  lastRateBeforeToday: T | null;
  next: T | null;
}

const HOUR_MS = 3_600_000;

/** `a` comes after `b`: later effective time, then later entry. */
function after(a: RateRow, b: RateRow): boolean {
  const byTime = a.effectiveAt.getTime() - b.effectiveAt.getTime();
  if (byTime !== 0) return byTime > 0;
  return a.createdAt.getTime() >= b.createdAt.getTime();
}

/**
 * The latest of `rows` in force at `now`, or null. Rows come in entry order, so of two with the
 * same effective time and entry instant the later in the list wins.
 */
export function latestAt<T extends RateRow>(rows: readonly T[], now: Date): T | null {
  let best: T | null = null;
  for (const row of rows) {
    if (row.effectiveAt.getTime() > now.getTime()) continue;
    if (best === null || after(row, best)) best = row;
  }
  return best;
}

/** The latest of `rows` by effective time and entry, future ones included. */
export function latestOf<T extends RateRow>(rows: readonly T[]): T | null {
  let best: T | null = null;
  for (const row of rows) if (best === null || after(row, best)) best = row;
  return best;
}

export interface ChooseInput {
  currency: Currency;
  branchId: string;
  now: Date;
  /** The instant the branch day began, in the branch's zone. */
  dayStart: Date;
  staleHours: number;
}

/** The rate in force for one currency in one branch, its state and the next rate today. */
export function chooseRate<T extends RateRow>(rows: readonly T[], input: ChooseInput): Chosen<T> {
  const mine = rows.filter((r) => r.currency === input.currency);
  const clinic = mine.filter((r) => r.branchId === null);
  const branch = mine.filter((r) => r.branchId === input.branchId);
  const ownRate = latestAt(branch, input.now);
  const clinicNow = latestAt(clinic, input.now);
  const branchInForce = ownRate !== null && !ownRate.endsBranchOverride;
  const inForce = branchInForce ? ownRate : clinicNow;
  // While the branch's own rate is in force, a later clinic rate does not apply there.
  const next =
    [...(branchInForce ? [] : clinic), ...branch]
      .filter((r) => !r.endsBranchOverride && r.effectiveAt.getTime() > input.now.getTime())
      .sort((a, b) => (after(a, b) ? 1 : -1))[0] ?? null;
  const base = { clinicRate: branchInForce ? clinicNow : null, next };
  if (inForce === null) {
    return { ...base, state: 'none_today', current: null, lastRateBeforeToday: null };
  }
  if (inForce.effectiveAt.getTime() < input.dayStart.getTime()) {
    return { ...base, state: 'none_today', current: null, lastRateBeforeToday: inForce };
  }
  const age = input.now.getTime() - inForce.effectiveAt.getTime();
  const state = age > input.staleHours * HOUR_MS ? 'stale' : 'fresh';
  return { ...base, state, current: inForce, lastRateBeforeToday: null };
}

export interface EntryInput {
  /** The scope's previous rate; null for its first. */
  previous: { receive: string; give: string } | null;
  receive: string;
  give: string;
  /** The clinic's confirmation limit, a percentage string. */
  confirmPct: string;
  confirmed: boolean;
}

export interface EntryVerdict {
  verdict: 'ok' | 'old_pound' | 'large_change';
  changePct: string | null;
}

/** `ratio` is about ×100 or ÷100 (at least ×50 or at most ÷50). */
function oldPound(ratio: Decimal): boolean {
  return (
    ratio.greaterThanOrEqualTo(RATE_RULES.oldPoundRatio) ||
    ratio.lessThanOrEqualTo(new Decimal(1).dividedBy(RATE_RULES.oldPoundRatio))
  );
}

/** The change of `value` from `from`, as a signed percentage to two places. */
export function changePctOf(from: string, value: string): string {
  return dec(value)
    .dividedBy(dec(from))
    .minus(1)
    .times(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN)
    .toFixed(2);
}

/**
 * Either side moved more than the confirmation limit from the previous rate (a give side cut far
 * below receive would pay patients' change short, so it is confirmed too).
 */
export function overLimit(
  previous: { receive: string; give: string },
  pair: { receive: string; give: string },
  confirmPct: string,
): boolean {
  const moved = (from: string, to: string) =>
    dec(to).dividedBy(dec(from)).minus(1).times(100).abs().greaterThan(dec(confirmPct));
  return moved(previous.receive, pair.receive) || moved(previous.give, pair.give);
}

/** The entry guards of criterion 7 and gap 44; `changePct` is the receive side's. */
export function checkEntry(input: EntryInput): EntryVerdict {
  const { previous } = input;
  if (previous === null) return { verdict: 'ok', changePct: null };
  const receiveRatio = dec(input.receive).dividedBy(dec(previous.receive));
  const giveRatio = dec(input.give).dividedBy(dec(previous.give));
  const changePct = changePctOf(previous.receive, input.receive);
  if (oldPound(receiveRatio) || oldPound(giveRatio)) return { verdict: 'old_pound', changePct };
  if (overLimit(previous, input, input.confirmPct) && !input.confirmed) {
    return { verdict: 'large_change', changePct };
  }
  return { verdict: 'ok', changePct };
}

/**
 * Whether `rate` (a receive-side rate for one payment) is within `maxPct` of the reference: the
 * rate in force, or the last rate before today when there is none today; no reference, no
 * override.
 */
export function overrideVerdict(
  chosen: Pick<Chosen<RateRow>, 'current' | 'lastRateBeforeToday'>,
  rate: string,
  maxPct: string,
): { ok: boolean; reference: string | null } {
  const reference = chosen.current?.receive ?? chosen.lastRateBeforeToday?.receive ?? null;
  if (reference === null) return { ok: false, reference: null };
  const deviation = dec(rate).dividedBy(dec(reference)).minus(1).times(100).abs();
  return { ok: deviation.lessThanOrEqualTo(dec(maxPct)), reference };
}
