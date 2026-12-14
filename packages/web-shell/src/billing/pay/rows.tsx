// The payment dialog's tender rows (slice A-06-11a; drawing `A06Pay`; improvement 9; gaps 14, 18;
// criterion 8): one TenderRow per enabled currency with its notes and «كاملًا», the rate it is
// received at, blocked without a rate today (the invoice's currency always works), another rate for
// this payment with `billing.rates.override`, and «تحويل / محفظة» in pounds with its reference.
import type { Currency } from '@shifa/money';
import { TenderRow } from '@shifa/ui';
import type { BillingContext, RatesNow } from '../data.ts';
import { crossText, decimalText, formatMoney } from '../format.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, CURRENCY_UNIT, useBillingText } from '../text.ts';
import { cashUnits, fieldOf, fullOf, minorOf, notesOf } from './amounts.ts';
import type { PayState } from './use-pay.ts';

const TRANSFER_STEP = 25n;

export function TenderRows({
  pay,
  ctx,
  now,
  override,
}: {
  pay: PayState;
  ctx: BillingContext;
  now: RatesNow;
  /** `billing.rates.override` in the branch. */
  override: boolean;
}) {
  const text = useBillingText();
  const units = cashUnits(ctx);
  const left = pay.due - pay.creditUsed;
  const equivalentOf = (c: Currency, nonCash: boolean) => {
    const line = pay.preview?.lines.find(
      (l) => l.direction === 'in' && l.currency === c && l.nonCash === nonCash && !l.credit,
    );
    if (line === undefined) return undefined;
    return text('payEquivalent', {
      amount: formatMoney(line.invoiceEquivalent),
      symbol: text(CURRENCY_SYMBOL[pay.currency]),
    });
  };
  const paidBy = (c: Currency) =>
    pay.live?.tenders
      .filter((t) => t.currency === c)
      .reduce((sum, t) => sum + t.invoiceEquivalent, 0n) ?? 0n;
  const paidAll = pay.live?.paid ?? 0n;

  return (
    <div className="flex flex-col gap-3">
      {pay.enabled.map((c) => {
        const tile = now.rates.find((r) => r.currency === c);
        const own = c === pay.currency;
        // The invoice's own currency is taken as it is: it needs no rate (gap 14).
        const noRate = !own && c !== pay.base && (tile === undefined || tile.current === null);
        const stale = tile?.state === 'stale';
        const o = pay.overrides[c];
        const minor = pay.amounts[c];
        const rest = left - (paidAll - paidBy(c));
        const full = fullOf(pay.table, pay.currency, rest, c, units[c]);
        // What one unit of this currency is taken for in the invoice's («نقبض 145.25 ل.س لكل دولار»).
        const cross = own ? null : crossText(now, c, pay.currency);
        const rateText = own
          ? text('payInvoiceCurrency')
          : cross !== null
            ? text(stale ? 'payRateStale' : 'payRate', {
                rate: cross,
                symbol: text(CURRENCY_SYMBOL[pay.currency]),
                unit: text(CURRENCY_UNIT[c]),
              })
            : text('payNoRate');
        return (
          <div key={c} data-slot="tender" data-currency={c}>
            <TenderRow
              name={text(CURRENCY_NAME[c])}
              symbol={text(CURRENCY_SYMBOL[c])}
              rateText={rateText}
              value={minor === undefined ? null : fieldOf(c, minor)}
              onValueChange={(v) => {
                pay.setAmount(c, minorOf(c, v));
              }}
              step={fieldOf(c, units[c])}
              notes={notesOf(ctx, c)}
              {...(full === null ? {} : { full: fieldOf(c, full) })}
              {...(equivalentOf(c, false) === undefined
                ? {}
                : { equivalent: equivalentOf(c, false) })}
              {...(noRate && o === undefined ? { blocked: text('payBlockedNoRate') } : {})}
              {...(override && !own && c !== pay.base && tile?.current?.receive
                ? {
                    override: {
                      rate: o?.rate === null || o === undefined ? null : Number(o.rate),
                      onRateChange: (rate: number | null) => {
                        const value = decimalText(rate);
                        pay.setOverride(
                          c,
                          value === '' ? null : { rate: value, reason: o?.reason ?? null },
                        );
                      },
                      // The rate as entered: units of this currency per base unit.
                      unit: text('payRateUnit', {
                        symbol: text(CURRENCY_SYMBOL[c]),
                        unit: text(CURRENCY_UNIT[pay.base]),
                      }),
                      reason: o?.reason ?? null,
                      onReasonChange: (reason) => {
                        if (o !== undefined) pay.setOverride(c, { ...o, reason });
                      },
                      ...(o !== undefined && o.rate !== null && o.reason === null
                        ? { reasonError: text('payOverrideReason') }
                        : {}),
                      ...(pay.problem?.kind === 'overrideBound'
                        ? { error: text('payOverrideBound', { maxPct: pay.problem.maxPct }) }
                        : {}),
                    },
                  }
                : {})}
            />
          </div>
        );
      })}
      {pay.enabled.includes('SYP') && (
        <div data-slot="tender" data-currency="SYP" data-non-cash="true">
          <TenderRow
            name={text('payTransfer')}
            symbol={text(CURRENCY_SYMBOL.SYP)}
            rateText={text('payTransferText')}
            value={pay.transfer.minor === null ? null : fieldOf('SYP', pay.transfer.minor)}
            onValueChange={(v) => {
              pay.setTransfer((t) => ({ ...t, minor: minorOf('SYP', v) }));
            }}
            // A transfer is exact to the quarter pound, as the sheet draws it.
            step={fieldOf('SYP', TRANSFER_STEP)}
            {...(equivalentOf('SYP', true) === undefined
              ? {}
              : { equivalent: equivalentOf('SYP', true) })}
            reference={{
              value: pay.transfer.reference,
              onValueChange: (reference) => {
                pay.setTransfer((t) => ({ ...t, reference }));
              },
            }}
            {...(pay.transferNoRef ? { error: text('payTransferNoRef') } : {})}
          />
        </div>
      )}
    </div>
  );
}
