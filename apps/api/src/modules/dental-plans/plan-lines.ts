// The treatments of a plan with their prices (spec B-02a criteria 6–12; slice B-02-02): those that
// were offered under the terms they were offered with, those of a draft at today's prices. A price
// that was offered holds for its treatment until the last day of its offer. Every sum is
// `@shifa/dental-plans`'.
import type { ServiceDental } from '@shifa/contracts';
import type { Mouth } from '@shifa/dental-chart';
import {
  type Choice,
  countOf,
  grossOf,
  isAsked,
  isOver,
  ownNetOf,
  type Per,
  type PricedItem,
  sameTerms,
  spread,
  stateOfItem,
} from '@shifa/dental-plans';
import type { Discount } from '@shifa/money';
import type { ListedTreatment } from '../billing/index.ts';
import { carriedOut, recordEnded, teethOf, unitsOf } from './plan-chart.ts';
import type { Draft, DraftItem } from './plan-draft.ts';
import type { ItemCharged, KeptItem, KeptPlan } from './plans-store.ts';

export interface PlanLine extends PricedItem {
  readonly serviceId: string;
  readonly name: string;
  readonly plain: string;
  readonly minutes: number;
  readonly lab: boolean;
  readonly consentKind: string | null;
  readonly per: Per;
  readonly priceSource: 'branch' | 'clinic';
  readonly recordIds: readonly string[];
  readonly teeth: readonly number[];
  readonly area: 'mouth' | 'upper' | 'lower' | 'q1' | 'q2' | 'q3' | 'q4' | null;
  /** Its place in the phases it is read with. */
  readonly phase: number;
  readonly doneOn: string | null;
  /** Done though the patient had not said yes. */
  readonly unaccepted: boolean;
  readonly charged: ItemCharged | null;
  /** Not done itself, and other work carried out its record. */
  readonly doneBeside: boolean;
  /** The chart no longer lets it be done, whatever the patient said of it. */
  readonly isOver: boolean;
}

/** The facts a plan is read by: its branch's day and list, and the chart. */
export interface PlanFacts {
  readonly today: string;
  readonly listed: ReadonlyMap<string, ListedTreatment>;
  readonly mouth: Pick<Mouth, 'records'>;
}

export const discountIn = (terms: KeptItem['terms']): Discount | null =>
  terms.discountKind === null || terms.discountValue === null
    ? null
    : { kind: terms.discountKind, value: terms.discountValue };
const choiceIn = ({ choiceId, recommended }: KeptItem['terms']): Choice | null =>
  choiceId === null ? null : { groupId: choiceId, recommended };

/** What of a plan its treatments are read by; one that is made now has none. */
export interface Offered extends Pick<KeptPlan, 'items' | 'offer'> {
  readonly row: Pick<KeptPlan['row'], 'stoppedAt'>;
}

/** One that was offered, as it stands now. */
export function offeredLine(
  item: KeptItem,
  { row, offer }: Pick<Offered, 'row' | 'offer'>,
  { today, mouth }: PlanFacts,
): PlanLine {
  const { terms } = item;
  const doneBeside = item.doneOn === null && carriedOut(mouth, terms.recordIds);
  const isOver = doneBeside || (item.doneOn === null && recordEnded(mouth, terms.recordIds));
  const state = stateOfItem(
    {
      answer: item.answer,
      doneOn: item.doneOn,
      cancelled: item.cancelledAt !== null,
      recordEnded: isOver,
    },
    { stopped: row.stoppedAt !== null, validUntil: item.validUntil, today },
  );
  return {
    ...{ id: item.id, state, serviceId: terms.serviceId, name: terms.name, plain: terms.plain },
    ...{ minutes: terms.minutes, lab: terms.lab, consentKind: terms.consentKind, per: terms.per },
    ...{ priceSource: terms.priceSource, recordIds: terms.recordIds, teeth: terms.teeth },
    ...{ area: terms.area, count: terms.count, currency: terms.currency },
    unitPrice: terms.unitPriceMinor,
    discount: discountIn(terms),
    part: terms.partMinor,
    choice: choiceIn(terms),
    // One taken off keeps the place it had, whatever phases there are now.
    phase: Math.min(item.phase, (offer?.phases.length ?? 1) - 1),
    doneOn: item.doneOn,
    unaccepted: item.doneOn !== null && item.answer !== 'yes',
    ...{ charged: item.charged, doneBeside, isOver },
  };
}

/** Accepted, done with a yes or without one, or on an invoice: its terms stay whatever is offered next. */
const isSettled = (i: KeptItem) =>
  (i.answer === 'yes' || i.doneOn !== null || i.charged !== null) && i.cancelledAt === null;
/** What a new offer asks about: neither settled nor gone, nor the other choice of what is settled. */
export function waitingOf(items: readonly KeptItem[]): KeptItem[] {
  const taken = new Set(items.filter(isSettled).flatMap((i) => i.terms.choiceId ?? []));
  return items.filter(
    (i) =>
      !isSettled(i) &&
      i.cancelledAt === null &&
      i.droppedAt === null &&
      !(i.terms.choiceId !== null && taken.has(i.terms.choiceId)),
  );
}
/** The groups of choices where one is settled. */
export const takenChoices = (items: readonly KeptItem[]): Set<string> =>
  new Set(items.filter(isSettled).flatMap((i) => i.terms.choiceId ?? []));

/** Whether what it was offered for still stands: the same service, before the last day is over. */
export const priceHolds = (
  prior: KeptItem | undefined,
  { serviceId }: Pick<DraftItem, 'serviceId'>,
  today: string,
): prior is KeptItem =>
  prior?.terms.serviceId === serviceId && !isOver({ validUntil: prior.validUntil, today });

/** A treatment that waits, as a draft would hold it unchanged. */
export function draftItemOf({ id, phase, terms }: KeptItem): DraftItem {
  const discount = discountIn(terms);
  return {
    ...{ id, phase, serviceId: terms.serviceId, recordIds: [...terms.recordIds] },
    count: terms.count,
    discount: discount && { ...discount, currency: terms.currency },
    choice: choiceIn(terms),
    again: false,
  };
}

/** The place now of a phase that was offered; of one that is gone, that of the one before it. */
function phaseNow(phases: Draft['phases'], was: number): number {
  const before = phases.flatMap((p, at) =>
    p.was !== null && p.was <= was ? [{ at, was: p.was }] : [],
  );
  return before.toSorted((a, b) => b.was - a.was)[0]?.at ?? 0;
}

const sameChange = (item: DraftItem, prior: KeptItem) =>
  sameTerms(
    { ...item, currency: prior.terms.currency, unitPrice: 0n },
    {
      ...{ serviceId: prior.terms.serviceId, recordIds: prior.terms.recordIds },
      ...{ count: prior.terms.count, currency: prior.terms.currency, unitPrice: 0n },
      ...{ discount: discountIn(prior.terms), choice: choiceIn(prior.terms) },
    },
  );

/** Refused and not changed since: it stays refused, at what it was offered for, and is not asked. */
export const staysRefused = (item: DraftItem, prior: KeptItem | undefined): boolean =>
  prior?.answer === 'no' && !item.again && sameChange(item, prior);

function listedTerms(item: DraftItem, treatment: ListedTreatment) {
  const { dental, priceMinor } = treatment;
  if (priceMinor === null) throw new Error('a plan with a treatment that has no price');
  const { plain, minutes, lab, consentKind, per }: ServiceDental = dental;
  return {
    ...{ serviceId: item.serviceId, name: treatment.name, plain, minutes, lab, consentKind, per },
    ...{ currency: treatment.currency, unitPrice: priceMinor, priceSource: treatment.priceSource },
  };
}

function draftLine(
  item: DraftItem,
  prior: KeptItem | undefined,
  plan: Offered,
  facts: PlanFacts,
): PlanLine {
  if (prior && staysRefused(item, prior)) {
    return { ...offeredLine(prior, plan, facts), phase: item.phase };
  }
  const treatment = facts.listed.get(item.serviceId);
  if (!treatment) throw new Error('a plan with a treatment the list does not have');
  const doneBeside = carriedOut(facts.mouth, item.recordIds);
  const isOver = doneBeside || recordEnded(facts.mouth, item.recordIds);
  const terms = priceHolds(prior, item, facts.today)
    ? offeredLine(prior, plan, facts)
    : {
        ...listedTerms(item, treatment),
        ...{ doneOn: null, unaccepted: false, charged: null },
      };
  const units = unitsOf(facts.mouth, item.recordIds);
  const complete = units.length > 0 && units.length === item.recordIds.length;
  const count = (complete ? countOf(terms.per, units) : 0) || item.count;
  const gross = grossOf({ unitPrice: terms.unitPrice, count, discount: null });
  const own = item.discount;
  const falls =
    own?.kind === 'amount' && (own.currency !== terms.currency || BigInt(own.value) > gross);
  const line: PlanLine = {
    ...terms,
    ...{ id: item.id, count, recordIds: item.recordIds, phase: item.phase, choice: item.choice },
    // As it was offered, where the chart no longer says.
    teeth: complete || !prior ? teethOf(units) : prior.terms.teeth,
    area: complete || !prior ? (units[0]?.area ?? null) : prior.terms.area,
    discount: own === null || falls ? null : { kind: own.kind, value: own.value },
    part: 0n,
    ...{ doneBeside, isOver, state: isOver ? 'impossible' : 'draft' },
  };
  if (!prior) return line;
  const before = offeredLine(prior, plan, facts);
  const net = ownNetOf(line);
  return sameTerms(line, before) ? { ...line, part: before.part < net ? before.part : net } : line;
}

export interface PricedDraft {
  readonly stored: Draft;
  /** On the very terms it was offered on: what it has off was given then, and is not given again. */
  readonly kept: ReadonlySet<string>;
  /** What it holds, in its order. */
  readonly lines: readonly PlanLine[];
  /** The same beside what is settled, taken off or done: what the sums are made of. */
  readonly all: readonly PlanLine[];
  /** Those but what an invoice has without a yes, before the discounts on its totals: what those are
   * measured on. */
  readonly unshared: readonly PlanLine[];
}
/** A draft at what it would be offered for now, with the discounts on its totals shared. */
export function pricedDraft(stored: Draft, plan: Offered, facts: PlanFacts): PricedDraft {
  const waiting = new Set(waitingOf(plan.items).map((i) => i.id));
  const rest = plan.items
    .filter((i) => i.droppedAt === null && !waiting.has(i.id))
    .map((i) => offeredLine(i, plan, facts))
    .map((l) => ({ ...l, phase: phaseNow(stored.phases, l.phase) }));
  const priorOf = (id: string) => plan.items.find((i) => i.id === id);
  const own = stored.items.map((item) => draftLine(item, priorOf(item.id), plan, facts));
  const kept = own.filter((l) => {
    const prior = priorOf(l.id);
    return prior && sameTerms(l, offeredLine(prior, plan, facts));
  });
  // One an invoice has already without a yes is not asked: nothing new is off it.
  const unshared = [...rest.filter((l) => !isAsked(l)), ...own];
  const parts = spread(unshared, stored.totalDiscounts);
  const lines = own.map((l) => ({ ...l, part: l.part + (parts.get(l.id) ?? 0n) }));
  const all = [...rest, ...lines];
  return { stored, kept: new Set(kept.map((l) => l.id)), lines, all, unshared };
}

/** What an offer after the last day would hold with nothing changed (criterion 12). */
export function renewalOf({ items, offer }: Offered): Draft | null {
  if (!offer) return null;
  const { discountReasonCode: reason, discountApprovedBy: by, discountPct: pct } = offer;
  // Of what was offered then, for its reason to be read: it covers nothing new.
  return {
    phases: offer.phases.map((name, was) => ({ name, was })),
    items: waitingOf(items).map((i) => draftItemOf(i)),
    totalDiscounts: [],
    approval: reason === null || by === null ? null : { reason, by, pct, off: [] },
  };
}

/**
 * The draft after what the patient said, or what was taken off: a treatment that is settled or gone
 * leaves it, one that waits again comes back as it was offered. Null once nothing is left to ask.
 */
export function reconciled(
  draft: Draft | null,
  before: readonly KeptItem[],
  after: readonly KeptItem[],
): Draft | null {
  if (!draft) return null;
  const waited = new Set(waitingOf(before).map((i) => i.id));
  const waits = waitingOf(after);
  const waiting = new Set(waits.map((i) => i.id));
  const offered = new Set(after.map((i) => i.id));
  // The choices of a place where one is settled now, those only the draft has too.
  const settled = new Set(after.filter(isSettled).map((i) => i.id));
  const taken = takenChoices(after);
  for (const { id, choice } of draft.items)
    if (choice && settled.has(id)) taken.add(choice.groupId);
  const items = [
    ...draft.items.filter(
      (i) =>
        (!offered.has(i.id) || waiting.has(i.id)) && !(i.choice && taken.has(i.choice.groupId)),
    ),
    ...waits
      .filter((i) => !waited.has(i.id))
      .map((i) => ({ ...draftItemOf(i), phase: phaseNow(draft.phases, i.phase) })),
  ];
  if (items.length === 0 && waits.length === 0) return null;
  const known = new Set(after.flatMap((i) => i.terms.choiceId ?? []));
  return { ...draft, items: items.map((i, at) => wholeChoice(i, at, items, known)) };
}

/** One of a group only the draft has, after others of it went: alone it is no choice, and one is recommended. */
function wholeChoice(
  item: DraftItem,
  at: number,
  items: readonly DraftItem[],
  known: ReadonlySet<string>,
): DraftItem {
  const { choice } = item;
  if (!choice || known.has(choice.groupId)) return item;
  const group = items.filter((o) => o.choice?.groupId === choice.groupId);
  if (group.length === 1) return { ...item, choice: null };
  if (group.some((o) => o.choice?.recommended)) return item;
  return { ...item, choice: { ...choice, recommended: items.indexOf(group[0] ?? item) === at } };
}
