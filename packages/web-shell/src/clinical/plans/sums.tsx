// What a plan comes to (slice B-02-03; design/screens/dental-plans/draft, accepted): one total for each
// currency and never one of two, as the server works them out; and what it is worth today, only to know.
import { cn } from '@shifa/ui';
import { useState } from 'react';
import { useRatesNow } from '../../billing/data.ts';
import { convertAll, formatMoney, timeIn } from '../../billing/format.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../../billing/text.ts';
import type { Plan } from './draft.ts';
import { minorOf, type PlanWords, SUM_ORDER, type Sum } from './place.ts';

type Totals = NonNullable<Plan['totals']>;

function Amounts({
  rows,
  isBig,
}: {
  rows: readonly { name: string; amount: string; about: string | null }[];
  isBig: boolean;
}) {
  return (
    <dl className="m-0 flex flex-col gap-3">
      {rows.map(({ name, amount, about }) => (
        <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-3">
          <dt className="text-caption leading-body text-text-muted">{name}</dt>
          <dd className="m-0 flex flex-col items-end text-end tabular-nums">
            <b className={cn('font-bold', isBig && 'text-heading-md leading-heading')}>
              <bdi>{amount}</bdi>
            </b>
            {about !== null && (
              <small className="text-caption leading-body text-text-muted">{about}</small>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Sums({
  sums,
  words: { text, money },
  isBig = true,
}: {
  sums: readonly Sum[];
  words: PlanWords;
  isBig?: boolean;
}) {
  return (
    <Amounts
      isBig={isBig}
      rows={sums.map(({ currency, before, net }) => ({
        name: text(`in_${currency}`),
        amount: money(minorOf(currency, net)),
        about:
          before > net
            ? text('afterDiscount', { amount: money(minorOf(currency, before - net)) })
            : null,
      }))}
    />
  );
}

/** Once the patient accepted something: what they accepted, and what still waits for them. */
export function PlanTotals({
  totals,
  isEditing,
  words,
}: {
  totals: Totals;
  /** What is not accepted was not offered yet. */
  isEditing: boolean;
  words: PlanWords;
}) {
  const { text, money } = words;
  const inOrder = SUM_ORDER.flatMap((c) => totals.filter((t) => t.currency === c));
  if (!inOrder.some((t) => t.accepted.minor !== '0'))
    return (
      <Sums
        words={words}
        sums={inOrder.map(({ currency, before, net }) => ({
          ...{ currency, before: BigInt(before.minor), net: BigInt(net.minor) },
        }))}
      />
    );
  return (
    <Amounts
      isBig
      rows={inOrder.map(({ currency, net, accepted }) => {
        const waits = BigInt(net.minor) - BigInt(accepted.minor);
        return {
          name: text('acceptedIn', { currency: text(`in_${currency}`) }),
          amount: money(accepted),
          about:
            waits > 0n
              ? text(isEditing ? 'inNewOffer' : 'stillWaits', {
                  amount: money(minorOf(currency, waits)),
                })
              : null,
        };
      })}
    />
  );
}

interface OfPlan {
  totals: Totals;
  tenantId: string;
  branchId: string;
  /** The branch's. */
  zone: string;
  words: PlanWords;
}
function Rates({ totals, tenantId, branchId, zone, words: { text, money } }: OfPlan) {
  const billing = useBillingText();
  const { data, isError } = useRatesNow(tenantId, branchId);
  if (isError) return <p className="m-0 pt-1 text-text-muted">{billing('ratesFailedTitle')}</p>;
  if (data === undefined) return null;
  const rows = totals.flatMap(({ currency, net }) => {
    const others = convertAll(data, formatMoney(net), currency);
    if (net.minor === '0' || others.length === 0) return [];
    const same = others.map((o) => `${o.value} ${billing(CURRENCY_SYMBOL[o.currency])}`);
    return [{ currency, line: [money(net), ...same].join(' = ') }];
  });
  const at = data.rates
    .flatMap((r) => r.current?.effectiveAt ?? [])
    .toSorted()
    .at(-1);
  return (
    <div className="flex flex-col gap-1 pt-1 text-text-muted tabular-nums">
      {rows.map(({ currency, line }) => (
        <bdi key={currency}>{line}</bdi>
      ))}
      <span>
        {at === undefined || rows.length === 0
          ? billing('invNoRateTitle')
          : text('worthNote', { time: timeIn(at, zone) })}
      </span>
    </div>
  );
}

/** Closed until it is asked for: the rates are read then. */
export function Worth(props: OfPlan) {
  const [isOpen, setOpen] = useState(false);
  return (
    <details
      className="text-caption leading-body"
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
      }}
    >
      <summary className="cursor-pointer list-inside py-2">
        {props.words.text('worthTitle')}
      </summary>
      {isOpen && <Rates {...props} />}
    </details>
  );
}
