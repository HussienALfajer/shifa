// «حسم على…» (slice B-02-03; spec B-02a criterion 8; design/screens/dental-plans/discount, discount-limit):
// a share or an amount off one treatment or off a total, with what is left, before it is saved.
import { dec, minorFactor } from '@shifa/money';
import { Button, Callout, checkDecimal, DecimalField, SegmentedControl, Select } from '@shifa/ui';
import { useMemo, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useBillingContext } from '../../billing/data.ts';
import { formatMoney } from '../../billing/format.ts';
import { PCT_RULES } from '../../billing/percent.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../../billing/text.ts';
import { holds } from '../../patients/data.ts';
import { Ask, Pairs } from './ask.tsx';
import { weigh } from './discounts.ts';
import {
  type Currency,
  type Discount,
  discounted,
  editOf,
  nextOf,
  type Plan,
  type PlanItem,
  type Reason,
  totalDiscounted,
} from './draft.ts';
import { minorOf, type PlanWords, sumsOf } from './place.ts';
import { type Said, SaidCallout } from './said.tsx';
import type { PlansPage } from './use-plans.ts';

type Kind = Discount['kind'];
const REASONS = {
  humanitarian: 'invReasonHumanitarian',
  relative_or_staff: 'invReasonRelative',
  price_correction: 'invReasonCorrection',
  other: 'invReasonOther',
} as const satisfies Record<Reason, string>;

const typedOf = (d: Discount | undefined, currency: Currency) => {
  if (d === undefined) return '';
  return d.kind === 'percent'
    ? dec(d.value).toFixed()
    : formatMoney({ currency, minor: d.value }).replace(/,/g, '');
};

export function DiscountDialog({
  page,
  plan,
  item,
  words,
  tenantId,
  online,
  onClose,
}: {
  page: PlansPage;
  plan: Plan;
  /** Null: on a total. */
  item: PlanItem | null;
  words: PlanWords;
  tenantId: string;
  online: boolean;
  onClose: () => void;
}) {
  const { text, money, at, off } = words;
  const billing = useBillingText();
  const mayExceed = holds(useSignedIn(), 'billing.discount.above_limit');
  const limit = useBillingContext(tenantId, plan.branchId).data?.discountLimitPct ?? null;
  const edit = useMemo(() => editOf(plan), [plan]);
  const asked = (nextOf(plan) ?? plan).items.filter(
    (i) => i.state === 'draft' || i.state === 'offered',
  );
  const currencies = sumsOf(asked).map((s) => s.currency);
  const [currency, setCurrency] = useState<Currency>(
    item?.unitPrice?.currency ?? currencies[0] ?? 'USD',
  );
  const nowOn = (c: Currency): Discount | undefined =>
    item === null
      ? edit.totalDiscounts.find((d) => d.currency === c)
      : (item.discount ?? undefined);
  const now = nowOn(currency);
  const [kind, setKind] = useState<Kind>(now?.kind ?? 'percent');
  const [typed, setTyped] = useState(() => typedOf(now, currency));
  const [reason, setReason] = useState<Reason | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const rules = kind === 'percent' ? PCT_RULES : { scale: 2, min: '0' };
  const isNumber = typed !== '' && checkDecimal(typed, rules) === 'ok' && !dec(typed).isZero();
  const discount = useMemo<Discount | null>(() => {
    if (!isNumber) return null;
    const value =
      kind === 'percent'
        ? dec(typed).toFixed()
        : dec(typed).times(minorFactor(currency).toString()).toFixed(0);
    return { kind, value };
  }, [isNumber, kind, typed, currency]);
  const found = useMemo(
    () =>
      weigh(
        plan,
        edit.totalDiscounts,
        item === null ? { currency } : { item },
        discount ?? { kind: 'percent', value: '0' },
        limit,
      ),
    [plan, edit, item, currency, discount, limit],
  );
  const { before, amount, isOver, most } = found;
  const isTooBig = discount?.kind === 'amount' && BigInt(discount.value) > before;
  // What was allowed before may still cover it: then the server says, not this page.
  const isRefused = isOver && !mayExceed && (plan.draftOf ?? plan).discountReasonCode === null;
  const changed = () => {
    setSaid(null);
  };
  const say = (minor: bigint) => money(minorOf(currency, minor));

  const save = async (next: Discount | null) => {
    setSaid(null);
    const why = next !== null && isOver ? reason : null;
    const change =
      item === null
        ? totalDiscounted(edit, currency, next, why)
        : discounted(edit, item.id, next, why);
    const what = next === null ? {} : { amount: off(next, currency) };
    const did =
      item === null
        ? text(next === null ? 'didNoTotalDiscount' : 'didTotalDiscount', what)
        : text(next === null ? 'didNoDiscount' : 'didDiscount', {
            ...{ ...what, name: item.name, at: at(item) },
          });
    const end = await page.save(plan, change, did);
    if (end.kind === 'said') setSaid(end.said);
    else onClose();
  };
  return (
    <Ask
      title={
        item === null
          ? text('totalDiscount')
          : text('discountTitle', { name: item.name, at: at(item) })
      }
      about={item === null ? text('discountTotalText') : undefined}
      ok={text('saveDiscount')}
      off={
        !online ||
        discount === null ||
        isTooBig ||
        isRefused ||
        (isOver && mayExceed && reason === null)
      }
      busy={page.busy !== null}
      onOk={() => void save(discount)}
      onClose={onClose}
      text={text}
    >
      {item === null && currencies.length > 1 && (
        <SegmentedControl
          aria-label={text('discountWhich')}
          items={currencies.map((c) => ({
            value: c,
            label: text('discountWhichOf', { currency: billing(CURRENCY_SYMBOL[c]) }),
          }))}
          value={currency}
          onValueChange={(next) => {
            const to = next as Currency;
            changed();
            setCurrency(to);
            setKind(nowOn(to)?.kind ?? 'percent');
            setTyped(typedOf(nowOn(to), to));
          }}
        />
      )}
      <SegmentedControl
        aria-label={text('discountKind')}
        items={[
          { value: 'percent', label: text('discountKindPercent') },
          { value: 'amount', label: text('discountKindAmount') },
        ]}
        value={kind}
        onValueChange={(next) => {
          changed();
          setKind(next as Kind);
          setTyped('');
        }}
      />
      <DecimalField
        label={text('discount')}
        unit={kind === 'percent' ? '%' : billing(CURRENCY_SYMBOL[currency])}
        {...rules}
        value={typed}
        error={isTooBig ? text('discountTooBig') : undefined}
        onValueChange={(next) => {
          changed();
          setTyped(next);
        }}
      />
      <Pairs
        rows={[
          [text('before'), say(before)],
          [text('discount'), `− ${say(amount)}`],
          [text('after'), say(before - amount)],
        ]}
      />
      {isOver && limit !== null && mayExceed && (
        <>
          <Callout tone="warning" title={text('overTitle', { percent: dec(limit).toFixed() })}>
            {text('overText')}
          </Callout>
          <Select
            label={text('reason')}
            required
            items={Object.entries(REASONS).map(([value, key]) => ({ value, label: billing(key) }))}
            value={reason}
            onValueChange={(next) => {
              changed();
              setReason(next as Reason | null);
            }}
          />
        </>
      )}
      {isRefused && limit !== null && (
        <Callout tone="danger" title={text('overMineTitle', { percent: dec(limit).toFixed() })}>
          {text('overMineText', { amount: say(most ?? 0n) })}
        </Callout>
      )}
      {now !== undefined && (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          disabled={!online || page.busy !== null}
          onClick={() => void save(null)}
        >
          {text('removeDiscount')}
        </Button>
      )}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
