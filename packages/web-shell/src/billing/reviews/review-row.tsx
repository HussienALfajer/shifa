// One treatment of «حسابات تحتاج مراجعة» (slice B-02-08; design/screens/dental-plans/review, review-desk):
// what it is, why it waits, whose it is, and the two ways it ends.
import { Badge, Button } from '@shifa/ui';
import type { ReviewRow } from './data.ts';
import { causeOf, needsPrice, type ReviewWords, whatOf, whyOf } from './words.ts';

export type Act = 'charge' | 'price' | 'reduce' | 'leave';

export function Row({
  row,
  branch,
  words,
  isLocked,
  isBusy,
  onAct,
}: {
  row: ReviewRow;
  /** Where the list is of several; else empty. */
  branch: string;
  words: ReviewWords;
  /** Without a connection, or while another ends. */
  isLocked: boolean;
  isBusy: boolean;
  onAct: (act: Act) => void;
}) {
  const { text, plans } = words;
  const { patient, treatment, allowed, amount } = row;
  const what = whatOf(words, row);
  const cause = causeOf(row);
  const onBill = cause === 'not_done' || cause === 'impossible';
  const first: readonly [Act, string] | null = allowed.includes('charge')
    ? needsPrice(row)
      ? ['price', text('rvSetPrice')]
      : ['charge', text('addAmount', { amount: amount ? plans.money(amount) : '' })]
    : allowed.includes('reduce')
      ? [
          'reduce',
          amount ? text('rvReduce', { amount: plans.money(amount) }) : text('rvReduceBare'),
        ]
      : null;
  const facts = [
    patient.name ?? text('rvNameHidden'),
    text('rvFile', { number: String(patient.fileNumber) }),
    ...(treatment.planName === null ? [] : [text('rvPlan', { plan: treatment.planName })]),
    ...(treatment.doctorName === null || onBill
      ? []
      : [text('rvDoneBy', { doctor: treatment.doctorName })]),
    ...(branch === '' ? [] : [branch]),
  ];
  return (
    <li
      data-testid="review-row"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3 max-md:flex-col max-md:items-stretch"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="m-0 min-w-0 break-words text-body leading-body font-semibold">{what}</h2>
          {treatment.count > 1 && <Badge>{text('units', { count: treatment.count })}</Badge>}
          <Badge tone="warning">{text(`rv_${cause}`)}</Badge>
        </div>
        <p className="m-0 text-body leading-body">{whyOf(words, row)}</p>
        <p className="m-0 text-caption leading-body text-text-muted">{facts.join(' · ')}</p>
      </div>
      {allowed.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 max-md:justify-end">
          {first !== null && (
            <Button
              variant="primary"
              size="sm"
              disabled={isLocked}
              loading={isBusy}
              aria-label={text('rvOf', { act: first[1], what })}
              onClick={() => {
                onAct(first[0]);
              }}
            >
              {first[1]}
            </Button>
          )}
          {onBill && first === null && (
            <span className="text-caption leading-body text-text-muted">
              {text('rvWhoReduces')}
            </span>
          )}
          {allowed.includes('leave') && (
            <Button
              size="sm"
              disabled={isLocked}
              aria-label={text('rvOf', {
                act: text(onBill ? 'rvLeaveBill' : 'rvLeaveDone'),
                what,
              })}
              onClick={() => {
                onAct('leave');
              }}
            >
              {text(onBill ? 'rvLeaveBill' : 'rvLeaveDone')}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
