// Why an agreement, a stop or the end of a row to review was not kept, in the member's words (slice
// B-02-08; the B-02 screen contract's refusals): what they can do about it, and never a code. What the
// plans say already is said as they say it.
import type { ClinicalResult } from '../data.ts';
import type { PlanWords } from '../plans/place.ts';
import { refusedSaid, type Said } from '../plans/said.tsx';
import type { ChargingText } from './words.ts';

export type NotDone = Exclude<ClinicalResult<unknown>, { kind: 'ok' }>;

export function chargingRefused(
  text: ChargingText,
  { text: plansText, money }: Pick<PlanWords, 'text' | 'money'>,
  result: NotDone,
  /** Treatments by their id, for a refusal that is of some of them. */
  named: (ids: readonly string[]) => string = () => '',
): Said {
  if (result.kind === 'noAnswer') return refusedSaid(plansText, result, named);
  const { code, reasons, error } = result;
  const say = (words: string, tone: Said['tone'] = 'danger'): Said => ({ tone, words });
  switch (code) {
    case 'stale':
      return say(text('refusedStale'), 'warning');
    case 'item_charged':
    case 'item_not_accepted':
      return say(text('refusedItems', { what: named(error.itemIds ?? []) }), 'warning');
    case 'does_not_add_up': {
      const { difference } = error;
      if (difference === undefined) break;
      const minor = difference.minor.replace(/^-/, '');
      return say(text('refusedAdds', { amount: money({ ...difference, minor }) }));
    }
    case 'currency_off':
      return say(text('refusedCurrency'));
    case 'invoice_full':
      return say(text('refusedFull'));
    case 'device_required':
      return say(text('refusedDevice'));
    case 'no_open_session':
      return say(text('refusedNoDrawer'));
    case 'drawer_short':
      return say(text('refusedDrawerShort'));
    case 'session_awaiting_approval':
      return say(text('refusedDrawerWaits'));
    case 'session_past_day':
      return say(text('refusedDrawerOld'));
    case 'no_rate_today':
      return say(text('refusedRate'));
    case 'refund_forbidden':
      return say(text('refusedRefund'));
    case 'forbidden':
      return say(text('refusedForbidden'));
  }
  if (reasons.includes('past_due_date')) return say(text('refusedPast'));
  return refusedSaid(plansText, result, named);
}
