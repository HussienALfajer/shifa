// «العملة والخصم» in the invoice drawer (slice A-06-11a; drawing `A06Invoice`; criteria 12, 37,
// 38; gaps 10, 12): the invoice's currency with «تغيير العملة» while nothing was paid or deposited
// (every line reconverted at the receive rate now), the reason it is locked, and the invoice's
// discount (an amount or a percentage). Above the clinic's limit a member without
// `billing.discount.above_limit` sees why and the issue buttons stop; with it a reason is required
// from the short list, so the audit row carries a code (criterion 33).
import { type Currency, dec, isCurrency, parseMinor } from '@shifa/money';
import {
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  NumberInput,
  SegmentedControl,
  Select,
} from '@shifa/ui';
import { useState } from 'react';
import type { DiscountReasonCode, Invoice } from '../invoice-data.ts';
import { minorOf } from '../pay/amounts.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import type { InvoiceEditor, Problem } from './use-editor.ts';
import { amountText } from './view.ts';

const REASONS: readonly DiscountReasonCode[] = [
  'humanitarian',
  'relative_or_staff',
  'price_correction',
  'other',
];
const REASON_WORD = {
  humanitarian: 'invReasonHumanitarian',
  relative_or_staff: 'invReasonRelative',
  price_correction: 'invReasonCorrection',
  other: 'invReasonOther',
} as const;

/** What `minor` (or `pct`) of `subtotal` is as a percentage, two places. */
export function percentText(subtotal: string, minor: bigint): string {
  const total = parseMinor(subtotal);
  if (total === 0n) return '0';
  return dec(minor).times(100).dividedBy(dec(total)).toDecimalPlaces(2).toString();
}

export function CurrencyAndDiscount({
  inv,
  enabled,
  editor,
  editable,
  aboveLimit,
  limitPct,
}: {
  inv: Invoice;
  /** The branch's enabled currencies. */
  enabled: readonly string[];
  editor: InvoiceEditor;
  editable: boolean;
  /** `billing.discount.above_limit`. */
  aboveLimit: boolean;
  /** The clinic's limit («10»). */
  limitPct: string;
}) {
  const text = useBillingText();
  const saved = inv.discount;
  const [open, setOpen] = useState(saved !== null);
  const [kind, setKind] = useState<'amount' | 'percent'>(saved?.kind ?? 'amount');
  const [value, setValue] = useState<number | null>(null);
  const [reason, setReason] = useState<DiscountReasonCode | null>(inv.discountReasonCode);
  const others = enabled.filter((c): c is Currency => isCurrency(c) && c !== inv.currency);
  const canChange =
    editable &&
    !inv.currencyLocked &&
    others.length > 0 &&
    // A treatment is charged in the currency it was priced in.
    inv.lines.every((l) => l.treatment === null);

  const typedMinor = kind === 'amount' ? minorOf(inv.currency, value) : null;
  const typedPct =
    kind === 'percent' && value !== null && value > 0
      ? value.toFixed(2)
      : typedMinor !== null
        ? percentText(inv.totals.subtotal.minor, typedMinor)
        : null;
  const over = typedPct !== null && dec(typedPct).greaterThan(dec(limitPct));
  const refused = editor.problem?.kind === 'aboveLimit';
  // Said of the discount that was sent, until another is typed.
  const [sent, setSent] = useState<string | null>(null);
  const typed = `${kind} ${String(value)}`;
  const tooLarge =
    editor.problem?.kind === 'discountTooLarge' && editor.problem.atField && sent === typed;
  // As in `lines.tsx`: one edit at a time, or the second meets a false «stale».
  const busy = editor.busy !== null;
  const lockText = lockWords(inv, editable);

  const apply = () => {
    const discount =
      typedMinor !== null
        ? { kind: 'amount' as const, value: typedMinor.toString() }
        : kind === 'percent' && typedPct !== null
          ? { kind: 'percent' as const, value: typedPct }
          : null;
    setSent(typed);
    void editor.save({ discount, reasonCode: over ? reason : null });
  };

  return (
    <section aria-labelledby="inv-currency" className="flex flex-col gap-3">
      <h3 id="inv-currency" className="m-0 text-body font-semibold">
        {text('invCurrencyAndDiscount')}
      </h3>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-data">
          {text('invCurrencyIs', { currency: text(CURRENCY_NAME[inv.currency]) })}
        </span>
        <span className="flex-1" />
        {canChange && (
          <Menu
            onAction={(c) => {
              if (isCurrency(c)) void editor.currency(c);
            }}
          >
            <MenuTrigger variant="ghost" size="sm" disabled={busy}>
              {text('invChangeCurrency')}
            </MenuTrigger>
            <MenuContent title={text('invChangeCurrency')} closeLabel={text('invClose')}>
              {others.map((c) => (
                <MenuItem key={c} value={c}>
                  {text(CURRENCY_NAME[c])}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        )}
      </div>
      {lockText !== null && <span className="text-caption text-text-muted">{text(lockText)}</span>}
      {editable && !open && (
        <div>
          <Button
            variant="ghost"
            size="sm"
            startIcon="plus"
            disabled={busy}
            onClick={() => {
              setOpen(true);
            }}
          >
            {text('invDiscountAdd')}
          </Button>
        </div>
      )}
      {saved !== null && (!editable || !open) && (
        <span className="text-data">
          {text('invDiscountSaved', { amount: amountText(text, saved.amount) })}
        </span>
      )}
      {editable && open && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <SegmentedControl
              aria-label={text('invDiscountKind')}
              items={[
                { value: 'amount', label: text('invDiscountAmount') },
                { value: 'percent', label: text('invDiscountPercent') },
              ]}
              value={kind}
              onValueChange={(v) => {
                setKind(v === 'percent' ? 'percent' : 'amount');
              }}
            />
            <NumberInput
              label={text('invDiscountLabel')}
              unit={
                kind === 'percent' ? text('invPercentUnit') : text(CURRENCY_SYMBOL[inv.currency])
              }
              min={0}
              steppers={false}
              value={value}
              onValueChange={setValue}
              hint={
                typedPct === null || refused || tooLarge
                  ? undefined
                  : over
                    ? text('invDiscountOverHint', { limit: limitPct })
                    : text('invDiscountWithin', { pct: typedPct, limit: limitPct })
              }
              error={
                tooLarge
                  ? text('invDiscountAboveTotal')
                  : refused || (over && !aboveLimit)
                    ? text('invDiscountAboveLimit', { limit: limitPct })
                    : undefined
              }
            />
          </div>
          {over && aboveLimit && (
            <Select
              label={text('invDiscountReason')}
              required
              items={REASONS.map((r) => ({ value: r, label: text(REASON_WORD[r]) }))}
              value={reason}
              onValueChange={(v) => {
                setReason(v as DiscountReasonCode | null);
              }}
              error={
                editor.problem?.kind === 'reasonRequired'
                  ? text('invDiscountReasonNeeded')
                  : undefined
              }
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busy || typedPct === null || (over && aboveLimit && reason === null)}
              onClick={apply}
            >
              {text('invApply')}
            </Button>
            {saved !== null && (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setValue(null);
                  void editor.save({ discount: null, reasonCode: null });
                }}
              >
                {text('invRemoveDiscount')}
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function lockWords(inv: Invoice, editable: boolean) {
  if (inv.state === 'voided') return null;
  if (inv.state !== 'draft') return editable ? 'invIssuedLocked' : 'invReadOnly';
  if (!inv.currencyLocked) return null;
  return inv.lockReason === 'deposit' ? 'invLockedDeposit' : 'invLockedPayment';
}

/** The refusal under the issue buttons, or null (the drawer shows the others as callouts). */
export function blocksIssue(problem: Problem | null): boolean {
  return problem?.kind === 'aboveLimit';
}
