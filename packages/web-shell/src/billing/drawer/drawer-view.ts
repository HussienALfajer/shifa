// «صندوقي»'s figures as words (slice A-06-12; drawing `A06Drawer`): a card per currency, blind
// before the count (how many sales and refunds, never their amounts, OD-197; the float and what the
// cashier entered keep their amounts) and with counted, expected and the difference after it, never
// netted across currencies; a movement's kind and amount, «يظهر بعد العدّ» where the API leaves the
// amount out; the approver's view of an uncounted session with the expected balance now («الصناديق»).
// Amounts are the API's minor units; nothing is computed here but their sign.
import type { Currency } from '@shifa/money';
import { formatPrice, type WireMoney } from '../format.ts';
import { amountText } from '../invoice/view.ts';
import { type BillingText, CURRENCY_NAME } from '../text.ts';
import type { SessionCurrency, SessionMovement } from './drawer-data.ts';

export interface CardRow {
  label: string;
  value: string;
}

export interface CardView {
  currency: Currency;
  name: string;
  big: string;
  badge: { tone: 'success' | 'warning' | 'neutral'; label: string } | null;
  rows: CardRow[];
}

const positive = (m: WireMoney): WireMoney => ({ ...m, minor: m.minor.replace(/^-/, '') });

export const isEven = (diff: WireMoney): boolean => /^-?0$/.test(diff.minor);

/** A difference in words: «ناقص 10.00 ل.س», «زائد …» or «مطابق». */
export function differenceText(text: BillingText, diff: WireMoney): string {
  if (isEven(diff)) return text('drawerEven');
  return text(diff.minor.startsWith('-') ? 'drawerShort' : 'drawerOver', {
    amount: amountText(text, positive(diff)),
  });
}

/** A currency's card: blind (counts) before the count, the result after it. */
export function cardOf(text: BillingText, c: SessionCurrency): CardView {
  const currency = c.currency;
  const name = text(CURRENCY_NAME[currency]);
  // Shown only once there is any: cash the offline sync brought after an earlier count, which the
  // expected amount holds now, and after this one, which it does not (A-06-08).
  const late = [
    { label: text('drawerLateTakenIn'), sum: c.lateCounted?.taken },
    { label: text('drawerLateGivenIn'), sum: c.lateCounted?.given },
    { label: text('drawerLateTaken'), sum: c.late?.taken },
    { label: text('drawerLateGiven'), sum: c.late?.given },
  ].flatMap(({ label, sum }) => (sum && !isEven(sum) ? [{ label, value: formatPrice(sum) }] : []));
  if (c.expected !== undefined && c.counted !== null && c.difference !== undefined) {
    const diff = c.difference;
    const even = isEven(diff);
    const big = differenceText(text, diff);
    return {
      currency,
      name,
      big,
      badge: even
        ? { tone: 'success', label: text('drawerEven') }
        : c.overThreshold === true
          ? { tone: 'warning', label: text('drawerAbove') }
          : { tone: 'success', label: text('drawerWithin') },
      rows: [
        { label: text('drawerCounted'), value: formatPrice(c.counted) },
        { label: text('drawerExpected'), value: formatPrice(c.expected) },
        ...late,
      ],
    };
  }
  // Shown only once there is one: most drawers never pay a doctor (A-12-03). Below zero is a payment
  // of an earlier drawer given back into this one.
  const payouts = isEven(c.doctorPayouts)
    ? []
    : [
        {
          label: text(
            c.doctorPayouts.minor.startsWith('-')
              ? 'moveKindDoctorPayoutBack'
              : 'drawerDoctorPayouts',
          ),
          value: formatPrice(positive(c.doctorPayouts)),
        },
      ];
  if (c.expected !== undefined) {
    // The approver's view of an uncounted session (open, sent back, left open): amounts and the
    // expected balance now, nothing counted yet.
    return {
      currency,
      name,
      big: amountText(text, c.expected),
      badge: null,
      rows: [
        { label: text('sessionsExpectedNowLabel'), value: formatPrice(c.expected) },
        { label: text('drawerFloat'), value: formatPrice(c.float) },
        ...(c.sales ? [{ label: text('moveKindSale'), value: formatPrice(c.sales) }] : []),
        ...(c.refunds
          ? [{ label: text('moveKindRefund'), value: formatPrice(positive(c.refunds)) }]
          : []),
        { label: text('drawerExpenses'), value: formatPrice(positive(c.expenses)) },
        { label: text('drawerToSafe'), value: formatPrice(positive(c.safeDeposits)) },
        { label: text('drawerAdjusted'), value: formatPrice(c.floatAdjustments) },
        ...payouts,
        ...late,
      ],
    };
  }
  const sales = text('drawerSales', { count: c.saleCount ?? 0 });
  const refunds = text('drawerRefunds', { count: c.refundCount ?? 0 });
  return {
    currency,
    name,
    big: `${sales} · ${refunds}`,
    badge: null,
    rows: [
      { label: text('drawerFloat'), value: formatPrice(c.float) },
      { label: text('drawerExpenses'), value: formatPrice(positive(c.expenses)) },
      { label: text('drawerToSafe'), value: formatPrice(positive(c.safeDeposits)) },
      { label: text('drawerAdjusted'), value: formatPrice(c.floatAdjustments) },
      ...payouts,
    ],
  };
}

/** The currencies whose difference is above the threshold, by name. */
export function aboveNames(text: BillingText, list: readonly SessionCurrency[]): string[] {
  return list.filter((c) => c.overThreshold === true).map((c) => text(CURRENCY_NAME[c.currency]));
}

/** A movement's kind, with an expense's category when the clinic still has it. */
export function moveKind(
  text: BillingText,
  m: SessionMovement,
  categories: ReadonlyMap<string, string>,
): string {
  switch (m.kind) {
    case 'sale':
      return text('moveKindSale');
    case 'refund':
      return text('moveKindRefund');
    case 'expense': {
      const label = m.categoryId === null ? undefined : categories.get(m.categoryId);
      return label === undefined
        ? text('moveKindExpense')
        : text('moveKindExpenseOf', { category: label });
    }
    case 'safe_deposit':
      return text('moveKindSafe');
    case 'float_adjustment':
      return text('moveKindAdjust');
    case 'change':
      return text('moveKindChange');
    case 'doctor_payout':
      return text(
        m.amount?.minor.startsWith('-') === false
          ? 'moveKindDoctorPayoutBack'
          : 'moveKindDoctorPayout',
      );
  }
}

/** The figure and its currency inside `moveAmount`'s words; null when the API leaves it out. */
export function moveFigure(text: BillingText, m: SessionMovement): string | null {
  return m.amount === undefined ? null : amountText(text, positive(m.amount));
}

/** A movement's amount; «يظهر بعد العدّ» when the API leaves it out (blind, OD-197). */
export function moveAmount(text: BillingText, m: SessionMovement): string {
  const amount = moveFigure(text, m);
  if (m.amount === undefined || amount === null) return text('drawerAfterCount');
  const words =
    m.kind === 'sale'
      ? text('moveTaken', { amount })
      : m.kind === 'refund'
        ? text('moveReturned', { amount })
        : m.kind === 'change'
          ? text('moveGiven', { amount })
          : m.kind === 'float_adjustment' && m.amount.minor.startsWith('-')
            ? `−${amount}`
            : amount;
  return m.nonCash ? text('moveNonCash', { amount: words }) : words;
}
