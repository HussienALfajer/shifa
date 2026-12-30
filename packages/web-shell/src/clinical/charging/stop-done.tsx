// After a stop (slice B-02-08; design/screens/dental-plans/stop-done, stop-one-done): what was reduced, by
// which number, what is handed back now, and each invoice with what left it struck through.
import { Badge, Button, Callout, cn } from '@shifa/ui';
import { useState } from 'react';
import { dayIn, fullDate } from '../../appointments/time.ts';
import { useBillingContext } from '../../billing/data.ts';
import { STATE_TONE } from '../../billing/invoice/view.ts';
import type { Invoice } from '../../billing/invoice-data.ts';
import { useReceiptOnce } from '../../billing/print/receipt-once.tsx';
import { type ReceiptPrintWidth, useBillingPrint } from '../../billing/print/use-print.tsx';
import { INVOICE_STATE, useBillingText } from '../../billing/text.ts';
import { Line, Pairs, ROW, ROWS } from '../plans/ask.tsx';
import { type PlanWords, usePlanWords } from '../plans/place.ts';
import { type Booking, StopBooked } from '../plans/stop-booked.tsx';
import { Box, useArrival } from './box.tsx';
import { useInvoices } from './invoices.ts';
import { withTeeth } from './line-name.ts';
import type { MoneyPage } from './plan-money.tsx';
import { type Reduction, reducedOf } from './reduced.ts';
import type { Stopped } from './use-stop.ts';
import type { ChargingText } from './words.ts';

type Receipt = Stopped['receipts'][number];
interface Words {
  text: ChargingText;
  money: PlanWords['money'];
}
/** The cash of it, in what it is handed back in. */
export const handedBack = ({ lines }: Receipt) =>
  lines.flatMap((l) => (l.direction === 'out' && !l.credit ? [l.amount] : []));

export function GiveBack({
  receipt,
  width,
  words: { text, money },
}: {
  receipt: Receipt;
  width: ReceiptPrintWidth | null;
  words: Words;
}) {
  const { printFailed, print } = useReceiptOnce(receipt.id, width);
  const amount = handedBack(receipt).map(money).join('، ');
  return (
    <div className="flex flex-col gap-2">
      <Callout
        tone="warning"
        action={
          <Button
            size="sm"
            startIcon="printer"
            disabled={width === null}
            onClick={() => void print()}
          >
            {text('printReceipt')}
          </Button>
        }
      >
        <b>{text('giveBack', { amount })}</b>
      </Callout>
      {printFailed && <Callout tone="danger">{text('printLost')}</Callout>}
    </div>
  );
}

export function ReducedInvoice({
  invoice,
  latest,
  receipt,
  zone,
  words,
}: {
  invoice: Invoice;
  /** The one that was just made. */
  latest: Reduction;
  receipt: Receipt | undefined;
  zone: string;
  words: Words;
}) {
  const { text, money } = words;
  const plans = usePlanWords();
  const prints = useBillingPrint();
  const billing = useBillingText();
  const [busy, setBusy] = useState(false);
  const [isLost, setLost] = useState(false);
  const { number, issuedAt, planName, lines, due, totals, reductions } = invoice;
  const reduced = reducedOf(invoice);
  const { excess } = latest;
  const back = receipt === undefined ? [] : handedBack(receipt);
  const kept = receipt?.toCredit ?? null;
  // What reductions before this one gave back, or kept as credit: their receipts are in the drawer.
  const before = reductions.flatMap((r) => (r.id !== latest.id && r.excess ? [r.excess] : []));
  const print = async () => {
    setLost(false);
    setBusy(true);
    setLost(!(await prints.invoice(invoice.id, invoice.plan !== null)));
    setBusy(false);
  };
  return (
    <Box
      level={3}
      data-testid="reduced-invoice"
      title={text('invoiceOne', { number: number ?? '' })}
      end={
        // Of one with nothing left there is nothing to have paid.
        due.minor !== '0' && (
          <Badge tone={STATE_TONE[invoice.state]}>{billing(INVOICE_STATE[invoice.state])}</Badge>
        )
      }
    >
      <p className="m-0 text-caption leading-body text-text-muted">
        {[...(planName === null ? [] : [planName]), fullDate(dayIn(issuedAt ?? '', zone))].join(
          ' · ',
        )}
      </p>
      <ul className={ROWS}>
        {lines.map((line) => {
          const out = reduced.get(line.id);
          const isGone = out?.isWhole === true;
          return (
            <li key={line.id} className={ROW} data-gone={isGone ? 'true' : undefined}>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className={cn('font-semibold', isGone && 'text-text-muted line-through')}>
                  {withTeeth(plans, line)}
                </b>
                {out !== undefined && (
                  <span className="text-caption leading-body text-text-muted">
                    {text(isGone ? 'lineOut' : 'lineLess', out)}
                  </span>
                )}
              </span>
              <b
                className={cn(
                  'font-semibold tabular-nums',
                  isGone && 'text-text-muted line-through',
                )}
              >
                <bdi>{money(line.total)}</bdi>
              </b>
            </li>
          );
        })}
      </ul>
      <Pairs
        rows={[
          [text('totalIssued'), money(totals.total), false],
          ...reductions.map(
            (r) =>
              [
                text('reductionOn', { number: r.number, date: fullDate(dayIn(r.at, zone)) }),
                text('minus', { amount: money(r.total) }),
                false,
              ] as const,
          ),
          [text('totalNow'), money(due), true],
          [
            text('paidSum'),
            money({
              ...totals.paid,
              // What was handed back, or kept as credit, is of the invoice no more.
              minor: String(
                [...before, ...(excess ? [excess] : [])].reduce(
                  (n, e) => n + BigInt(e.amount.minor),
                  BigInt(totals.paid.minor),
                ),
              ),
            }),
            false,
          ],
          ...before.map(
            (e) =>
              [text(e.as === 'refund' ? 'refunded' : 'credited'), money(e.amount), false] as const,
          ),
          ...back.map((m) => [text('refunded'), money(m), false] as const),
          ...(excess?.as === 'credit'
            ? [[text('credited'), money(excess.amount), false] as const]
            : []),
          ...(kept !== null && excess?.as === 'refund' && BigInt(kept.minor) > 0n
            ? [[text('credited'), money(kept), false] as const]
            : []),
          ...(excess === null ? [[text('leftAfter'), money(totals.balance), false] as const] : []),
        ]}
      />
      <Line icon="info">
        {text('reductionWhy', { number: latest.number, reason: latest.reason })}
      </Line>
      {isLost && <Callout tone="danger">{text('printLost')}</Callout>}
      <Button
        className="self-start"
        startIcon="printer"
        loading={busy}
        onClick={() => void print()}
      >
        {text('printReduction')}
      </Button>
    </Box>
  );
}

export function StopDone({
  of: { plan, tenantId, zone, text, words },
  stopped: { reductions, receipts },
  cancelled,
  bookings,
  count,
  whole,
  onBack,
}: {
  of: MoneyPage;
  stopped: Stopped;
  /** What left and was on no invoice; empty: nothing. */
  cancelled: string;
  /** Made for what left; they stand. */
  bookings: readonly Booking[];
  count: number;
  whole: boolean;
  onBack: () => void;
}) {
  const top = useArrival<HTMLDivElement>();
  const { money } = words;
  const context = useBillingContext(tenantId, plan.branchId).data;
  const read = useInvoices(
    tenantId,
    reductions.map((r) => r.invoiceId),
    true,
  );
  const of = (r: Reduction) => read.invoices.find((i) => i.id === r.invoiceId);
  return (
    <div data-testid="stop-done" className="flex min-w-0 flex-col gap-4">
      <div ref={top} tabIndex={-1} role="status" className="scroll-mt-24 outline-none">
        <Callout
          tone="success"
          title={whole ? text('stoppedTitle') : text('removedTitle', { count })}
        >
          {[
            ...reductions.map((r) =>
              text('reducedText', {
                invoice: of(r)?.number ?? '',
                amount: money(r.total),
                number: r.number,
              }),
            ),
            ...(reductions.length === 0 ? [text('nothingCharged')] : []),
            ...(cancelled === '' ? [] : [text('cancelledText', { what: cancelled })]),
          ].join(' ')}
        </Callout>
      </div>
      <StopBooked isOver bookings={bookings} zone={zone} text={words.text} />
      {receipts
        .filter((r) => handedBack(r).length > 0)
        .map((receipt) => (
          <GiveBack
            key={receipt.id}
            receipt={receipt}
            width={context?.receiptWidth ?? null}
            words={{ text, money }}
          />
        ))}
      {read.isLost && (
        <Callout
          tone="danger"
          action={
            <Button size="sm" onClick={read.again}>
              {text('retry')}
            </Button>
          }
        >
          {text('planLost')}
        </Callout>
      )}
      {reductions.map((latest) => {
        const invoice = of(latest);
        // Read again after the reduction: one from before it says nothing of it.
        return invoice?.reductions.some((r) => r.id === latest.id) !== true ? null : (
          <ReducedInvoice
            key={latest.id}
            {...{ invoice, latest, zone }}
            receipt={receipts.find((r) => r.id === latest.excess?.receiptId)}
            words={{ text, money }}
          />
        );
      })}
      <Button className="self-start" onClick={onBack}>
        {text('backToPlan')}
      </Button>
    </div>
  );
}
