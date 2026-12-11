// The BIL-19 payment calculator (spec A-06 criteria 15, 16, 39; A-06-01 gaps 15–17), a pure
// function shared by the server (authoritative) and the payment dialog's live preview (owner,
// 2026-12-11, analysis 4).
// 1. Each tender enters the invoice currency at receive rates through the base, at full precision;
//    its stored equivalents are cut to whole minor units (half-even).
// 2. Paid − due: a remainder (shown in every enabled currency) or an over-payment.
// 3. Over-payment: change is worked out in the invoice currency and converted at the give rate of
//    each chosen change currency. Every change currency but the last gives whole cash units (not
//    above what is left: «دولار والكسر بالليرة»); the last rounds to the nearest unit, a tie to
//    the patient. No change currency: the whole over-payment goes to credit.
// 4. What rounding leaves (at most half a unit of the last change currency) is the rounding line in
//    the invoice currency, or the patient's credit in the base currency if they choose it and it is
//    the clinic's to keep. By construction: tenders − change − rounding = applied, and
//    applied + remainder = due, in invoice minor units, exactly.
import { type Currency, type Money } from './currency.ts';
import { type Decimal, dec } from './decimal.ts';
import { convert, type RateTable, rateOf, toBase } from './rates.ts';
import { ceilMinor, ceilToUnit, floorToUnit, roundToUnit, toMinor } from './round.ts';

export interface PaymentInput {
  readonly invoiceCurrency: Currency;
  /** What is owed now, in invoice minor units (≥ 0; 0 for a deposit with no invoice). */
  readonly due: bigint;
  /** The notes handed over, each > 0. */
  readonly tenders: readonly Money[];
  readonly rates: RateTable;
  /** The branch's enabled currencies (the remainder is shown in each). */
  readonly enabled: readonly Currency[];
  /** The cash unit per currency in minor units. */
  readonly cashUnits: Readonly<Record<Currency, bigint>>;
  /** Change currencies in the cashier's order; empty: all over-payment to credit. */
  readonly change: readonly Currency[];
  /** Where the rounding residue goes when it is the clinic's to keep (criterion 16). */
  readonly residue: 'rounding' | 'credit';
}

export interface TenderLine {
  readonly currency: Currency;
  readonly minor: bigint;
  /** The receive rate used (units per base unit). */
  readonly rate: string;
  readonly invoiceEquivalent: bigint;
  readonly baseEquivalent: bigint;
}

export interface ChangeLine {
  readonly currency: Currency;
  readonly minor: bigint;
  /** The give rate used (units per base unit). */
  readonly rate: string;
  readonly invoiceEquivalent: bigint;
  readonly baseEquivalent: bigint;
  /** How it was reached: whole units of a first currency, or the nearest unit of the last. */
  readonly how: 'whole_units' | 'nearest_unit';
}

export interface PaymentResult {
  readonly tenders: readonly TenderLine[];
  /** Σ tender equivalents, invoice minor units. */
  readonly paid: bigint;
  /** What the payment settles of `due`. */
  readonly applied: bigint;
  /** What is still owed (0 when paid in full). */
  readonly remainder: bigint;
  /** The remainder in every enabled currency at receive rates, raised to whole minor units. */
  readonly remainderIn: readonly Money[];
  /** paid − due when above 0. */
  readonly overpaid: bigint;
  readonly change: readonly ChangeLine[];
  /** Signed, invoice currency: + the clinic keeps it, − the clinic gave it. Null when zero. */
  readonly rounding: { readonly minor: bigint; readonly baseEquivalent: bigint } | null;
  /** Credit for the patient in the base currency, or null. */
  readonly toCredit: Money | null;
}

export class PaymentInputError extends Error {
  override name = 'PaymentInputError';
}

const SIDES_IN = { from: 'receive', to: 'receive' } as const;

function check(input: PaymentInput): void {
  if (input.due < 0n) throw new PaymentInputError('due must not be negative');
  for (const t of input.tenders) {
    if (t.minor <= 0n) throw new PaymentInputError('a tender must be positive');
  }
  if (new Set(input.change).size !== input.change.length) {
    throw new PaymentInputError('a change currency is listed twice');
  }
}

/** Runs BIL-19 for one receipt. Throws MissingRateError when a currency it meets has no rate. */
export function computePayment(input: PaymentInput): PaymentResult {
  check(input);
  const { rates, invoiceCurrency: inv } = input;
  const tenders = input.tenders.map((t): TenderLine => {
    const exact = convert(rates, t.currency, inv, dec(t.minor), SIDES_IN);
    return {
      currency: t.currency,
      minor: t.minor,
      rate: rateOf(rates, t.currency, 'receive').toString(),
      invoiceEquivalent: toMinor(exact),
      baseEquivalent: toMinor(toBase(rates, t.currency, dec(t.minor), 'receive')),
    };
  });
  const paid = tenders.reduce((sum, t) => sum + t.invoiceEquivalent, 0n);
  const applied = paid < input.due ? paid : input.due;
  const remainder = input.due - applied;
  const overpaid = paid > input.due ? paid - input.due : 0n;
  const remainderIn =
    remainder > 0n
      ? input.enabled.map((c) => ({
          currency: c,
          minor: ceilMinor(convert(rates, inv, c, dec(remainder), SIDES_IN)),
        }))
      : [];
  if (overpaid === 0n) {
    return {
      tenders,
      paid,
      applied,
      remainder,
      remainderIn,
      overpaid,
      change: [],
      rounding: null,
      toCredit: null,
    };
  }
  const change = changeLines(input, overpaid);
  const given = change.reduce((sum, c) => sum + c.invoiceEquivalent, 0n);
  const left = overpaid - given;
  return {
    tenders,
    paid,
    applied,
    remainder,
    remainderIn,
    overpaid,
    change,
    ...residueOf(input, left),
  };
}

/** The change lines for `overpaid` invoice minor units. */
function changeLines(input: PaymentInput, overpaid: bigint): ChangeLine[] {
  const { rates, invoiceCurrency: inv } = input;
  const out: ChangeLine[] = [];
  let left: Decimal = dec(overpaid);
  input.change.forEach((currency, i) => {
    const last = i === input.change.length - 1;
    const exact = convert(rates, inv, currency, left, { from: 'receive', to: 'give' });
    const unit = input.cashUnits[currency];
    const minor = last ? roundToUnit(exact, unit, 'to_patient') : floorToUnit(exact, unit);
    if (minor <= 0n) return;
    // What this line is worth in the invoice currency: back through the same rates.
    const worth = convert(rates, currency, inv, dec(minor), { from: 'give', to: 'receive' });
    left = left.minus(worth);
    out.push({
      currency,
      minor,
      rate: rateOf(rates, currency, 'give').toString(),
      invoiceEquivalent: toMinor(worth),
      baseEquivalent: toMinor(toBase(rates, currency, dec(minor), 'give')),
      how: last ? 'nearest_unit' : 'whole_units',
    });
  });
  return out;
}

function residueOf(
  input: PaymentInput,
  left: bigint,
): Pick<PaymentResult, 'rounding' | 'toCredit'> {
  const { rates, invoiceCurrency: inv } = input;
  if (left === 0n) return { rounding: null, toCredit: null };
  const base = toMinor(toBase(rates, inv, dec(left), 'receive'));
  const toCredit = left > 0n && (input.residue === 'credit' || input.change.length === 0);
  if (toCredit) return { rounding: null, toCredit: { currency: rates.base, minor: base } };
  return { rounding: { minor: left, baseEquivalent: base }, toCredit: null };
}

/**
 * «كاملًا» for one currency (improvement 9): what covers `remainder` invoice minor units in
 * `currency` at receive rates, raised to its cash unit.
 */
export function fullTender(
  rates: RateTable,
  invoiceCurrency: Currency,
  remainder: bigint,
  currency: Currency,
  unit: bigint,
): bigint {
  return ceilToUnit(convert(rates, invoiceCurrency, currency, dec(remainder), SIDES_IN), unit);
}

/** Today's equivalents of an amount in other currencies at receive rates (criterion 14). */
export function equivalents(
  rates: RateTable,
  amount: Money,
  currencies: readonly Currency[],
): Money[] {
  return currencies
    .filter((c) => c !== amount.currency)
    .map((c) => ({
      currency: c,
      minor: toMinor(convert(rates, amount.currency, c, dec(amount.minor), SIDES_IN)),
    }));
}
