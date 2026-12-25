// A payment, a deposit or a refund taken on the reception device offline (slice A-06-13; spec A-06
// criteria 27, 28; drawings `A06Pay` offline, `A06SheetReceipt` offline): the receipt as the
// device worked it out with `@shifa/money` at the rates as last synced (its id is the command's,
// its number provisional), the invoices it settles, oldest first, and its print data «دون اتصال ·
// سعر آخر مزامنة 09:05». The server works the payment out again at sync against what the device
// saw due and keeps the change the device gave (A-06-08); «بعد المزامنة» shows what it changed.
import type { Schemas } from '@shifa/api-client-ts';
import {
  type Currency,
  convert,
  dec,
  type PaymentResult,
  type RateTable,
  toMinor,
} from '@shifa/money';
import type { Invoice } from '../invoice-data.ts';

type Money = Schemas['Money'];
type Receipt = Schemas['Receipt'];
type ReceiptLine = Schemas['ReceiptLine'];
type ReceiptPrint = Schemas['ReceiptPrint'];

const money = (currency: string, minor: bigint): Money => ({
  currency: currency as Money['currency'],
  minor: minor.toString(),
});

const SIDES = { from: 'receive', to: 'receive' } as const;

/** `minor` of `from` in `to` at receive rates, cut to whole minor units. */
function inCurrency(table: RateTable, from: Currency, to: Currency, minor: bigint): bigint {
  return from === to ? minor : toMinor(convert(table, from, to, dec(minor), SIDES));
}

export interface DeviceReceiptInput {
  /** The command's id: the receipt's until the server numbers it. */
  id: string;
  kind: 'payment' | 'deposit' | 'refund';
  number: number;
  /** The receipt's currency: the oldest invoice's (OD-201). */
  currency: Currency;
  base: Currency;
  live: PaymentResult;
  /** The invoices paid, oldest first (none for a deposit to credit). */
  invoices: readonly Invoice[];
  patientId: string;
  branchId: string;
  sessionId: string;
  table: RateTable;
  /** The rate row of each currency as synced. */
  rateIds: Partial<Record<Currency, string>>;
  /** The patient's credit spent: base minor units, and in the receipt's currency. */
  credit: { base: bigint; inReceipt: bigint };
  at: string;
}

function line(
  direction: 'in' | 'out',
  currency: Currency,
  minor: bigint,
  rate: string,
  invoiceEq: bigint,
  baseEq: bigint,
  input: DeviceReceiptInput,
  how: ReceiptLine['how'] = null,
): ReceiptLine {
  return {
    direction,
    currency,
    amount: money(currency, minor),
    rateId: currency === input.base ? null : (input.rateIds[currency] ?? null),
    override: null,
    rate,
    rateKind: direction === 'in' ? 'receive' : 'give',
    invoiceEquivalent: money(input.currency, invoiceEq),
    baseEquivalent: money(input.base, baseEq),
    how,
    nonCash: false,
    reference: null,
    credit: false,
  };
}

/** The receipt and the invoices it settles, as the device shows them until sync. */
export function deviceReceipt(input: DeviceReceiptInput): {
  receipt: Receipt;
  invoices: Invoice[];
} {
  const { live } = input;
  const lines: ReceiptLine[] = [
    ...live.tenders.map((t) =>
      line('in', t.currency, t.minor, t.rate, t.invoiceEquivalent, t.baseEquivalent, input),
    ),
    ...live.change.map((c) =>
      line('out', c.currency, c.minor, c.rate, c.invoiceEquivalent, c.baseEquivalent, input, c.how),
    ),
  ];
  if (input.credit.base > 0n) {
    lines.push({
      ...line(
        'in',
        input.base,
        input.credit.base,
        '1',
        input.credit.inReceipt,
        input.credit.base,
        input,
      ),
      nonCash: true,
      credit: true,
    });
  }
  let left = live.applied + input.credit.inReceipt;
  const invoices = input.invoices.map((inv): Invoice => {
    const own = inv.currency;
    const owed = BigInt(inv.totals.balance.minor);
    const owedHere = inCurrency(input.table, own, input.currency, owed);
    const takeHere = left < owedHere ? left : owedHere;
    left -= takeHere;
    const take =
      takeHere === owedHere ? owed : inCurrency(input.table, input.currency, own, takeHere);
    if (take <= 0n) return inv;
    const balance = owed - take;
    return {
      ...inv,
      state: balance === 0n ? 'paid' : 'partly_paid',
      currencyLocked: true,
      lockReason: input.kind === 'deposit' ? 'deposit' : 'payment',
      totals: {
        ...inv.totals,
        paid: money(own, BigInt(inv.totals.paid.minor) + take),
        balance: money(own, balance),
      },
      payments: [
        ...inv.payments,
        {
          receiptId: input.id,
          number: null,
          at: input.at,
          amount: money(own, take),
          kind: input.kind,
        },
      ],
    };
  });
  const receipt: Receipt = {
    id: input.id,
    number: null,
    provisionalNumber: input.number,
    kind: input.kind,
    invoiceIds: input.invoices.map((i) => i.id),
    patientId: input.patientId,
    branchId: input.branchId,
    sessionId: input.sessionId,
    cashierName: null,
    at: input.at,
    currency: input.currency,
    lines,
    rounding: live.rounding === null ? null : money(input.currency, live.rounding.minor),
    toCredit: live.toCredit === null ? null : money(live.toCredit.currency, live.toCredit.minor),
    allocations: [],
    offline: true,
    copy: false,
    reasonCode: null,
    refundsReceiptId: null,
  };
  return { receipt, invoices };
}

export interface PrintPlace {
  clinicName: string;
  branchName: string;
  timeZone: string;
  width: ReceiptPrint['width'];
  sypDisplay: boolean;
  /** The rates as synced: the footer and the «دون اتصال» time. */
  rates: Schemas['RatesNow'];
  /** What the stored patient's papers carry (A-09-06); null for who is not on the device's day. */
  optIn: Schemas['OptInInvite'] | null;
}

/** The receipt's print data as the print route would give it, built on the device. */
export function devicePrint(
  receipt: Receipt,
  paid: readonly Invoice[],
  patient: Invoice['patient'],
  due: bigint,
  live: PaymentResult | null,
  place: PrintPlace,
): ReceiptPrint {
  const shown = (l: ReceiptLine) => ({
    currency: l.currency,
    amount: l.amount,
    rate: l.rate,
    rateKind: l.rateKind,
    invoiceEquivalent: l.invoiceEquivalent,
    nonCash: l.nonCash,
    reference: l.reference,
  });
  const footer = place.rates.rates.flatMap((t) =>
    t.current?.receive && t.current.give
      ? [
          {
            currency: t.currency,
            receive: t.current.receive,
            give: t.current.give,
            at: t.current.effectiveAt,
          },
        ]
      : [],
  );
  const remainder = live?.remainder ?? 0n;
  return {
    width: place.width,
    clinicName: place.clinicName,
    // The device keeps the clinic's name alone; the logo comes back with the connection.
    branding: { printedName: place.clinicName, logo: null },
    branchName: place.branchName,
    timeZone: place.timeZone,
    title:
      receipt.kind === 'refund' ? 'refund' : receipt.kind === 'deposit' ? 'deposit' : 'receipt',
    number: null,
    provisionalNumber: receipt.provisionalNumber,
    invoiceNumbers: paid.map((i) => i.number ?? String(i.provisionalNumber ?? '')),
    at: receipt.at,
    cashierName: null,
    patient,
    reasonCode: receipt.reasonCode,
    items: paid.flatMap((i) =>
      i.lines.map((l) => ({ name: l.name, amount: l.total, converted: null })),
    ),
    total: money(receipt.currency, due),
    tenders: receipt.lines.filter((l) => l.direction === 'in' && !l.credit).map(shown),
    change: receipt.lines.filter((l) => l.direction === 'out').map(shown),
    rounding: receipt.rounding,
    remaining:
      remainder > 0n
        ? {
            amount: money(receipt.currency, remainder),
            equivalents: {
              items: (live?.remainderIn ?? [])
                .filter((m) => m.currency !== receipt.currency)
                .map((m) => money(m.currency, m.minor)),
              ratesAt: footer[0]?.at ?? null,
            },
          }
        : null,
    nextInstallment: null,
    toCredit: receipt.toCredit,
    credit: null,
    ratesFooter: footer,
    offline: footer[0] ? { ratesAt: footer[0].at } : { ratesAt: receipt.at },
    copy: null,
    sypDisplay: place.sypDisplay,
    optIn: place.optIn,
  };
}
