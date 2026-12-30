// The questions a row of «حسابات تحتاج مراجعة» is ended with (slice B-02-08; design/screens/dental-plans/
// review): why it is left as it is, what a reduction changes, and the price of what has none.
import { minorToMajor } from '@shifa/money';
import {
  Button,
  Callout,
  Combobox,
  DecimalField,
  Radio,
  RadioGroup,
  SkeletonGroup,
  SkeletonText,
  Textarea,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { typedMinor } from '../../clinical/charging/agreement.ts';
import { useInvoices } from '../../clinical/charging/invoices.ts';
import type { ExcessAs } from '../../clinical/charging/use-stop.ts';
import { Ask, Line, Pairs } from '../../clinical/plans/ask.tsx';
import { minorOf } from '../../clinical/plans/place.ts';
import { REASON_MAX } from '../../clinical/plans/reason.tsx';
import type { Said } from '../../clinical/plans/said.tsx';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { type Ending, type ReviewRow, usePrices } from './data.ts';
import { isWork, type ReviewWords, whatOf, whyOf } from './words.ts';

export interface DialogProps {
  row: ReviewRow;
  words: ReviewWords;
  tenantId: string;
  busy: boolean;
  /** Why the last press was not kept. */
  said: Said | null;
  onEnd: (how: Ending) => void;
  onClose: () => void;
}

const Refusal = ({ said }: { said: Said | null }) => (
  <div role="status" className="contents">
    {said !== null && (
      <Callout tone={said.tone} title={said.title}>
        {said.words}
      </Callout>
    )}
  </div>
);

function Why({
  value,
  onChange,
  words: { text },
}: {
  value: string;
  onChange: (next: string) => void;
  words: ReviewWords;
}) {
  return (
    <Textarea
      label={text('rvReason')}
      required
      dir="auto"
      maxLength={REASON_MAX}
      value={value}
      onValueChange={onChange}
    />
  );
}

export function LeaveDialog({ row, words, busy, said, onEnd, onClose }: DialogProps) {
  const { text, plans } = words;
  const [reason, setReason] = useState('');
  return (
    <Ask
      title={text(isWork(row) ? 'rvLeaveDone' : 'rvLeaveBill')}
      about={`${whatOf(words, row)}. ${whyOf(words, row)}`}
      ok={text('rvSave')}
      off={reason.trim() === ''}
      busy={busy}
      text={plans.text}
      onClose={onClose}
      onOk={() => {
        onEnd({ how: 'leave', reason: reason.trim() });
      }}
    >
      <Why value={reason} onChange={setReason} words={words} />
      <Refusal said={said} />
    </Ask>
  );
}

const Loading = ({ label }: { label: string }) => (
  <SkeletonGroup label={label}>
    <SkeletonText lines={3} />
  </SkeletonGroup>
);
const Lost = ({ words, retry, again }: { words: string; retry: string; again: () => void }) => (
  <Callout
    tone="danger"
    action={
      <Button size="sm" onClick={again}>
        {retry}
      </Button>
    }
  >
    {words}
  </Callout>
);

export function ReduceDialog({
  row,
  words,
  tenantId,
  busy,
  said,
  mayRefund,
  onEnd,
  onClose,
}: DialogProps & { mayRefund: boolean }) {
  const { text, plans } = words;
  const { money } = plans;
  const [reason, setReason] = useState('');
  const [as, setAs] = useState<{ excess: string; how: ExcessAs } | null>(null);
  const read = useInvoices(tenantId, row.invoice === null ? [] : [row.invoice.id], true);
  const [invoice] = read.invoices;
  const less = BigInt(row.amount?.minor ?? 0);
  const { currency } = row.amount ?? { currency: 'USD' as const };
  const due = invoice === undefined ? 0n : BigInt(invoice.due.minor);
  const paid = invoice === undefined ? 0n : BigInt(invoice.totals.paid.minor);
  const after = due - less;
  const excess = paid > after ? paid - after : 0n;
  // Chosen for another amount, it is asked again.
  const how = as?.excess === String(excess) ? as.how : null;
  const isReady = invoice !== undefined && row.amount !== undefined && row.amount !== null;
  const amount = money(minorOf(currency, less));
  return (
    <Ask
      title={text('rvReduceTitle', { number: row.invoice?.number ?? '' })}
      about={text('rvReduceAbout', { what: whatOf(words, row) })}
      ok={text('rvReduceNow', { amount })}
      danger
      off={!isReady || read.isStale || reason.trim() === '' || (excess > 0n && how === null)}
      busy={busy}
      text={plans.text}
      onClose={onClose}
      onOk={() => {
        onEnd({
          how: 'reduce',
          reason: reason.trim(),
          excessAs: excess > 0n ? how : null,
          excess: String(excess),
          units: row.treatment.count,
        });
      }}
    >
      {read.isReading && <Loading label={text('rvInvoiceLoading')} />}
      {read.isLost && (
        <Lost words={text('rvInvoiceLost')} retry={text('retry')} again={read.again} />
      )}
      {isReady && (
        <Pairs
          rows={[
            [text('totalNow'), money(minorOf(currency, due)), false],
            [text('reduction'), text('minus', { amount }), false],
            [text('totalAfter'), money(minorOf(currency, after)), true],
            [text('patientPaid'), money(minorOf(currency, paid)), false],
            excess > 0n
              ? [text('excess'), money(minorOf(currency, excess)), true]
              : [text('leftAfter'), money(minorOf(currency, after - paid)), true],
          ]}
        />
      )}
      {isReady && excess === 0n && invoice.plan !== null && after > paid && (
        <Line icon="info">{text('scheduleHow')}</Line>
      )}
      {isReady && excess > 0n && (
        <RadioGroup
          label={text('excessWhat')}
          value={how}
          onValueChange={(next) => {
            setAs({ excess: String(excess), how: next === 'refund' ? 'refund' : 'credit' });
          }}
        >
          <Radio
            value="refund"
            disabled={!mayRefund}
            description={text(mayRefund ? 'refundHow' : 'refundNot')}
          >
            {text('rvCashNow', { amount: money(minorOf(currency, excess)) })}
          </Radio>
          <Radio value="credit" description={text('keepHow')}>
            {text('keepCredit')}
          </Radio>
        </RadioGroup>
      )}
      <Why value={reason} onChange={setReason} words={words} />
      <Refusal said={said} />
    </Ask>
  );
}

export function PriceDialog({
  row,
  words,
  tenantId,
  busy,
  said,
  onEnd,
  onClose,
}: DialogProps): ReactNode {
  const { text, plans } = words;
  const billing = useBillingText();
  const { items, isLost, again } = usePrices(tenantId, row.id);
  const [picked, setPicked] = useState<string | null>(row.treatment.serviceId);
  const [typed, setTyped] = useState<string | null>(null);
  const chosen = items?.find((i) => i.serviceId === picked);
  const { amount, count } = chosen ?? { amount: undefined, count: 1 };
  const price = typed ?? (amount ? minorToMajor(amount.currency, BigInt(amount.minor)) : '');
  const minor = amount === undefined ? null : typedMinor(amount.currency, price);
  return (
    <Ask
      title={text('rvPriceTitle', { what: whatOf(words, row) })}
      about={text('rvPriceAbout')}
      ok={text('addIt')}
      off={chosen === undefined || minor === null || minor <= 0n}
      busy={busy}
      text={plans.text}
      onClose={onClose}
      onOk={() => {
        if (chosen === undefined || minor === null) return;
        const { serviceId, amount: of } = chosen;
        const { count: units } = row.treatment;
        onEnd({ how: 'charge', serviceId, price: String(minor), currency: of.currency, units });
      }}
    >
      {isLost && <Lost words={text('otherFailed')} retry={text('retry')} again={again} />}
      {items === undefined && !isLost && <Loading label={text('rvListLoading')} />}
      {items !== undefined && (
        <>
          <Combobox
            label={text('treatment')}
            emptyMessage={text(items.length === 0 ? 'rvNoTreatments' : 'otherNone')}
            value={chosen?.serviceId ?? null}
            items={items.map((i) => ({
              ...{ value: i.serviceId, label: i.name },
              description: plans.money(i.amount),
            }))}
            onValueChange={(id) => {
              setPicked(id);
              setTyped(null);
            }}
          />
          <Line icon="info">{text('rvPriceFrom')}</Line>
          {amount !== undefined && (
            <DecimalField
              key={picked}
              label={count > 1 ? text('rvPriceAll', { count }) : text('rvPrice')}
              unit={billing(CURRENCY_SYMBOL[amount.currency])}
              scale={2}
              value={price}
              hint={text('rvListPrice', { amount: plans.money(amount) })}
              onValueChange={(next) => {
                if (next !== price) setTyped(next);
              }}
            />
          )}
        </>
      )}
      <Refusal said={said} />
    </Ask>
  );
}
