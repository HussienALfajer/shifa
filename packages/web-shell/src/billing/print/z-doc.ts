// The Z report as printed (slice A-06-12; sheet `A06SheetReceipt`; criterion 25; improvement 18):
// 80 mm or A4, a column per currency of the session, never netted (float, sales, refunds,
// expenses, safe deposits, adjustments, expected, counted, the difference), who approved a
// difference above the threshold and why, the rounding, cash outside the drawer and the receipts.
import { formatPrice, timeIn, type WireMoney } from '../format.ts';
import { amountText } from '../invoice/view.ts';
import { type BillingText, CURRENCY_SHORT, CURRENCY_SYMBOL, SESSION_STATE } from '../text.ts';
import { abs, isZero, type PrintDoc, RULE, ratesLine, stamp, type ZReport } from './print-docs.ts';

/** The Z report: the session per currency (criterion 25), who approved, rounding and non-cash. */
export function zDoc(text: BillingText, z: ZReport): PrintDoc {
  const zone = z.timeZone;
  const cur = z.perCurrency;
  const row = (label: string, pick: (c: (typeof cur)[number]) => WireMoney, strong = false) => ({
    cells: [label, ...cur.map((c) => formatPrice(abs(pick(c))))],
    strong,
  });
  const end = z.closedAt ?? z.countedAt;
  return {
    width: z.width === 'a4' ? 'a4' : 80,
    clinic: z.clinicName,
    branch: z.branchName,
    title: text('prtZTitle', { name: z.cashierName ?? '' }),
    lines: [
      {
        kind: 'row',
        label: text('prtZPeriod'),
        value: text('prtZPeriodValue', { from: stamp(z.openedAt, zone), to: timeIn(end, zone) }),
      },
      ...(z.state === 'closed'
        ? []
        : [
            { kind: 'row' as const, label: text('prtZState'), value: text(SESSION_STATE[z.state]) },
          ]),
      ...(z.approval === null
        ? []
        : [
            {
              kind: 'row' as const,
              label: text('prtZApproval'),
              value: text('prtZApprovalValue', {
                name: z.approval.byName ?? '',
                currencies: z.approval.currencies.map((c) => text(CURRENCY_SHORT[c])).join('، '),
              }),
            },
            { kind: 'detail' as const, text: z.approval.note },
          ]),
      RULE,
      {
        kind: 'table',
        caption: text('prtZPerCurrency'),
        head: ['', ...cur.map((c) => text(CURRENCY_SYMBOL[c.currency]))],
        rows: [
          row(text('drawerFloat'), (c) => c.float),
          row(text('prtZSales'), (c) => c.sales),
          row(text('prtZRefunds'), (c) => c.refunds),
          row(text('drawerExpenses'), (c) => c.expenses),
          row(text('drawerToSafe'), (c) => c.safeDeposits),
          ...(cur.every((c) => isZero(c.floatAdjustments))
            ? []
            : [
                {
                  cells: [
                    text('drawerAdjusted'),
                    ...cur.map((c) => formatPrice(c.floatAdjustments)),
                  ],
                  strong: false,
                },
              ]),
          ...(cur.every((c) => isZero(c.doctorPayouts))
            ? []
            : [row(text('drawerDoctorPayouts'), (c) => c.doctorPayouts)]),
          row(text('drawerExpected'), (c) => c.expected),
          row(text('drawerCounted'), (c) => c.counted),
          {
            cells: [
              text('prtZDifference'),
              ...cur.map((c) =>
                isZero(c.difference)
                  ? formatPrice(c.difference)
                  : text(c.difference.minor.startsWith('-') ? 'prtZShort' : 'prtZOver', {
                      amount: formatPrice(abs(c.difference)),
                    }),
              ),
            ],
            strong: true,
          },
        ],
      },
      RULE,
      {
        kind: 'row',
        label: text('prtZRounding'),
        value: text('prtZRoundingValue', { amount: amountText(text, abs(z.roundingTotal)) }),
      },
      { kind: 'row', label: text('prtZNonCash'), value: amountText(text, z.nonCash) },
      { kind: 'row', label: text('prtZReceipts'), value: String(z.receiptCount) },
      RULE,
      ...ratesLine(text, z.ratesFooter, zone),
    ],
  };
}
