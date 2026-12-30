// A row of «حسابات تحتاج مراجعة» in words (slice B-02-08; design/screens/dental-plans/review): what the
// treatment is, why it waits, and why an end of it was not kept.
import { fullDate } from '../../appointments/time.ts';
import { withTeeth } from '../../clinical/charging/line-name.ts';
import type { NotDone } from '../../clinical/charging/refused.ts';
import { chargingRefused } from '../../clinical/charging/refused.ts';
import type { ChargingText } from '../../clinical/charging/words.ts';
import type { PlanWords } from '../../clinical/plans/place.ts';
import type { Said } from '../../clinical/plans/said.tsx';
import type { ReviewRow } from './data.ts';

export interface ReviewWords {
  readonly text: ChargingText;
  readonly plans: PlanWords;
}

export const isWork = ({ cause }: ReviewRow): boolean =>
  cause === 'not_charged' || cause === 'no_price';
/** Done, and no price is known for it now, whatever it waited for at first. */
export const needsPrice = (row: ReviewRow): boolean => isWork(row) && !row.amount;
export const causeOf = (row: ReviewRow): ReviewRow['cause'] =>
  isWork(row) ? (needsPrice(row) ? 'no_price' : 'not_charged') : row.cause;

/** «تاج زيركون، 46». */
export function whatOf({ text, plans }: ReviewWords, { treatment }: ReviewRow): string {
  const { teeth } = treatment;
  return withTeeth(plans, { name: treatment.name ?? text('rvWork'), teeth });
}

export function whyOf({ text, plans }: ReviewWords, row: ReviewRow): string {
  const { day, invoice, amount } = row;
  const cause = causeOf(row);
  const said = { date: fullDate(day), number: invoice?.number ?? '' };
  if (cause === 'not_charged' || cause === 'no_price') return text(`rvWhy_${cause}`, said);
  return amount
    ? text(`rvWhyAmount_${cause}`, { ...said, amount: plans.money(amount) })
    : text(`rvWhy_${cause}`, said);
}

/** Why it still waits; what a stop is refused for is said as a stop says it. */
export function reviewRefused({ text, plans }: ReviewWords, result: NotDone): Said {
  if (result.kind === 'refused') {
    const { code, reasons, error } = result;
    if (code === 'stale') return { tone: 'warning', words: text('rvStale') };
    if (code === 'discount_above_limit')
      return { tone: 'danger', words: text('rvLimit', { percent: error.limitPct ?? '' }) };
    if (reasons.includes('no_price')) return { tone: 'warning', words: text('rvNotListed') };
  }
  return chargingRefused(text, plans, result);
}
