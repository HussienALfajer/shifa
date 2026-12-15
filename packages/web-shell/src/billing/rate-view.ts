// RatesNow → RateCard (slice A-06-10; drawing `A06Rates`; OD-210): a tile per non-base enabled
// currency with its own state, the clinic's rate beside a branch rate (gap 7), the rate starting
// later today (gap 6), the last rate struck through when there is none today (gap 3), the notice
// of the worst state, the cross rate through the base (improvement 1) and the strip's time line.
import type { RateCardProps, RateCardRate, RateTileState } from '@shifa/ui';
import type { BillingRate, RateNow, RatesNow } from './data.ts';
import { crossText, dayIn, formatRate, hoursBetween, shortDay, timeIn } from './format.ts';
import {
  type BillingText,
  CURRENCY_NAME,
  CURRENCY_SHORT,
  CURRENCY_SYMBOL,
  CURRENCY_UNIT,
} from './text.ts';

const TILE_STATE: Record<RateNow['state'], RateTileState> = {
  fresh: 'fresh',
  stale: 'stale',
  none_today: 'none',
};
const RANK: Record<RateTileState, number> = { fresh: 0, stale: 1, none: 2 };

/** «أمس 17:40», «29/11 16:20» or «17:40» for a rate's time relative to the branch's today. */
function whenOf(text: BillingText, iso: string, now: RatesNow, zone: string): string {
  const day = dayIn(iso, zone);
  const today = dayIn(now.serverTime, zone);
  const time = timeIn(iso, zone);
  if (day === today) return time;
  const yesterday = dayIn(new Date(Date.parse(now.serverTime) - 86_400_000).toISOString(), zone);
  return day === yesterday ? text('yesterday', { time }) : `${shortDay(day)} ${time}`;
}

function nextOf(text: BillingText, now: RatesNow, currency: string, zone: string) {
  const next = now.next.find((r) => r.currency === currency && r.receive !== null);
  if (!next?.receive) return undefined;
  const time = timeIn(next.effectiveAt, zone);
  const receive = formatRate(next.receive);
  const give = formatRate(next.give ?? next.receive);
  return receive === give
    ? text('nextRateOne', { time, receive })
    : text('nextRate', { time, receive, give });
}

function tileOf(text: BillingText, now: RatesNow, t: RateNow, zone: string): RateCardRate {
  const c = t.currency;
  const state = TILE_STATE[t.state];
  const shown: BillingRate | null = t.current ?? t.lastRateBeforeToday;
  const receive = shown?.receive ? formatRate(shown.receive) : '—';
  const give = shown?.give ? formatRate(shown.give) : receive;
  const time = shown ? timeIn(shown.effectiveAt, zone) : '';
  const branch = t.current?.scope === 'branch';
  const name = shown?.authorName ?? null;
  const since =
    state === 'none'
      ? text('lastBefore', { when: shown ? whenOf(text, shown.effectiveAt, now, zone) : '—' })
      : branch
        ? text('sinceBranch', { time, name: name ?? '' })
        : name === null
          ? text('sinceTodayNoName', { time })
          : text('sinceToday', { time, name });
  return {
    currency: c,
    name: text(CURRENCY_NAME[c]),
    symbol: text(CURRENCY_SYMBOL[c]),
    receive,
    give,
    since,
    next: nextOf(text, now, c, zone),
    branchRate: branch,
    state,
    clinicRate: branch && t.clinicRate?.receive ? formatRate(t.clinicRate.receive) : undefined,
  };
}

/** The worst state among the tiles. */
export function worstOf(now: RatesNow): RateTileState {
  return now.rates.reduce<RateTileState>((worst, t) => {
    const s = TILE_STATE[t.state];
    return RANK[s] > RANK[worst] ? s : worst;
  }, 'fresh');
}

export interface RateViewInput {
  text: BillingText;
  now: RatesNow;
  zone: string;
  branchName: string;
  /** Whoever may enter rates is asked to; the others to ask the accountant. */
  manage: boolean;
  /** Offline on the device: when it last took the rates (A-06-13, `A06Rates` `offline`). */
  offlineSince?: string | null;
}

/** The props RateCard takes, for the card on «الحسابات» and the strip on «الدور اليوم». */
export function rateCardProps({
  text,
  now,
  zone,
  branchName,
  manage,
  offlineSince = null,
}: RateViewInput): Omit<RateCardProps, 'variant' | 'onManage' | 'onDetails' | 'convert'> {
  const base = now.base;
  const rates = now.rates.map((t) => tileOf(text, now, t, zone));
  const worst = worstOf(now);
  const nowTime = timeIn(now.serverTime, zone);
  const join = (list: string[]) => list.join(text('and'));
  let notice: RateCardProps['notice'];
  if (worst === 'none') {
    const off = now.rates.filter((t) => t.state === 'none_today');
    notice = {
      title: text('noneTitle'),
      text: `${text('noneText', {
        currencies: join(off.map((t) => text(CURRENCY_SHORT[t.currency]))),
        base: text(CURRENCY_SHORT[base]),
      })} ${text(manage ? 'noneAskManage' : 'noneAskOthers')}`,
    };
  } else if (worst === 'stale') {
    const oldest = now.rates
      .filter((t) => t.state === 'stale' && t.current)
      .map((t) => t.current?.effectiveAt ?? now.serverTime)
      .sort()[0];
    notice = {
      title: text('staleTitle', { hours: hoursBetween(oldest ?? now.serverTime, now.serverTime) }),
      text: text('staleText', { limit: now.staleHours }),
    };
  }
  const tl = now.rates.find((t) => t.currency === 'TRY');
  const sy = now.rates.find((t) => t.currency === 'SYP');
  const cross = tl && sy && base !== 'TRY' && base !== 'SYP' ? crossText(now, 'TRY', 'SYP') : null;
  const first = now.rates[0];
  const firstShown = first?.current ?? first?.lastRateBeforeToday ?? null;
  const stripMeta =
    firstShown === null
      ? undefined
      : worst === 'none'
        ? text('stripLast', { when: whenOf(text, firstShown.effectiveAt, now, zone) })
        : firstShown.authorName === null
          ? text('stripSinceNoName', { time: timeIn(firstShown.effectiveAt, zone) })
          : text('stripSince', {
              time: timeIn(firstShown.effectiveAt, zone),
              name: firstShown.authorName,
            });
  const offline = offlineSince === null ? null : offlineView(text, now, zone, offlineSince);
  return {
    state: offline && worst !== 'none' ? 'offline' : worst,
    branch: branchName,
    base: text(CURRENCY_NAME[base]),
    baseUnit: text(CURRENCY_UNIT[base]),
    asOf: offline?.asOf ?? text('asOfNow', { time: nowTime }),
    rates,
    notice: worst === 'none' ? notice : (offline?.notice ?? notice),
    cross:
      cross === null
        ? undefined
        : text('cross', {
            from: text('shortTRY'),
            base: text(CURRENCY_SHORT[base]),
            value: cross,
            symbol: text('symbolSYP'),
          }),
    footnote: text('footnote'),
    stripMeta: offline?.stripMeta ?? stripMeta,
  };
}

/** The offline words (A-06-13): the last sync, and the rate the device sells at. */
function offlineView(text: BillingText, now: RatesNow, zone: string, syncedAt: string) {
  const first = now.rates.find((t) => t.current !== null)?.current ?? null;
  const time = first === null ? null : timeIn(first.effectiveAt, zone);
  return {
    asOf: text('asOfOffline', { time: timeIn(syncedAt, zone) }),
    notice:
      time === null
        ? undefined
        : { title: text('ratesOfflineTitle'), text: text('ratesOfflineText', { time }) },
    stripMeta: time === null ? undefined : text('stripOffline', { time }),
  };
}
