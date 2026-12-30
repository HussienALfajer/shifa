// The questions a row of «حسابات تحتاج مراجعة» is ended with (slice B-02-08; design/screens/dental-plans/
// review): why it is left as it is, what a reduction changes, and the price of what has none.
import { type Currency, minorToMajor } from '@shifa/money';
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
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { typedMinor } from '../../clinical/charging/agreement.ts';
import { useInvoices } from '../../clinical/charging/invoices.ts';
import type { ExcessAs } from '../../clinical/charging/use-stop.ts';
import { ONCE } from '../../clinical/chart/data.ts';
import { Ask, Line, Pairs } from '../../clinical/plans/ask.tsx';
import { treatmentsIn } from '../../clinical/plans/data.ts';
import { minorOf } from '../../clinical/plans/place.ts';
import { REASON_MAX } from '../../clinical/plans/reason.tsx';
import type { Said } from '../../clinical/plans/said.tsx';
import { useShell } from '../../providers.tsx';
import { billingKey } from '../data.ts';
import { useBranchServices } from '../invoice-data.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import type { Ending, ReviewRow } from './data.ts';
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
      off={!isReady || reason.trim() === '' || (excess > 0n && how === null)}
      busy={busy}
      text={plans.text}
      onClose={onClose}
      onOk={() => {
        onEnd({ how: 'reduce', reason: reason.trim(), excessAs: excess > 0n ? how : null });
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

interface Priced {
  readonly id: string;
  readonly name: string;
  readonly currency: Currency;
  readonly minor: bigint;
}
/** What the branch charges: the dental list for who opens it, else all that it charges. */
function usePriced(tenantId: string, branchId: string, opensDental: boolean) {
  const { shell } = useShell();
  const dental = useQuery({
    queryKey: [...billingKey(tenantId), 'reviews-priced', branchId],
    queryFn: async () => {
      const all = await treatmentsIn(shell.api, branchId);
      if (all === null) throw new Error('GET /clinical/dental-services failed');
      return all;
    },
    enabled: opensDental,
    ...ONCE,
  });
  const listed = useBranchServices(tenantId, branchId, !opensDental);
  const items: readonly Priced[] | undefined = opensDental
    ? dental.data?.flatMap(({ serviceId: id, name, price }) =>
        price ? [{ id, name, currency: price.currency, minor: BigInt(price.minor) }] : [],
      )
    : listed.data?.map(({ id, name, price: { currency, minor } }) => ({
        ...{ id, name, currency, minor: BigInt(minor) },
      }));
  const { isError, refetch } = opensDental ? dental : listed;
  return { items, isLost: isError && items === undefined, again: () => void refetch() };
}

export function PriceDialog({
  row,
  words,
  tenantId,
  busy,
  said,
  opensDental,
  onEnd,
  onClose,
}: DialogProps & { opensDental: boolean }): ReactNode {
  const { text, plans } = words;
  const billing = useBillingText();
  const { count, serviceId: own } = row.treatment;
  const { items, isLost, again } = usePriced(tenantId, row.branchId, opensDental);
  const [picked, setPicked] = useState<string | null>(own);
  const [typed, setTyped] = useState<string | null>(null);
  const chosen = items?.find((i) => i.id === picked);
  const list = chosen && chosen.minor * BigInt(count);
  const price = typed ?? (chosen && list !== undefined ? minorToMajor(chosen.currency, list) : '');
  const minor = chosen === undefined ? null : typedMinor(chosen.currency, price);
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
        onEnd({
          ...{ how: 'charge', serviceId: chosen.id },
          ...{ price: String(minor), currency: chosen.currency },
        });
      }}
    >
      {isLost && <Lost words={text('otherFailed')} retry={text('retry')} again={again} />}
      {items === undefined && !isLost && <Loading label={text('rvListLoading')} />}
      {items !== undefined && (
        <>
          <Combobox
            label={text('treatment')}
            emptyMessage={text(items.length === 0 ? 'rvNoTreatments' : 'otherNone')}
            value={chosen?.id ?? null}
            items={items.map((i) => ({
              ...{ value: i.id, label: i.name },
              description: plans.money(minorOf(i.currency, i.minor)),
            }))}
            onValueChange={(id) => {
              setPicked(id);
              setTyped(null);
            }}
          />
          <Line icon="info">{text('rvPriceFrom')}</Line>
          {chosen !== undefined && list !== undefined && (
            <DecimalField
              key={chosen.id}
              label={count > 1 ? text('rvPriceAll', { count }) : text('rvPrice')}
              unit={billing(CURRENCY_SYMBOL[chosen.currency])}
              scale={2}
              value={price}
              hint={text('rvListPrice', {
                amount: plans.money(minorOf(chosen.currency, list)),
              })}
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
