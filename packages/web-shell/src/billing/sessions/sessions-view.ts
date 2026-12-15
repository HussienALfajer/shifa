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
  const awaitingAbove = sessions.some(
    (s) =>
      s.state === 'awaiting_approval' &&
      s.perCurrency.some((p) => p.currency === c.currency && p.overThreshold === true),
  );
  // A count awaiting approval is counted (`closedCount`) but not closed: it says so first.
  const badge: CardView['badge'] = awaitingAbove
    ? { tone: 'warning', label: text('sessionsDayAwaiting') }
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

/** When it was open: «08:32 حتى 17:40», «منذ 13:00», or the day it was left open. */
export function hoursOf(text: BillingText, s: Session, zone: string, today: string): string {
  const from = timeIn(s.openedAt, zone);
  const end = s.closedAt ?? s.countedAt;
  if (isCounted(s) && end !== null) return text('sessionsHours', { from, to: timeIn(end, zone) });
  if (s.state === 'not_closed') {
    return text('sessionsSinceDay', { date: shortDate(s.branchDay, today), time: from });
  }
  return text('sessionsSince', { time: from });
}

/** The second line: the device, the hours and the state. */
export function detailsOf(
  text: BillingText,
  s: Session,
  zone: string,
  today: string,
): RecordListDetail[] {
  return [
    ...(s.deviceLabel === null ? [] : [{ text: s.deviceLabel }]),
    { text: hoursOf(text, s, zone, today) },
    { badge: text(SESSION_STATE[s.state]), tone: STATE_TONE[s.state] },
  ];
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
