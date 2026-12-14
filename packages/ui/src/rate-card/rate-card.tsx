// RateCard «أسعار اليوم» (A-06-01), as the owner approved the sheet on 2026-12-11 ("Shifa Screens ·
// Clinic web", page "Proposals", A06SheetRateCard): today's exchange rates per currency against the
// base. The card on «الحسابات»: the head (branch, base, time, a state badge, «تحويل سريع», the
// accounts' edit button), a message for an old rate, no rate today or offline, a tile per currency
// (the receive rate large «لكل دولار», receive and give when they differ, since when and by whom,
// a rate that starts later, «سعر الفرع» when the branch overrides), the quick converter
// (improvements 1, 2) and the footer (the cross rate and a note). The strip on «الدور اليوم» says
// the same in one line with «التفاصيل».
//
// It only shows and reports: the screen formats the numbers and computes the conversion. A state is
// a word with its colour, never colour alone; a rate that cannot be used today is struck through
// and the message says why.
import { useId, useState } from 'react';
import { Badge, type BadgeTone } from '../badge/badge.tsx';
import { Button } from '../button/button.tsx';
import { Callout, type CalloutTone } from '../callout/callout.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { NumberInput } from '../number-input/number-input.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { Select } from '../select/select.tsx';
import type {
  RateCardProps,
  RateCardRate,
  RateCardState,
  RateConvert,
  RateTileState,
} from './types.ts';
import { RATE_WORDS, type RateCardWords } from './words.ts';

export type {
  RateCardProps,
  RateCardRate,
  RateCardState,
  RateConvert,
  RateConvertResult,
  RateTileState,
} from './types.ts';

const BADGE: Record<RateCardState, BadgeTone> = {
  fresh: 'success',
  stale: 'warning',
  none: 'danger',
  offline: 'warning',
};
const NOTICE: Record<RateCardState, CalloutTone> = {
  fresh: 'info',
  stale: 'warning',
  none: 'danger',
  offline: 'info',
};
const EDGE: Record<RateCardState, string> = {
  fresh: '',
  stale: 'border-status-warning-border',
  none: 'border-status-danger-border',
  offline: 'border-status-warning-border',
};

/** A number set left to right inside the line, tabular. */
function Num({ children, className }: { children: string; className?: string }) {
  return (
    <b dir="ltr" className={cn('tabular-nums', className)}>
      {children}
    </b>
  );
}

const RANK: Record<RateTileState, number> = { fresh: 0, stale: 1, none: 2 };

/** A tile's number cannot be used today: marked so, or no rate today (OD-210). */
const unusableTile = (r: RateCardRate) => r.unusable === true || r.state === 'none';

/** The state the screen named, else the worst of the tiles' (OD-210), fresh when none is set. */
function cardState(state: RateCardState | undefined, rates: readonly RateCardRate[]) {
  if (state !== undefined) return state;
  return rates.reduce<RateTileState>((worst, r) => {
    const s = r.state ?? 'fresh';
    return RANK[s] > RANK[worst] ? s : worst;
  }, 'fresh');
}

export function RateCard(props: RateCardProps) {
  const state = cardState(props.state, props.rates);
  return props.variant === 'strip' ? (
    <RateStrip {...props} state={state} />
  ) : (
    <RateCardFull {...props} state={state} />
  );
}

function RateStrip({
  state = 'fresh',
  baseUnit,
  rates,
  stripMeta,
  onDetails,
  onManage,
  className,
}: RateCardProps) {
  const words = RATE_WORDS[useDirection()];
  const enter = state === 'none' && onManage !== undefined;
  return (
    <div
      data-slot="rate-strip"
      data-state={state}
      role="group"
      aria-label={words.title}
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control border border-border-default bg-bg-surface px-4 py-2 font-ui text-data text-text-default',
        'min-h-(--shifa-size-control-md) in-data-[density=compact]:px-3 in-data-[density=compact]:py-1',
        state === 'stale' || state === 'offline'
          ? 'border-status-warning-border bg-status-warning-bg'
          : state === 'none' && 'border-status-danger-border bg-status-danger-bg',
        className,
      )}
    >
      <span className="inline-flex items-center gap-2 font-semibold">
        <Icon name="clock" className="size-4" />
        {words.title}
      </span>
      <span className="text-text-muted">{words.stripPer(baseUnit)}</span>
      {rates.map((r) => (
        <span key={r.currency} className="inline-flex items-baseline gap-1">
          {unusableTile(r) ? (
            <s dir="ltr" className="text-text-muted tabular-nums">
              {r.receive}
            </s>
          ) : (
            <Num className="font-semibold">{r.receive}</Num>
          )}
          <span>{r.symbol}</span>
        </span>
      ))}
      {stripMeta !== undefined && <span className="text-caption text-text-muted">{stripMeta}</span>}
      <Badge tone={BADGE[state]}>{words.state[state]}</Badge>
      <span className="flex-1" />
      {enter ? (
        <Button variant="ghost" size="sm" onClick={onManage}>
          {words.enterToday}
        </Button>
      ) : (
        onDetails !== undefined && (
          <Button variant="ghost" size="sm" onClick={onDetails}>
            {words.details}
          </Button>
        )
      )}
    </div>
  );
}

function RateCardFull({
  state = 'fresh',
  branch,
  base,
  baseUnit,
  asOf,
  rates,
  notice,
  cross,
  footnote,
  onManage,
  convert,
  headingLevel = 2,
  className,
}: RateCardProps) {
  const words = RATE_WORDS[useDirection()];
  const Heading = `h${String(headingLevel)}` as 'h2' | 'h3' | 'h4';
  const [open, setOpen] = useState(convert?.defaultOpen === true);
  const panel = useId();
  const pad = 'px-5 in-data-[density=compact]:px-4';
  // No rate today: no converter (its toggle is hidden too).
  const showConvert = convert !== undefined && open && state !== 'none';
  return (
    <section
      data-slot="rate-card"
      data-state={state}
      aria-label={words.title}
      className={cn(
        '@container flex min-w-0 flex-col overflow-hidden rounded-surface border border-(--shifa-card-border) bg-(--shifa-card-bg) font-ui text-text-default shadow-card',
        EDGE[state],
        className,
      )}
    >
      <header
        className={cn(
          'flex flex-wrap items-center gap-x-3 gap-y-2 pt-4 pb-3 in-data-[density=compact]:pt-3 in-data-[density=compact]:pb-2',
          pad,
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Heading className="m-0 text-body font-semibold">{words.title}</Heading>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
            <span>{branch}</span>
            <span aria-hidden="true">·</span>
            <span>{words.base(base)}</span>
            <span aria-hidden="true">·</span>
            <span>{asOf}</span>
          </div>
        </div>
        <Badge tone={BADGE[state]}>{words.state[state]}</Badge>
        {convert !== undefined && state !== 'none' && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={open}
            aria-controls={panel}
            onClick={() => {
              setOpen((was) => !was);
            }}
          >
            {words.convert}
          </Button>
        )}
        {onManage !== undefined && (
          <Button
            variant={state === 'none' ? 'primary' : 'secondary'}
            size="sm"
            startIcon="pencil"
            onClick={onManage}
          >
            {state === 'none' ? words.enterToday : words.manage}
          </Button>
        )}
      </header>
      {notice !== undefined && (
        <div className={cn('pb-3', pad)}>
          <Callout tone={NOTICE[state]} title={notice.title}>
            {notice.text}
          </Callout>
        </div>
      )}
      <div className="grid border-t border-border-default @sm:auto-cols-fr @sm:grid-flow-col">
        {rates.map((r) => (
          <RateTile key={r.currency} rate={r} words={words} baseUnit={baseUnit} pad={pad} />
        ))}
      </div>
      {showConvert && <Converter id={panel} convert={convert} words={words} pad={pad} />}
      {(cross !== undefined || footnote !== undefined || showConvert) && (
        <footer
          className={cn(
            'flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-default bg-bg-surface-raised py-3 text-caption text-text-muted in-data-[density=compact]:py-2',
            pad,
          )}
        >
          {cross !== undefined && state !== 'none' && <span>{cross}</span>}
          <span className="flex-1" />
          <span>{showConvert ? (convert.footnote ?? footnote) : footnote}</span>
        </footer>
      )}
    </section>
  );
}

function RateTile({
  rate,
  words,
  baseUnit,
  pad,
}: {
  rate: RateCardRate;
  words: RateCardWords;
  baseUnit: string;
  pad: string;
}) {
  const off = unusableTile(rate);
  const tileState = rate.state ?? 'fresh';
  const split = !off && rate.receive !== rate.give;
  return (
    <div
      data-slot="rate-tile"
      data-currency={rate.currency}
      data-state={tileState}
      className={cn(
        'flex min-w-0 flex-col gap-2 border-t border-border-default py-4 first:border-t-0 in-data-[density=compact]:gap-1 in-data-[density=compact]:py-3',
        '@sm:border-t-0 @sm:border-s @sm:first:border-s-0',
        off && 'bg-bg-surface-raised',
        pad,
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-data font-medium">
        <span>{rate.name}</span>
        <span className="flex-1" />
        {tileState !== 'fresh' && <Badge tone={BADGE[tileState]}>{words.state[tileState]}</Badge>}
        {rate.branchRate === true && <Badge tone="brand">{words.branchRate}</Badge>}
        {rate.clinicRate !== undefined && (
          <span data-slot="rate-clinic" className="text-caption font-normal text-text-muted">
            {words.clinicRate} <Num className="font-semibold">{rate.clinicRate}</Num>
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-baseline gap-2">
        {off ? (
          <s
            dir="ltr"
            className="text-heading-md leading-tight font-bold text-text-muted tabular-nums"
          >
            {rate.receive}
          </s>
        ) : (
          <Num className="text-heading-md leading-tight font-bold">{rate.receive}</Num>
        )}
        <span className="text-data text-text-muted">
          {rate.symbol} {words.per(baseUnit)}
        </span>
      </div>
      {split ? (
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              [words.receive, rate.receive],
              [words.give, rate.give],
            ] as const
          ).map(([label, value]) => (
            <div
              key={label}
              className="flex flex-col rounded-input bg-bg-surface-raised px-2 py-1 text-caption text-text-muted"
            >
              <span>{label}</span>
              <Num className="text-data font-semibold text-text-default">{value}</Num>
            </div>
          ))}
        </div>
      ) : (
        !off && <span className="text-caption text-text-muted">{words.same}</span>
      )}
      <span className="text-caption text-text-muted">{rate.since}</span>
      {rate.next !== undefined && (
        <span className="rounded-input bg-status-info-bg px-2 py-1 text-caption text-status-info-fg">
          {rate.next}
        </span>
      )}
    </div>
  );
}

function Converter({
  id,
  convert,
  words,
  pad,
}: {
  id: string;
  convert: RateConvert;
  words: RateCardWords;
  pad: string;
}) {
  const [amount, setAmount] = useState<number | null>(convert.defaultAmount ?? null);
  const [currency, setCurrency] = useState(
    convert.defaultCurrency ?? convert.currencies[0]?.value ?? '',
  );
  const out = convert.result(amount, currency);
  return (
    <div
      id={id}
      role="group"
      aria-label={words.convert}
      data-slot="rate-convert"
      className={cn('flex flex-wrap items-end gap-3 border-t border-border-default pt-3 pb-4', pad)}
    >
      <NumberInput
        label={words.amount}
        value={amount}
        onValueChange={setAmount}
        min={0}
        className="flex-1 basis-(--shifa-width-37-5)"
      />
      <Select
        label={words.currency}
        items={convert.currencies}
        value={currency}
        onValueChange={(v) => {
          if (v !== null) setCurrency(v);
        }}
        className="flex-1 basis-(--shifa-width-37-5)"
      />
      <output
        aria-live="polite"
        className="flex grow-2 basis-(--shifa-width-60) flex-wrap gap-2 self-center"
      >
        {out.map((o) => (
          <span
            key={o.symbol}
            className="rounded-pill bg-selection-subtle px-3 py-1 text-data text-text-default"
          >
            ≈ <Num className="font-normal">{o.value}</Num> {o.symbol}
          </span>
        ))}
      </output>
    </div>
  );
}
