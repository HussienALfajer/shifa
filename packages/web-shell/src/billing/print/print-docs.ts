// What a print route's data prints as (slice A-06-12; sheet `A06SheetReceipt`, approved
// 2026-12-11; criteria 25, 31, 47; gaps 35, 36; improvements 13, 18): the Receipt component's
// props for a receipt, a part payment, a refund or a deposit (58, 80 mm or A5), the invoice on A5
// with its plan, and the Z report (80 mm or A4). Every tender and change line in its currency
// with its rate, the rounding, what remains with today's equivalents, the next installment, the
// rates and their time at the foot (the Z report: z-doc.ts). Times in the branch's
// zone, Western digits (OD-20); amounts are the API's, formatted, never computed.
import type { Schemas } from '@shifa/api-client-ts';
import type { BillingKey } from '@shifa/i18n';
import type { ReceiptLine, ReceiptProps } from '@shifa/ui';
import { paperInvite } from '../../messaging/paper-invite.ts';
import { timeIn, type WireMoney } from '../format.ts';
import { amountText } from '../invoice/view.ts';
import { type BillingText, CURRENCY_NAME, CURRENCY_SHORT } from '../text.ts';

export type ReceiptPrint = Schemas['ReceiptPrint'];
export type InvoicePrint = Schemas['InvoicePrint'];
export type ZReport = Schemas['ZReport'];
type RatesFooter = ReceiptPrint['ratesFooter'];
export type PrintDoc = Omit<ReceiptProps, 'className'>;

const DATE = (timeZone: string) =>
  new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
    timeZone,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** «2 كانون الأول 2026». */
export const dateIn = (iso: string, timeZone: string) => DATE(timeZone).format(new Date(iso));
/** «2 كانون الأول 2026» for a branch date (`YYYY-MM-DD`). */
const calendarDate = (day: string) => DATE('UTC').format(new Date(`${day}T12:00:00Z`));
/** «2 كانون الأول 2026 · 10:52». */
export const stamp = (iso: string, timeZone: string) =>
  `${dateIn(iso, timeZone)} · ${timeIn(iso, timeZone)}`;

export const abs = (m: WireMoney): WireMoney => ({ ...m, minor: m.minor.replace(/^-/, '') });
export const isZero = (m: WireMoney) => /^-?0$/.test(m.minor);
export const RULE: ReceiptLine = { kind: 'rule' };

/** «أسعار الساعة 09:05: دولار، نقبض 145.25 ونعطي 144.50؛ …»; nothing without rates. */
/**
 * An amount owed with today's equivalents. With the SYP display (criterion 32; «عرض بالليرة
 * السورية») and a Syrian pound equivalent, the pound comes first and the amount's own currency
 * after it; the other equivalents follow as they came.
 */
export function owedWithEquivalents(
  text: BillingText,
  amount: WireMoney,
  equivalents: readonly WireMoney[],
  sypDisplay: boolean,
): { value: string; others: WireMoney[] } {
  const syp =
    sypDisplay && amount.currency !== 'SYP'
      ? equivalents.find((m) => m.currency === 'SYP')
      : undefined;
  if (syp === undefined) return { value: amountText(text, amount), others: [...equivalents] };
  return {
    value: `${amountText(text, syp)} · ${amountText(text, amount)}`,
    others: equivalents.filter((m) => m !== syp),
  };
}

export function ratesLine(text: BillingText, rates: RatesFooter, timeZone: string): ReceiptLine[] {
  if (rates.length === 0) return [];
  const newest =
    rates
      .map((r) => r.at)
      .sort()
      .at(-1) ??
    rates[0]?.at ??
    '';
  const items = rates
    .map((r) =>
      text('prtRateItem', {
        currency: text(CURRENCY_SHORT[r.currency]),
        receive: r.receive,
        give: r.give,
      }),
    )
    .join('؛ ');
  return [{ kind: 'note', text: text('prtRates', { time: timeIn(newest, timeZone), items }) }];
}

const RECEIPT_TITLE = {
  receipt: 'prtReceipt',
  refund: 'prtRefund',
  deposit: 'prtDeposit',
} as const satisfies Record<ReceiptPrint['title'], BillingKey>;

const REASON = {
  not_provided: 'refundReasonNotProvided',
  wrong_charge: 'refundReasonWrongCharge',
  patient_request: 'refundReasonPatient',
  other: 'refundReasonOther',
} as const satisfies Record<NonNullable<ReceiptPrint['reasonCode']>, BillingKey>;

type Tender = ReceiptPrint['tenders'][number];

/** A tender or change line: its currency and amount, its rate and what it comes to. */
function moneyLines(text: BillingText, line: Tender, label: string, base: string): ReceiptLine[] {
  const row: ReceiptLine = {
    kind: 'row',
    label: line.nonCash
      ? line.reference === null
        ? text('prtNonCash')
        : text('prtNonCashRef', { reference: line.reference })
      : label,
    value: amountText(text, abs(line.amount)),
  };
  if (line.currency === base) return [row];
  return [
    row,
    {
      kind: 'detail',
      text: text('prtAtRate', {
        rate: line.rate,
        amount: amountText(text, abs(line.invoiceEquivalent)),
      }),
    },
  ];
}

/** A receipt, a part payment, a refund or a deposit. */
export function receiptDoc(text: BillingText, p: ReceiptPrint): PrintDoc {
  const zone = p.timeZone;
  const refund = p.title === 'refund';
  const base = p.total.currency;
  const remaining = owedWithEquivalents(
    text,
    p.remaining?.amount ?? p.total,
    p.remaining?.equivalents.items ?? [],
    p.sypDisplay,
  );
  const head: ReceiptLine[] = [
    ...(p.invoiceNumbers.length > 0
      ? [{ kind: 'row' as const, label: text('prtInvoice'), value: p.invoiceNumbers.join('، ') }]
      : []),
    { kind: 'row', label: text('prtDate'), value: stamp(p.at, zone) },
    {
      kind: 'row',
      label: text(refund ? 'prtRefundBy' : 'prtCashier'),
      value: p.cashierName ?? '',
    },
    {
      kind: 'row',
      label: text('prtPatient'),
      value: text('prtPatientValue', { name: p.patient.displayName, file: p.patient.fileNumber }),
    },
    ...(p.reasonCode === null
      ? []
      : [{ kind: 'row' as const, label: text('prtReason'), value: text(REASON[p.reasonCode]) }]),
    RULE,
  ];
  const items: ReceiptLine[] = refund
    ? []
    : [
        ...p.items.flatMap((item): ReceiptLine[] => [
          { kind: 'row', label: item.name, value: amountText(text, item.amount) },
          ...(item.converted === null
            ? []
            : [
                {
                  kind: 'detail' as const,
                  text: text('prtConverted', {
                    amount: amountText(text, item.converted.amount),
                    rate: item.converted.rate,
                  }),
                },
              ]),
        ]),
        { kind: 'row', label: text('prtTotal'), value: amountText(text, p.total), strong: true },
        RULE,
      ];
  const name = (l: Tender) => text(CURRENCY_NAME[l.currency]);
  const money: ReceiptLine[] = refund
    ? [
        { kind: 'section', text: text('prtGivenBack') },
        ...[...p.tenders, ...p.change].flatMap((l) => moneyLines(text, l, name(l), base)),
        {
          kind: 'row',
          label: text('prtEquals'),
          value: amountText(text, abs(p.total)),
          strong: true,
        },
      ]
    : [
        { kind: 'section', text: text('prtTaken') },
        ...p.tenders.flatMap((l) => moneyLines(text, l, name(l), base)),
        ...p.change.flatMap((l) =>
          moneyLines(
            text,
            l,
            text('prtChange', { currency: text(CURRENCY_SHORT[l.currency]) }),
            base,
          ),
        ),
      ];
  const after: ReceiptLine[] = [
    ...(p.rounding === null || isZero(p.rounding)
      ? []
      : [
          {
            kind: 'row' as const,
            label: text('prtRounding'),
            value: amountText(text, abs(p.rounding)),
          },
        ]),
    ...(refund
      ? []
      : p.remaining === null
        ? [
            {
              kind: 'row' as const,
              label: text('prtRemaining'),
              value: text('prtNothing'),
              strong: true,
            },
          ]
        : [
            {
              kind: 'row' as const,
              label: text('prtRemaining'),
              value: remaining.value,
              strong: true,
            },
            ...(remaining.others.length === 0
              ? []
              : [
                  {
                    kind: 'detail' as const,
                    text: text('prtEquivalentNow', {
                      amounts: remaining.others.map((m) => amountText(text, m)).join(' · '),
                    }),
                  },
                ]),
          ]),
    ...(p.nextInstallment === null
      ? []
      : [
          {
            kind: 'row' as const,
            label: text('prtNextInstallment'),
            value: text('prtNextInstallmentValue', {
              date: calendarDate(p.nextInstallment.dueDate),
              amount: amountText(text, p.nextInstallment.amount),
            }),
          },
        ]),
    ...(p.toCredit === null || isZero(p.toCredit)
      ? []
      : [
          { kind: 'row' as const, label: text('prtToCredit'), value: amountText(text, p.toCredit) },
        ]),
    ...(p.credit === null
      ? []
      : [{ kind: 'row' as const, label: text('prtCredit'), value: amountText(text, p.credit) }]),
    RULE,
    ...ratesLine(text, p.ratesFooter, zone),
    { kind: 'note', text: text('prtThanks') },
  ];
  const provisional = p.number === null;
  return {
    width: p.width === 'a5' ? 'a5' : p.width === '58' ? 58 : 80,
    logo: p.branding.logo ?? undefined,
    clinic: p.branding.printedName,
    branch: p.branchName,
    title: provisional ? text('prtProvisional') : text(RECEIPT_TITLE[p.title]),
    number: p.number ?? (p.provisionalNumber === null ? undefined : String(p.provisionalNumber)),
    copyAt: p.copy === null ? undefined : timeIn(p.copy.printedAt, zone),
    offlineRatesAt: p.offline === null ? undefined : timeIn(p.offline.ratesAt, zone),
    lines: [...head, ...items, ...money, ...after],
    optIn: paperInvite(p.optIn),
  };
}

const INSTALLMENT_MARK = {
  paid: 'prtMarkPaid',
  due: 'prtMarkDue',
  overdue: 'prtMarkOverdue',
  upcoming: 'prtMarkUpcoming',
} as const satisfies Record<'paid' | 'due' | 'overdue' | 'upcoming', BillingKey>;

const less = <M extends { minor: string }>(total: M, by: { minor: string }): M => ({
  ...total,
  minor: String(BigInt(total.minor) - BigInt(by.minor)),
});

/** The invoice on A5, with its plan when it has one (improvement 13). */
export function invoiceDoc(text: BillingText, p: InvoicePrint): PrintDoc {
  const zone = p.timeZone;
  const t = p.totals;
  const currency = t.total.currency;
  const balance = owedWithEquivalents(text, t.balance, p.equivalents.items, p.sypDisplay);
  const plan: ReceiptLine[] =
    p.plan === null
      ? []
      : [
          { kind: 'section', text: text('prtPlan') },
          ...(isZero(p.plan.downPayment.amount)
            ? []
            : [
                {
                  kind: 'row' as const,
                  label: text('prtDown'),
                  value: text(
                    p.plan.downPayment.paidReceiptId === null ? 'prtMarkUpcoming' : 'prtMarkPaid',
                    { amount: amountText(text, p.plan.downPayment.amount) },
                  ),
                },
              ]),
          ...p.plan.installments.map((i, n) => ({
            kind: 'row' as const,
            label: text('prtInstallmentAt', { n: n + 1, date: calendarDate(i.dueDate) }),
            value: text(INSTALLMENT_MARK[i.state], { amount: amountText(text, i.amount) }),
          })),
        ];
  return {
    width: 'a5',
    logo: p.branding.logo ?? undefined,
    clinic: p.branding.printedName,
    branch: p.branchName,
    title: text('prtInvoiceTitle'),
    number: p.number ?? (p.provisionalNumber === null ? undefined : String(p.provisionalNumber)),
    copyAt: p.copy === null ? undefined : timeIn(p.copy.printedAt, zone),
    lines: [
      ...(p.issuedAt === null
        ? []
        : [{ kind: 'row' as const, label: text('prtDate'), value: dateIn(p.issuedAt, zone) }]),
      {
        kind: 'row',
        label: text('prtPatient'),
        value: text('prtPatientValue', { name: p.patient.displayName, file: p.patient.fileNumber }),
      },
      ...(p.doctor.name === null
        ? []
        : [{ kind: 'row' as const, label: text('prtDoctor'), value: p.doctor.name }]),
      RULE,
      {
        kind: 'table',
        caption: text('prtServices'),
        head: [text('prtService'), text('prtPrice'), text('prtAmount')],
        rows: p.lines.map((l) => ({
          cells: [
            l.quantity > 1 ? text('prtQuantity', { name: l.name, count: l.quantity }) : l.name,
            amountText(text, l.unitPrice),
            amountText(text, l.total),
          ],
        })),
      },
      RULE,
      ...(isZero(t.discount)
        ? []
        : [
            {
              kind: 'row' as const,
              label: text('prtDiscount'),
              value: amountText(text, abs(t.discount)),
            },
          ]),
      { kind: 'row', label: text('prtTotal'), value: amountText(text, t.total), strong: true },
      // Every line stays as it was issued: what left it is said between the total and what was paid.
      ...(p.reduced === null
        ? []
        : [
            {
              kind: 'row' as const,
              label: text('prtReduced'),
              value: amountText(text, abs(p.reduced)),
            },
            {
              kind: 'row' as const,
              label: text('prtTotalAfter'),
              value: amountText(text, less(t.total, p.reduced)),
              strong: true,
            },
          ]),
      { kind: 'row', label: text('prtPaid'), value: amountText(text, t.paid) },
      {
        kind: 'row',
        label: text('prtBalance'),
        value: isZero(t.balance) ? amountText(text, t.balance) : balance.value,
        strong: true,
      },
      ...(isZero(t.balance) || balance.others.length === 0
        ? []
        : [
            {
              kind: 'detail' as const,
              text: text('prtDebtStays', {
                amounts: balance.others.map((m) => amountText(text, m)).join(' · '),
                currency: text(CURRENCY_SHORT[currency]),
              }),
            },
          ]),
      ...plan,
      RULE,
      ...ratesLine(text, p.ratesFooter, zone),
      { kind: 'note', text: text('prtThanks') },
    ],
  };
}
