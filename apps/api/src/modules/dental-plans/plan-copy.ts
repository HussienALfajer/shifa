// A plan as its patient reads it (spec B-02a criteria 16 to 19, 21; slice B-02-04): the offer that was
// sent, at its prices, with what stands of each treatment now. A newer offer that was not sent is only
// said to be there: neither its prices nor what it added or left out. No record, diagnosis, note,
// reason nor member but the dentist is in it.
import type { PlanCopy } from '@shifa/contracts';
import { membership, type Tx, tenant } from '@shifa/db';
import { type Listener, placeName } from '@shifa/dental-chart';
import {
  counted,
  grossOf,
  isOver,
  netOf,
  stateOfPlan,
  totalsOf,
  withChoicesMade,
} from '@shifa/dental-plans';
import { AREA_TEXT } from '@shifa/print-templates';
import { eq } from 'drizzle-orm';
import { listenerOf, type ReaderWhyNot } from '../clinical/index.ts';
import { isSayable } from './plan-allowed.ts';
import { bookingsOf, type ItemBooking, NOT_BOOKED } from './plan-bookings.ts';
import { offeredLine, type PlanFacts, type PlanLine } from './plan-lines.ts';
import type { ChartPlans, PlanNow } from './plan-state.ts';
import { moneyOf } from './plan-views.ts';
import {
  historyOf,
  type KeptItem,
  type OfferItemRow,
  type OfferRow,
  type PlanHistory,
} from './plans-store.ts';

type PlanCopyItem = PlanCopy['items'][number];
type Copied = Pick<PlanCopy, 'state' | 'mayAnswer' | 'whyNot'>;
/** One treatment of the copy, before the words. */
interface CopiedItem {
  readonly line: PlanLine;
  readonly state: PlanCopyItem['state'];
  readonly mark: PlanCopyItem['mark'];
  /** Nothing was said of it, and something still can be. */
  readonly waits: boolean;
  readonly mayAnswer: boolean;
}
export interface CopiedPlan extends Copied {
  readonly now: PlanNow;
  readonly offer: OfferRow;
  /** An earlier offer was sent before this one, and not taken back in between. */
  readonly again: boolean;
  readonly items: readonly CopiedItem[];
}

/** What `item` was offered on when `offer` was the latest; undefined: it was not in the plan then. */
function termsAt(
  { offers, terms }: PlanHistory,
  { id, droppedAt }: Pick<KeptItem, 'id' | 'droppedAt'>,
  offer: OfferRow,
): { terms: OfferItemRow; of: OfferRow } | undefined {
  if (droppedAt !== null && droppedAt <= offer.offeredAt) return undefined;
  const upTo = offers.filter((o) => o.version <= offer.version).toReversed();
  for (const of of upTo) {
    const found = terms.find((t) => t.itemId === id && t.offerId === of.id);
    if (found) return { terms: found, of };
  }
  return undefined;
}

/** The treatments of `offer` as they stand: what a newer one asks about them is not in it. */
function linesAt(
  { kept: { items, row } }: PlanNow,
  offer: OfferRow,
  history: PlanHistory,
  facts: PlanFacts,
): { line: PlanLine; validUntil: string }[] {
  const then = items.flatMap((item): KeptItem[] => {
    const at = termsAt(history, item, offer);
    if (!at) return [];
    const { terms, of } = at;
    const { validUntil } = of;
    const isNow = terms.id === item.offerItemId;
    const place = of.id === offer.id ? terms : item;
    return [
      {
        ...{ ...item, terms, validUntil, offerItemId: terms.id },
        answer: isNow ? item.answer : (history.said.get(terms.id) ?? 'open'),
        ...{ phase: place.phase, position: place.position },
      },
    ];
  });
  const sorted = then.toSorted((a, b) => a.phase - b.phase || a.position - b.position);
  const lines = withChoicesMade(sorted.map((i) => offeredLine(i, { row, offer }, facts)));
  return lines.map((line, i) => ({ line, validUntil: sorted[i]?.validUntil ?? '' }));
}

const stateSaid = ({ state }: PlanLine): PlanCopyItem['state'] => {
  if (state === 'draft') throw new Error('a draft in what was sent');
  return state === 'impossible' ? 'cancelled' : state;
};

/** Against the last offer the patient got before this one; undefined: this is the first. */
function markOf(
  line: PlanLine,
  item: KeptItem | undefined,
  before: OfferRow | undefined,
  history: PlanHistory,
): PlanCopyItem['mark'] {
  if (!before || !item || line.state !== 'offered') return null;
  const was = termsAt(history, item, before)?.terms;
  if (!was) return { kind: 'new', was: null };
  const isSame = was.currency === line.currency && was.netMinor === netOf(line);
  return isSame ? null : { kind: 'price_changed', was: moneyOf(was.currency, was.netMinor) };
}

/**
 * `sent`: the offers the patient got, the one they have at the end (`shownOffers`); `reader`: why
 * whoever reads it may answer none of it.
 */
export async function copiedPlan(
  tx: Tx,
  all: ChartPlans,
  planId: string,
  sent: readonly string[],
  reader: ReaderWhyNot,
): Promise<CopiedPlan> {
  const now = all.of(planId);
  const { row, items: kept } = now.kept;
  const history = await historyOf(tx, planId);
  const got = sent.map((id) => history.offers.find((o) => o.id === id));
  const [offer, before] = got.toReversed();
  if (!offer) throw new Error('a plan that was sent without its offer');
  const lines = linesAt(now, offer, history, await all.factsOf(now.kept));
  // Of an archived chart the clinic takes no answer either: whoever asks is sent to it.
  const stopped = row.stoppedAt !== null || all.chart.state !== 'active';
  const newer = offer.version < row.offered;
  const open = !stopped && !newer;
  const own = lines.map((l) => l.line);
  const items = lines.map(({ line, validUntil }): CopiedItem => {
    const state = stateSaid(line);
    const sayable = open && isSayable(line, own) && !isOver({ validUntil, today: now.today });
    return {
      ...{ line, state, waits: sayable && state === 'offered' },
      mayAnswer: sayable && reader === null,
      mark: markOf(
        line,
        kept.find((i) => i.id === line.id),
        before,
        history,
      ),
    };
  });
  const whole = stateOfPlan(own, { stopped, offered: true });
  const has = (state: PlanCopyItem['state']) => items.some((i) => i.state === state);
  const state: PlanCopy['state'] =
    stopped || (whole === 'stopped' && !newer)
      ? 'stopped'
      : newer
        ? 'newer_not_sent'
        : whole === 'completed'
          ? 'completed'
          : items.some((i) => i.waits)
            ? 'open'
            : has('expired')
              ? 'expired'
              : 'answered';
  const mayAnswer = items.some((i) => i.mayAnswer);
  const isLate = lines.every((l) => isOver({ validUntil: l.validUntil, today: now.today }));
  const over =
    state === 'stopped' || state === 'newer_not_sent' ? state : isLate ? 'expired' : null;
  const whyNot = mayAnswer || state === 'completed' ? null : (reader ?? over);
  return { now, offer, again: before !== undefined, items, state, mayAnswer, whyNot };
}

interface Names {
  readonly clinicName: string;
  readonly doctorName: string;
}
export async function namesOn(tx: Tx, dentistMemberId: string): Promise<Names> {
  const [clinic] = await tx.select({ name: tenant.name }).from(tenant);
  const [doctor] = await tx
    .select({ name: membership.displayName })
    .from(membership)
    .where(eq(membership.id, dentistMemberId));
  if (!clinic || !doctor) throw new Error('a plan without its clinic or dentist');
  return { clinicName: clinic.name, doctorName: doctor.name };
}

function itemSaid(
  { line, state, mark, mayAnswer }: CopiedItem,
  to: Listener,
  { appointment }: ItemBooking,
  alone: boolean,
): PlanCopyItem {
  const { id, plain, name, teeth, area, phase, currency, choice, doneOn } = line;
  const [gross, net] = [grossOf(line), netOf(line)];
  return {
    ...{ id, plain, name, phase, state, doneOn, mark, appointment, mayAnswer },
    teeth: teeth.map((tooth) => ({ tooth, words: placeName({ tooth, beside: false }, to) })),
    place: teeth.length === 0 && area !== null ? AREA_TEXT[area] : null,
    net: moneyOf(currency, net),
    before: gross === net ? null : moneyOf(currency, gross),
    choice: alone ? null : choice,
    charged: line.charged !== null,
  };
}

/** The copy in the words its patient, or the parent, reads. */
export async function planCopy(
  tx: Tx,
  all: ChartPlans,
  { now, offer, again, items, state, mayAnswer, whyNot }: CopiedPlan,
): Promise<PlanCopy> {
  const { row } = now.kept;
  const to = listenerOf(all.chart, now.today);
  const bookings = await bookingsOf(tx, [row.id]);
  const lines = items.map((i) => i.line);
  const others = ({ id, choice }: PlanLine) =>
    lines.some((o) => o.id !== id && o.choice?.groupId === choice?.groupId);
  const waiting = counted(lines).filter((l) => l.state === 'offered');
  return {
    ...{ offerNumber: offer.number, answersVersion: row.answersVersion },
    ...(await namesOn(tx, row.dentistMemberId)),
    ...{ validUntil: offer.validUntil, phases: offer.phases.map((name) => ({ name })) },
    items: items.map((i) =>
      itemSaid(i, to, bookings.get(i.line.id) ?? NOT_BOOKED, !others(i.line)),
    ),
    totals: totalsOf(lines).map(({ currency, net, accepted }) => ({
      currency,
      net: moneyOf(currency, net),
      accepted: moneyOf(currency, accepted),
      waiting: moneyOf(
        currency,
        waiting.filter((l) => l.currency === currency).reduce((n, l) => n + netOf(l), 0n),
      ),
    })),
    ...{ again, state, mayAnswer, whyNot },
  };
}
