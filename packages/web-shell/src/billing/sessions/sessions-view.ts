// «الصناديق»'s figures as words (slice A-06-12; drawing `A06Sessions`; gaps 40, 41; improvement
// 18): the day's card per currency (the difference of the counted sessions, how many are closed,
// the expected cash still in open drawers, the safe, cash the sync wrote after a count) and a
// session as a row (who, where and when, its state, its result per currency or the expected now,
// its receipts). Never netted across currencies (criterion 24).
import type { BadgeTone, RecordListDetail } from '@shifa/ui';
import { shortDate } from '../../scheduling/format.ts';
import type { Session } from '../drawer/drawer-data.ts';
import { type CardView, differenceText, isEven } from '../drawer/drawer-view.ts';
import { formatPrice, timeIn } from '../format.ts';
import { amountText } from '../invoice/view.ts';
import { type BillingText, CURRENCY_NAME, CURRENCY_SYMBOL, SESSION_STATE } from '../text.ts';
import type { SessionDayCurrency } from './sessions-data.ts';

/** The day's card of one currency. */
export function dayCardOf(
  text: BillingText,
  c: SessionDayCurrency,
  sessions: readonly Session[],
): CardView {
  const allClosed = c.closedCount === c.sessionCount;
  const awaiting = sessions
    .filter((s) => s.state === 'awaiting_approval')
    .flatMap((s) => s.perCurrency.filter((p) => p.currency === c.currency));
  // A count awaiting approval is counted (`closedCount`) but not closed: it says so first, for a
  // difference above the threshold or for cash the sync brought after a count.
  const badge: CardView['badge'] = awaiting.some((p) => p.overThreshold === true)
    ? { tone: 'warning', label: text('sessionsDayAwaiting') }
    : awaiting.some((p) => (p.late ?? p.lateCounted) !== undefined)
      ? { tone: 'warning', label: text('sessionAwaiting') }
      : // Only an earlier session's late cash is shown: nothing of this day to close.
        c.sessionCount === 0
        ? null
        : allClosed
          ? { tone: 'success', label: text('sessionsDayAllClosed') }
          : {
              tone: 'neutral',
              label: text('sessionsDayClosed', { closed: c.closedCount, count: c.sessionCount }),
            };
  return {
    currency: c.currency,
    name: text(CURRENCY_NAME[c.currency]),
    big: differenceText(text, c.difference),
    badge,
    rows: [
      { label: text('sessionsDayExpected'), value: formatPrice(c.closedExpected) },
      { label: text('sessionsDayCounted'), value: formatPrice(c.counted) },
      ...(allClosed ? [] : [{ label: text('sessionsDayOpenNow'), value: formatPrice(c.openNow) }]),
      {
        label: text('sessionsDaySafe'),
        value: formatPrice({ ...c.safeDeposits, minor: c.safeDeposits.minor.replace(/^-/, '') }),
      },
      ...(isEven(c.late) ? [] : [{ label: text('sessionsDayLate'), value: formatPrice(c.late) }]),
    ],
  };
}

const STATE_TONE: Record<Session['state'], BadgeTone> = {
  open: 'success',
  counting: 'warning',
  awaiting_approval: 'warning',
  closed: 'neutral',
  not_closed: 'danger',
};

export const isCounted = (s: Session) => s.state === 'awaiting_approval' || s.state === 'closed';

/** Who, by name; a former member without a name stays readable. */
export const cashierOf = (text: BillingText, s: Session) => s.member.name ?? text('sessionsNoName');

/** The day shown (`viewed`) and the branch's today, to say the day of an earlier session. */
export interface Days {
  zone: string;
  today: string;
  viewed: string;
}

/** When it was open: «08:32 حتى 17:40» (with its day in another day's list), «منذ 13:00». */
export function hoursOf(text: BillingText, s: Session, { zone, today, viewed }: Days): string {
  const from = timeIn(s.openedAt, zone);
  const end = s.closedAt ?? s.countedAt;
  if (isCounted(s) && end !== null) {
    const to = timeIn(end, zone);
    return s.branchDay === viewed
      ? text('sessionsHours', { from, to })
      : text('sessionsHoursDay', { date: shortDate(s.branchDay, today), from, to });
  }
  if (s.state === 'not_closed') {
    return text('sessionsSinceDay', { date: shortDate(s.branchDay, today), time: from });
  }
  return text('sessionsSince', { time: from });
}

/**
 * «قُبض 1,500.00 ل.س · أُعيد 200.00 ل.س»: what the sync brought after the count (`late`), or after
 * an earlier one and so inside this one (`lateCounted`); null without any.
 */
function lateIn(text: BillingText, s: Session, part: 'late' | 'lateCounted'): string | null {
  const moves = s.perCurrency.flatMap(({ [part]: late }) =>
    late === undefined
      ? []
      : [
          ...(isEven(late.taken)
            ? []
            : [text('syncPaid', { amount: amountText(text, late.taken) })]),
          ...(isEven(late.given)
            ? []
            : [text('syncReturned', { amount: amountText(text, late.given) })]),
        ],
  );
  if (moves.length === 0) return null;
  return text(part === 'late' ? 'sessionsLate' : 'sessionsLateIn', { moves: moves.join(' · ') });
}

/** The second line: the device, the hours, the state, and cash the sync brought after a count. */
export function detailsOf(text: BillingText, s: Session, days: Days): RecordListDetail[] {
  const late = [lateIn(text, s, 'lateCounted'), lateIn(text, s, 'late')];
  return [
    ...(s.deviceLabel === null ? [] : [{ text: s.deviceLabel }]),
    { text: hoursOf(text, s, days) },
    { badge: text(SESSION_STATE[s.state]), tone: STATE_TONE[s.state] },
    ...late.flatMap((line) => (line === null ? [] : [{ text: line }])),
  ];
}

/** Its receipts; with none but a late one beside the count, «لا إيصالات» alone would deny that one. */
export function receiptsOf(text: BillingText, s: Session): string {
  return s.receiptCount === 0 && s.perCurrency.some((c) => c.late !== undefined)
    ? text('sessionsNoneBefore')
    : text('sessionsReceipts', { count: s.receiptCount });
}

/** The result per currency once counted, or the expected balance now. */
export function resultOf(text: BillingText, s: Session): string {
  if (isCounted(s)) {
    return s.perCurrency
      .map((c) =>
        c.difference === undefined
          ? text(CURRENCY_SYMBOL[c.currency])
          : isEven(c.difference)
            ? text('sessionsEvenIn', { currency: text(CURRENCY_SYMBOL[c.currency]) })
            : differenceText(text, c.difference),
      )
      .join(' · ');
  }
  const amounts = s.perCurrency.flatMap((c) =>
    c.expected === undefined ? [] : [amountText(text, c.expected)],
  );
  return text('sessionsExpectedNow', { amounts: amounts.join(' · ') });
}
