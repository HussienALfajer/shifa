// The treatments of a plan on the server of the tests (slice B-02-03): the rules of apps/api's
// `plan-lines.ts` in short, over @shifa/dental-plans, so that the screens are tested against sums and
// states that are worked out and not made up.
import type { Schemas } from '@shifa/api-client-ts';
import { type Mouth, unitsWith } from '@shifa/dental-chart';
import {
  type Choice,
  countOf,
  grossOf,
  isAsked,
  isOver,
  netOf,
  ownDiscountOf,
  ownNetOf,
  type PricedItem,
  sameTerms,
  spread,
  stateOfItem,
  type TotalDiscount,
  totalsOf,
} from '@shifa/dental-plans';
import type { Currency, Discount } from '@shifa/money';

export type Treatment = Schemas['PlanTreatment'];
export type Line = Omit<PricedItem, 'choice'> & {
  readonly choice: Choice | null;
  readonly serviceId: string;
  readonly name: string;
  readonly plain: string;
  readonly minutes: number;
  readonly per: Schemas['TreatmentPer'];
  readonly recordIds: readonly string[];
  readonly teeth: readonly number[];
  readonly area: Schemas['MouthArea'] | null;
  readonly phase: number;
  readonly doneOn: string | null;
};
/** One that was offered: the line it was offered as, and what became of it. */
export interface Offered {
  readonly line: Line;
  answer: Schemas['PlanAnswer'];
  doneOn: string | null;
  cancelled: boolean;
  /** Left out by a later offer. */
  dropped: boolean;
  validUntil: string;
}
export type DraftItem = Omit<Schemas['PlanItemInput'], 'count' | 'again'> & {
  count: number;
  again: boolean;
};
export interface Draft {
  phases: { name: string | null; was: number | null }[];
  items: DraftItem[];
  totalDiscounts: Schemas['PlanTotalDiscount'][];
  reason: Schemas['DiscountReasonCode'] | null;
}
export interface Kept {
  readonly id: string;
  version: number;
  name: string;
  dentist: Schemas['PlanDentist'];
  readonly branchId: string;
  offer:
    | (Schemas['PlanOffer'] &
        Pick<Draft, 'totalDiscounts' | 'reason'> & { phases: (string | null)[] })
    | null;
  items: Offered[];
  draft: Draft | null;
  answersVersion: number;
  answers: Schemas['PlanAnswerRow'][];
  stopped: Schemas['PlanStopped'] | null;
}
export interface Facts {
  readonly today: string;
  readonly mouth: Mouth;
  readonly listed: ReadonlyMap<string, Treatment>;
}

const unitsOf = (mouth: Mouth, ids: readonly string[]) =>
  ids.flatMap((id) => mouth.records.find((r) => r.id === id) ?? []);
const ended = (mouth: Mouth, ids: readonly string[]) =>
  unitsOf(mouth, ids).some(
    ({ ended: end, values }) =>
      end !== null && end.how !== 'done' && (end.how !== 'replaced' || values.status === 'planned'),
  );

/** The planned records that stand, a bridge as one. */
export function plannedPlaces({ records }: Mouth) {
  const seen = new Set<string>();
  return records.flatMap((r) => {
    if (r.ended !== null || r.values.status !== 'planned' || r.values.referred || seen.has(r.id))
      return [];
    const units = unitsWith(records, r).filter((u) => u.ended === null);
    for (const u of units) seen.add(u.id);
    return [{ recordIds: units.map((u) => u.id), units }];
  });
}

export function offeredLine(item: Offered, plan: Pick<Kept, 'stopped'>, facts: Facts): Line {
  const { line, answer, doneOn, cancelled, validUntil } = item;
  const recordEnded = ended(facts.mouth, line.recordIds);
  const state = stateOfItem(
    { answer, doneOn, cancelled, recordEnded },
    { stopped: plan.stopped !== null, validUntil, today: facts.today },
  );
  return { ...line, state, doneOn };
}
const isSettled = (i: Offered) => i.answer === 'yes' && !i.cancelled;
export function waitingOf(items: readonly Offered[]): Offered[] {
  const taken = takenChoices(items);
  return items.filter(
    (i) =>
      !isSettled(i) &&
      !i.cancelled &&
      !i.dropped &&
      !(i.line.choice !== null && taken.has(i.line.choice.groupId)),
  );
}
export const takenChoices = (items: readonly Offered[]) =>
  new Set(items.filter(isSettled).flatMap((i) => i.line.choice?.groupId ?? []));

export const draftItemOf = ({ line }: Offered): DraftItem => ({
  ...{ id: line.id, serviceId: line.serviceId, recordIds: [...line.recordIds], count: line.count },
  ...{ phase: line.phase, discount: line.discount, choice: line.choice, again: false },
});

const minorOf = (price: Schemas['Money'] | undefined) => BigInt(price?.minor ?? '0');
function draftLine(item: DraftItem, prior: Offered | undefined, plan: Kept, facts: Facts): Line {
  const before = prior && offeredLine(prior, plan, facts);
  if (prior && before && staysRefused(item, prior)) return { ...before, phase: item.phase };
  const treatment = facts.listed.get(item.serviceId);
  const holds =
    before?.serviceId === item.serviceId &&
    !isOver({ validUntil: prior?.validUntil ?? '', today: facts.today });
  if (!holds && !treatment) throw new Error('a treatment the list does not have');
  const listed = {
    serviceId: item.serviceId,
    name: treatment?.name ?? '',
    plain: treatment?.dental.plain ?? '',
    minutes: treatment?.dental.minutes ?? 0,
    per: treatment?.dental.per ?? ('tooth' as const),
    currency: (treatment?.price?.currency ?? 'USD') as Currency,
    unitPrice: minorOf(treatment?.price),
    doneOn: null,
  };
  const terms = holds ? before : listed;
  const units = unitsOf(facts.mouth, item.recordIds);
  const line: Line = {
    ...terms,
    ...{ id: item.id, recordIds: item.recordIds, phase: item.phase, choice: item.choice },
    count: (units.length > 0 ? countOf(terms.per, units) : 0) || item.count,
    teeth: units.flatMap((u) => u.tooth ?? []),
    area: units[0]?.area ?? null,
    discount: item.discount as Discount | null,
    part: 0n,
    state: ended(facts.mouth, item.recordIds) ? 'impossible' : 'draft',
  };
  if (!before || !sameTerms(line, before)) return line;
  const net = ownNetOf(line);
  return { ...line, part: before.part < net ? before.part : net };
}
/** Refused and not changed since: not asked again. */
export const staysRefused = (item: DraftItem, prior: Offered | undefined): boolean =>
  prior?.answer === 'no' &&
  !item.again &&
  sameTerms(
    { ...item, discount: item.discount as Discount | null, currency: 'USD', unitPrice: 0n },
    { ...prior.line, currency: 'USD', unitPrice: 0n },
  );

function phaseNow(phases: Draft['phases'], was: number): number {
  const before = phases.flatMap((p, at) => (p.was !== null && p.was <= was ? [{ at, ...p }] : []));
  return before.toSorted((a, b) => (b.was ?? 0) - (a.was ?? 0))[0]?.at ?? 0;
}

export interface Priced {
  readonly stored: Draft;
  readonly lines: readonly Line[];
  readonly all: readonly Line[];
  readonly unshared: readonly Line[];
}
export function pricedDraft(stored: Draft, plan: Kept, facts: Facts): Priced {
  const waiting = new Set(waitingOf(plan.items));
  const rest = plan.items
    .filter((i) => !i.dropped && !waiting.has(i))
    .map((i) => offeredLine(i, plan, facts))
    .map((l) => ({ ...l, phase: phaseNow(stored.phases, l.phase) }));
  const own = stored.items.map((item) =>
    draftLine(
      item,
      plan.items.find((i) => i.line.id === item.id),
      plan,
      facts,
    ),
  );
  const unshared = [...rest, ...own];
  const parts = spread(unshared, stored.totalDiscounts as TotalDiscount[]);
  const lines = own.map((l) => ({ ...l, part: l.part + (parts.get(l.id) ?? 0n) }));
  return { stored, lines, all: [...rest, ...lines], unshared };
}
export const askedIn = ({ lines }: Priced) => lines.filter(isAsked);

export function renewalOf({ items, offer }: Kept): Draft | null {
  if (!offer) return null;
  return {
    phases: offer.phases.map((name, was) => ({ name, was })),
    items: waitingOf(items).map(draftItemOf),
    totalDiscounts: [],
    reason: offer.reason,
  };
}
/** The draft once something of the plan was settled or taken off; null when nothing is left. */
export function reconciled(
  draft: Draft | null,
  before: ReadonlySet<Offered>,
  { items: after }: Kept,
): Draft | null {
  if (!draft) return null;
  const waits = waitingOf(after);
  const taken = takenChoices(after);
  const items = [
    ...draft.items.filter(
      (i) =>
        (!after.some((o) => o.line.id === i.id) || waits.some((w) => w.line.id === i.id)) &&
        !(i.choice && taken.has(i.choice.groupId)),
    ),
    ...waits
      .filter((w) => !before.has(w))
      .map((w) => ({ ...draftItemOf(w), phase: phaseNow(draft.phases, w.line.phase) })),
  ];
  return items.length === 0 && waits.length === 0 ? null : { ...draft, items };
}

export const money = (currency: Currency, minor: bigint): Schemas['Money'] => ({
  currency,
  minor: minor.toString(),
});
export const totalsIn = (lines: readonly Line[]): Schemas['PlanTotal'][] =>
  totalsOf(lines).map(({ currency, before, net, accepted }) => ({
    currency,
    before: money(currency, before),
    net: money(currency, net),
    accepted: money(currency, accepted),
  }));
export function itemView(
  line: Line,
  prices: boolean,
  allowed: Schemas['PlanItem']['allowed'],
): Schemas['PlanItem'] {
  const { id, name, plain, area, phase, choice, state, minutes, serviceId, count, per } = line;
  const { currency, discount, doneOn } = line;
  return {
    ...{ id, name, plain, area, phase, choice, state, minutes, serviceId, count, per, doneOn },
    teeth: [...line.teeth],
    recordIds: [...line.recordIds],
    allowed,
    ...(prices
      ? {
          unitPrice: money(currency, line.unitPrice),
          priceSource: 'clinic',
          discount: discount && { ...discount, amount: money(currency, ownDiscountOf(line)) },
          part: money(currency, line.part),
          net: money(currency, netOf(line)),
        }
      : {}),
  };
}
export const draftView = (
  { stored, lines, all }: Priced,
  prices: boolean,
): Schemas['PlanDraft'] => ({
  phases: stored.phases,
  items: lines.map((l) => itemView(l, prices, [])),
  ...(prices ? { totals: totalsIn(all), totalDiscounts: stored.totalDiscounts } : {}),
  discountReasonCode: prices ? stored.reason : null,
});
/** The paper of an offer, as the server freezes it. */
export function paperOf({ stored, all }: Priced, validUntil: string): Schemas['PlanPaper'] {
  const shown = all.filter((l) => l.state === 'accepted' || isAsked(l));
  return {
    validUntil,
    phases: stored.phases.map(({ name }) => ({ name })),
    items: shown.map((l) => ({
      ...{ phase: l.phase, name: l.name, teeth: [...l.teeth], area: l.area, per: l.per },
      ...{ count: l.count, choice: l.choice, accepted: l.state === 'accepted' },
      unitPrice: money(l.currency, l.unitPrice),
      discount: money(l.currency, grossOf(l) - netOf(l)),
      net: money(l.currency, netOf(l)),
    })),
    totals: totalsIn(shown).map(({ currency, before, net }) => ({ currency, before, net })),
  };
}
