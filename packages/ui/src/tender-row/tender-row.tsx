// TenderRow «سطر القبض» (A-06-01), as the owner approved the sheet on 2026-12-11 ("Shifa Screens ·
// Clinic web", page "Proposals", A06SheetTenderRow): one currency in the payment dialog. The head
// (the currency, its receive rate or «عملة الفاتورة», the equivalent in the invoice currency), the
// amount field, a button per note (each adds that note) and «كاملًا» (the whole balance in this
// currency). States: empty, filled, blocked (no rate today: the field and notes stop and say
// why), another rate for this payment (accounts: the rate and a required reason; its limit in the
// hint) and transfer or wallet (a reference kept with the receipt, no cash rounding).
//
// Amounts are decimal major units for display; the screen converts them to minor units through
// `@shifa/money` before the preview or the save.
//
// Controlled or not (`value` with `onValueChange`, or `defaultValue`). The row computes nothing
// but the sum of the notes pressed: the dialog asks the server's preview for equivalents.
import { useState } from 'react';
import { Input } from '../input/input.tsx';
import { cn } from '../lib/cn.ts';
import { toWesternDigits } from '../lib/digits.ts';
import { NumberInput } from '../number-input/number-input.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { Select } from '../select/select.tsx';

/** Why this payment uses another rate (criterion 15). */
export type TenderOverrideReason = 'market_moved' | 'agreed' | 'other';

export interface TenderOverride {
  rate?: number | null | undefined;
  defaultRate?: number | null | undefined;
  onRateChange?: ((rate: number | null) => void) | undefined;
  /** «ل.س لكل دولار». */
  unit: string;
  /** How far from today's rate and the limit («أعلى من سعر اليوم بـ 0.86 بالمئة؛ الحد 3 بالمئة.»). */
  hint?: string | undefined;
  error?: string | undefined;
  /** The reason is required: say so here when it is missing. */
  reasonError?: string | undefined;
  reason?: TenderOverrideReason | null | undefined;
  defaultReason?: TenderOverrideReason | null | undefined;
  onReasonChange?: ((reason: TenderOverrideReason | null) => void) | undefined;
}

export interface TenderReference {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
}

export interface TenderRowProps {
  /** «دولار أمريكي». */
  name: string;
  /** The unit after the amount («دولار»). */
  symbol: string;
  /** «نقبض 145.25 ل.س لكل دولار», or «عملة الفاتورة». */
  rateText: string;
  value?: number | null | undefined;
  defaultValue?: number | null | undefined;
  onValueChange?: ((value: number | null) => void) | undefined;
  /** The smallest cash unit (1 for dollars, 10 for pounds; 0.25 for a transfer). */
  step?: number | undefined;
  /** The notes in use, smallest first; each press adds one. */
  notes?: readonly number[] | undefined;
  /** The whole balance in this currency: «كاملًا 16» sets the field to it. */
  full?: number | undefined;
  /** The amount in the invoice currency, from the server's preview («يعادل 1,452.50 ل.س»). */
  equivalent?: string | undefined;
  /** Cash in this currency stops, with the reason («موقوف: لا سعر لليوم.»); with `override` (accounts) the row stays open under the reason (criterion 7). */
  blocked?: string | undefined;
  /** Another rate for this payment (accounts only). */
  override?: TenderOverride | undefined;
  /** A transfer or wallet: the reference kept with the receipt. */
  reference?: TenderReference | undefined;
  error?: string | undefined;
  className?: string | undefined;
}

const WORDS = {
  rtl: {
    paid: (s: string) => `المقبوض ${s}`,
    notes: (n: string) => `فئات ${n}`,
    note: (v: string, s: string) => `أضف ${v} ${s}`,
    full: (v: string) => `كاملًا ${v}`,
    ref: 'رقم العملية أو اسم المحفظة',
    refHint: 'يُحفظ مع الإيصال، دون ربط بالمحفظة.',
    rate: 'سعر هذه الدفعة',
    reason: 'سبب السعر الآخر',
    reasons: {
      market_moved: 'سعر السوق تغيّر',
      agreed: 'سعر متفق عليه مع المريض',
      other: 'سبب آخر',
    },
    locale: 'ar-SY-u-nu-latn',
  },
  ltr: {
    paid: (s: string) => `Received ${s}`,
    notes: (n: string) => `${n} notes`,
    note: (v: string, s: string) => `Add ${v} ${s}`,
    full: (v: string) => `In full ${v}`,
    ref: 'Transaction number or wallet name',
    refHint: 'Kept with the receipt; not linked to the wallet.',
    rate: 'Rate for this payment',
    reason: 'Reason for another rate',
    reasons: {
      market_moved: 'Market rate changed',
      agreed: 'Rate agreed with the patient',
      other: 'Other reason',
    },
    locale: 'en-GB',
  },
} as const;

/** Adds without float noise at the cash unit (0.25 + 0.5). */
const add = (a: number, b: number) => Math.round((a + b) * 100) / 100;

export function TenderRow({
  name,
  symbol,
  rateText,
  value,
  defaultValue = null,
  onValueChange,
  step = 1,
  notes = [],
  full,
  equivalent,
  blocked,
  override,
  reference,
  error,
  className,
}: TenderRowProps) {
  const dir = useDirection();
  const words = WORDS[dir];
  const [own, setOwn] = useState<number | null>(defaultValue);
  const amount = value === undefined ? own : value;
  const set = (next: number | null) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };
  const fmt = (n: number) => toWesternDigits(n.toLocaleString(words.locale));
  // A blocked currency still takes another rate (criterion 7, gap 14): the row stays open.
  const isBlocked = blocked !== undefined && override === undefined;
  const filled = !isBlocked && amount !== null && amount > 0;
  const reasons = (['market_moved', 'agreed', 'other'] as const).map((r) => ({
    value: r,
    label: words.reasons[r],
  }));

  return (
    <div
      data-slot="tender-row"
      data-state={isBlocked ? 'blocked' : override ? 'override' : filled ? 'filled' : 'empty'}
      role="group"
      aria-label={name}
      className={cn(
        '@container flex min-w-0 flex-col gap-2 rounded-control border border-border-default bg-bg-surface px-4 py-3 font-ui text-text-default',
        'in-data-[density=compact]:px-3 in-data-[density=compact]:py-2',
        filled && 'border-brand-primary',
        override !== undefined && !isBlocked && 'border-status-warning-border',
        isBlocked && 'bg-bg-surface-raised',
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <strong className="text-data font-semibold">{name}</strong>
        <span className="text-caption text-text-muted">{rateText}</span>
        <span className="flex-1" />
        {equivalent !== undefined && !isBlocked && (
          <span data-slot="tender-equivalent" className="text-caption">
            {equivalent}
          </span>
        )}
      </div>
      {blocked !== undefined && (
        <span className="text-caption text-status-danger-fg">{blocked}</span>
      )}
      {!isBlocked && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <NumberInput
              label={words.paid(symbol)}
              unit={symbol}
              value={amount}
              onValueChange={set}
              min={0}
              step={step}
              steppers={false}
              error={error}
              className="max-w-(--shifa-width-60) min-w-0 flex-1 basis-(--shifa-width-37-5)"
            />
            {(notes.length > 0 || full !== undefined) && (
              <div
                role="group"
                aria-label={words.notes(name)}
                className="flex flex-1 flex-wrap gap-1"
              >
                {notes.map((n) => (
                  <NoteButton
                    key={n}
                    label={fmt(n)}
                    name={words.note(fmt(n), symbol)}
                    onPress={() => {
                      set(add(amount ?? 0, n));
                    }}
                  />
                ))}
                {full !== undefined && (
                  <NoteButton
                    full
                    label={words.full(fmt(full))}
                    onPress={() => {
                      set(full);
                    }}
                  />
                )}
              </div>
            )}
          </div>
          {reference !== undefined && (
            <Input
              label={words.ref}
              hint={words.refHint}
              dir="auto"
              {...(reference.value === undefined ? {} : { value: reference.value })}
              {...(reference.defaultValue === undefined
                ? {}
                : { defaultValue: reference.defaultValue })}
              {...(reference.onValueChange === undefined
                ? {}
                : { onValueChange: reference.onValueChange })}
            />
          )}
          {override !== undefined && (
            <div className="grid grid-cols-1 gap-3 border-t border-dashed border-status-warning-border pt-2 @md:grid-cols-2">
              <NumberInput
                label={words.rate}
                unit={override.unit}
                min={0}
                step={0.01}
                steppers={false}
                hint={override.hint}
                error={override.error}
                {...(override.rate === undefined ? {} : { value: override.rate })}
                {...(override.defaultRate === undefined
                  ? {}
                  : { defaultValue: override.defaultRate })}
                onValueChange={override.onRateChange}
              />
              <Select
                label={words.reason}
                required
                error={override.reasonError}
                items={reasons}
                {...(override.reason === undefined ? {} : { value: override.reason })}
                {...(override.defaultReason === undefined
                  ? {}
                  : { defaultValue: override.defaultReason })}
                onValueChange={(v) => override.onReasonChange?.(v as TenderOverrideReason | null)}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function NoteButton({
  label,
  name,
  full = false,
  onPress,
}: {
  label: string;
  name?: string;
  full?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      onClick={onPress}
      className={cn(
        'min-h-(--shifa-size-control-sm) min-w-(--shifa-size-control-sm) cursor-pointer rounded-control border border-border-default bg-bg-surface px-2 font-ui text-data text-text-default tabular-nums',
        'hover:bg-selection-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
        full && 'border-brand-primary font-medium text-brand-primary',
      )}
    >
      {label}
    </button>
  );
}
