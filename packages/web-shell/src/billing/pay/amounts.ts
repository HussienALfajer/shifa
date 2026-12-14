// The payment dialog's money (slice A-06-11a; OD-216, improvements 8 and 9; gaps 15–17): a typed
// number becomes minor units at the field's edge, once, here (`minorOf`); every figure after it is
// bigint minor units and decimal rates through `@shifa/money`, the same calculator the server runs.
// The live figures are a preview: the server's preview and its answer to the payment replace them.
import {
  type Currency,
  computePayment,
  convert,
  dec,
  fullTender,
  isCurrency,
  MINOR_DIGITS,
  MissingRateError,
  majorToMinor,
  minorToMajor,
  type PaymentResult,
  parseMinor,
  type RateTable,
  toMinor,
} from '@shifa/money';
import type { BillingContext } from '../data.ts';

/**
 * A number from a field (TenderRow, NumberInput) as minor units, or null for nothing, zero, a
 * negative or a number that is not finite. The number is cut to its currency's minor digits as
 * text (`toFixed`) before any arithmetic, so no float reaches a calculation (OD-216).
 */
export function minorOf(currency: Currency, value: number | null | undefined): bigint | null {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) return null;
  // Past the integers a number holds exactly, the field no longer shows what was typed (and
  // `toFixed` writes an exponent from 1e21): such an amount is not taken (security review N3).
  if (value > Number.MAX_SAFE_INTEGER) return null;
  try {
    const minor = majorToMinor(currency, value.toFixed(MINOR_DIGITS[currency]));
    return minor > 0n ? minor : null;
  } catch {
    return null;
  }
}

/** Minor units as the number a field shows (display only: never computed with). */
export function fieldOf(currency: Currency, minor: bigint): number {
  return Number(minorToMajor(currency, minor));
}

/** The cash unit of each currency in minor units, from the branch's settings. */
export function cashUnits(context: BillingContext): Record<Currency, bigint> {
  const units: Record<Currency, bigint> = { SYP: 1000n, TRY: 100n, USD: 100n };
  for (const u of context.cashUnits) {
    if (isCurrency(u.currency)) units[u.currency] = majorToMinor(u.currency, u.unit);
  }
  return units;
}

/** The notes in use per currency, as field numbers, smallest first. */
export function notesOf(context: BillingContext, currency: Currency): number[] {
  const row = context.cashUnits.find((u) => u.currency === currency);
  return (row?.notes ?? []).map((n) => fieldOf(currency, majorToMinor(currency, n)));
}

const has = (table: RateTable, c: Currency) => c === table.base || table.rates[c] !== undefined;

/** «كاملًا»: what covers `remainder` in `currency`, raised to its cash unit; null without a rate. */
export function fullOf(
  table: RateTable,
  invoiceCurrency: Currency,
  remainder: bigint,
  currency: Currency,
  unit: bigint,
): bigint | null {
  if (remainder <= 0n || !has(table, currency) || !has(table, invoiceCurrency)) return null;
  // Transfers and the invoice's own currency are exact; cash is raised to the unit.
  return fullTender(table, invoiceCurrency, remainder, currency, unit);
}

/** The patient's credit (base minor units) in the invoice's currency at receive rates. */
export function creditIn(table: RateTable, invoiceCurrency: Currency, base: bigint): bigint | null {
  if (!has(table, invoiceCurrency)) return null;
  return toMinor(
    convert(table, table.base, invoiceCurrency, dec(base), { from: 'receive', to: 'receive' }),
  );
}

export interface LiveInput {
  invoiceCurrency: Currency;
  /** What the invoices owe, before credit, in invoice minor units. */
  due: bigint;
  /** The credit spent, already in invoice minor units. */
  credit: bigint;
  /** Cash tenders (`nonCash` ones too: a transfer is counted as it is). */
  tenders: readonly { currency: Currency; minor: bigint }[];
  table: RateTable;
  enabled: readonly Currency[];
  units: Record<Currency, bigint>;
  change: readonly Currency[];
  residue: 'rounding' | 'credit';
}

/** The live figures (improvement 8), or null when a currency met has no rate. */
export function livePayment(input: LiveInput): PaymentResult | null {
  const due = input.due > input.credit ? input.due - input.credit : 0n;
  try {
    return computePayment({
      invoiceCurrency: input.invoiceCurrency,
      due,
      tenders: input.tenders.filter((t) => t.minor > 0n),
      rates: input.table,
      enabled: input.enabled.filter((c) => has(input.table, c)),
      cashUnits: input.units,
      change: input.change.filter((c) => has(input.table, c)),
      residue: input.residue,
    });
  } catch (err) {
    if (err instanceof MissingRateError) return null;
    throw err;
  }
}

/** Minor units on the wire (`"222625"`) as bigint; 0 for anything else. */
export function wireMinor(text: string): bigint {
  try {
    return parseMinor(text);
  } catch {
    return 0n;
  }
}
