// The Z report as printed (slice A-06-12; sheet `A06SheetReceipt`; criterion 25; improvement 18):
// 80 mm or A4, a column per currency of the session, never netted (float, sales, refunds,
// expenses, safe deposits, adjustments, expected, counted, the difference), who approved a
// difference above the threshold and why, the rounding, cash outside the drawer and the receipts.
// What the drawer gave out arrives above zero (refunds, expenses, the safe, doctors' payouts); a
// minus is printed as it is, or the paper does not add up: sales below zero are change given in a
// currency that took nothing, and a payout below zero is one given back, on its own line.
import { formatPrice, timeIn, type WireMoney } from '../format.ts';
import { amountText, figureText, roundingSide } from '../invoice/view.ts';
import { type BillingText, CURRENCY_SHORT, CURRENCY_SYMBOL, SESSION_STATE } from '../text.ts';
import { abs, isZero, type PrintDoc, RULE, ratesLine, stamp, type ZReport } from './print-docs.ts';

const below = (m: WireMoney) => m.minor.startsWith('-') && !isZero(m);

/** The Z report: the session per currency (criterion 25), who approved, rounding and non-cash. */
export function zDoc(text: BillingText, z: ZReport): PrintDoc {
  const zone = z.timeZone;
  const cur = z.perCurrency;
  const row = (label: string, pick: (c: (typeof cur)[number]) => WireMoney) => ({
    cells: [label, ...cur.map((c) => figureText(pick(c)))],
    strong: false,
  });
  /** The payouts on one side of zero, the others at none; no line when all are. */
  const payouts = (label: string, mine: (m: WireMoney) => boolean) =>
    cur.some((c) => !isZero(c.doctorPayouts) && mine(c.doctorPayouts))
      ? [
          row(label, ({ doctorPayouts: m }) =>
            mine(m) ? abs(m) : { currency: m.currency, minor: '0' },
          ),
        ]
      : [];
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
            : [row(text('drawerAdjusted'), (c) => c.floatAdjustments)]),
          ...payouts(text('drawerDoctorPayouts'), (m) => !below(m)),
          ...payouts(text('moveKindDoctorPayoutBack'), below),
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
        value: text('prtZRoundingValue', {
          amount: amountText(text, abs(z.roundingTotal)),
          side: roundingSide(z.roundingTotal),
        }),
      },
      { kind: 'row', label: text('prtZNonCash'), value: amountText(text, z.nonCash) },
      { kind: 'row', label: text('prtZReceipts'), value: String(z.receiptCount) },
      RULE,
      ...ratesLine(text, z.ratesFooter, zone),
    ],
  };
}
