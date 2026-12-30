// What the server of the tests keeps of a patient's plans, and how it answers a read (slice B-02-03);
// `b02-plans-server.ts` writes in it. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import {
  fitsRecords,
  type Held,
  heldRecords,
  heldTogether,
  type PlanState,
  stateOfPlan,
} from '@shifa/dental-plans';
import { must } from './a03-support.ts';
import { TODAY } from './a04s-support.ts';
import { DIMA, SAMER } from './a05-board-support.ts';
import { type FakeMouth } from './b01-teeth-support.ts';
import {
  askedIn,
  draftView,
  type Facts,
  itemView,
  type Kept,
  type Line,
  offeredLine,
  type Priced,
  plannedPlaces,
  pricedDraft,
  renewalOf,
  type Treatment,
  totalsIn,
} from './b02-plans-lines.ts';

export type Plan = Schemas['DentalPlan'];
export type PatientPlans = Schemas['PatientPlans'];

/** What the server refuses with. */
export class Refused extends Error {
  readonly status: number;
  readonly code: string;
  readonly extra: Record<string, unknown>;
  constructor(status: number, code: string, extra: Record<string, unknown> = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}
export const invalid = (code: string) =>
  new Refused(400, 'validation_failed', {
    details: [{ path: 'body', code: 'invalid_value', reason: code }],
  });

export const ME: Schemas['PlanDentist'] = { id: SAMER.memberId, name: SAMER.name, active: true };
export const COLLEAGUE: Schemas['PlanDentist'] = {
  id: DIMA.memberId,
  name: DIMA.name,
  active: true,
};

/** What of a plan the patient's app has (B-02-05). */
export interface InApp {
  /** The offer that was sent; null: taken back. */
  offer: string | null;
  version: number;
  at: string;
  openedAt: string | null;
}
type DeskPlan = Schemas['DeskPlan'];

interface Now {
  readonly lines: readonly Line[];
  readonly state: PlanState;
  readonly draft: Priced | null;
  readonly renewal: Priced | null;
  readonly holds: Held;
}

/** What it cost before its discount; null without one. */
function beforeOf({ unitPrice, net, count }: Schemas['PlanItem']): Schemas['Money'] | null {
  if (unitPrice === undefined) return null;
  const minor = String(BigInt(unitPrice.minor) * BigInt(count));
  return minor === net?.minor ? null : { currency: unitPrice.currency, minor };
}

export class PlansBook {
  readonly mouth: FakeMouth;
  readonly kept: Kept[] = [];
  treatments: Treatment[];
  today = TODAY;
  /** Of the member who asks. */
  me: Schemas['PlanDentist'] = ME;
  prices = true;
  writes = true;
  answersToo = true;
  pack = true;
  /** The clinic's limit of a discount, and whether this member may go above it. */
  limit = '10';
  above = false;
  minor = false;
  /** Whether the patient has an account that reads the chart, and this member may send to it. */
  account: Plan['app']['account'] = 'linked';
  sends = true;
  /** The member who asks is of reception. */
  atDesk = false;
  readonly inApp = new Map<string, InApp>();
  /** By treatment: the appointment that stands, and the last one the patient did not come to. */
  readonly booked = new Map<string, Schemas['PlanItemBooking']>();
  readonly missed = new Map<string, string>();
  /** By treatment: the invoice it is on (B-02-08; `b02-money-server.ts`). */
  readonly charged = new Map<string, NonNullable<Schemas['PlanItem']['charged']>>();
  /** What the member may of the money: agree on installments, and take a treatment off an invoice. */
  agrees = false;
  reduces = false;

  constructor(mouth: FakeMouth, treatments: readonly Treatment[]) {
    this.mouth = mouth;
    this.treatments = [...treatments];
  }

  protected get facts(): Facts {
    const listed = new Map(this.treatments.map((t) => [t.serviceId, t]));
    return { today: this.today, mouth: this.mouth.mouth, listed };
  }

  now(plan: Kept): Now {
    const facts = this.facts;
    const lines = plan.items.filter((i) => !i.dropped).map((i) => offeredLine(i, plan, facts));
    const stopped = plan.stopped !== null;
    const state = stateOfPlan(lines, { stopped, offered: plan.offer !== null });
    const draft = plan.draft && pricedDraft(plan.draft, plan, facts);
    const again = !stopped && !draft && lines.some((l) => l.state === 'expired');
    const renewal = again ? renewalOf(plan) : null;
    return {
      ...{ lines, state, draft, renewal: renewal && pricedDraft(renewal, plan, facts) },
      holds: heldRecords({
        ...{ stopped, state, items: lines },
        draft: draft?.lines.filter((l) => l.state !== 'declined') ?? [],
      }),
    };
  }
  held(): Schemas['HeldRecord'][] {
    const held = heldTogether(this.kept.map((p) => this.now(p).holds));
    return this.kept.flatMap(({ id, name }, i) =>
      [...(held[i] ?? [])].map((recordId) => ({ recordId, planId: id, planName: name })),
    );
  }

  app(plan: Kept): Plan['app'] {
    const has = this.inApp.get(plan.id);
    const shown = this.account === 'none' ? 'waiting_account' : 'shown';
    const mine = this.writes && this.sends && plan.dentist.id === this.me.id;
    const { offer } = plan;
    const stands = offer !== null && plan.stopped === null && this.today <= offer.validUntil;
    const maySend = mine && this.pack && stands && has?.offer !== offer.number;
    return {
      state: has === undefined ? 'hidden' : has.offer === null ? 'withdrawn' : shown,
      ...{ how: has ? 'by_doctor' : null, at: has?.at ?? null, byName: has ? ME.name : null },
      ...{ openedAt: has?.openedAt ?? null, earlierOpenedAt: null, version: has?.version ?? 0 },
      allowed: [
        ...(maySend ? (['show'] as const) : []),
        ...(mine && has && has.offer !== null ? (['hide'] as const) : []),
      ],
      ...{ sentOffer: has?.offer ?? null, account: this.account },
    };
  }

  view(plan: Kept): Plan {
    const now = this.now(plan);
    const { offer } = plan;
    const own = this.writes && plan.stopped === null && plan.dentist.id === this.me.id;
    const open = plan.stopped === null && this.answersToo && this.pack;
    // One that was done or is on an invoice settled every way of its place (`isSayable`).
    const settles = (l: Line) => this.charged.has(l.id) || l.state === 'done';
    const isSettled = (l: Line) =>
      this.charged.has(l.id) ||
      (l.choice !== null &&
        now.lines.some((o) => o.choice?.groupId === l.choice?.groupId && settles(o)));
    const answerable = (l: Line) => {
      const { id, state } = l;
      return (
        open &&
        !isSettled(l) &&
        ['offered', 'accepted', 'declined'].includes(state) &&
        this.today <= (plan.items.find((i) => i.line.id === id)?.validUntil ?? '')
      );
    };
    const left = now.lines.filter((l) => l.state !== 'done' && l.state !== 'cancelled');
    const isOn = ({ id }: Line) => this.charged.has(id);
    const isOpen = offer !== null && plan.stopped === null;
    const agreeable = now.lines.some((l) => l.state === 'accepted' && !isOn(l));
    const next = now.draft ?? now.renewal;
    const app = this.app(plan);
    const allowed: Plan['allowed'] = [
      ...(own ? (['write'] as const) : []),
      ...(own && next && askedIn(next).length > 0 ? (['offer'] as const) : []),
      ...(offer && now.lines.some(answerable) ? (['answer'] as const) : []),
      ...(app.allowed.includes('show') ? (['send'] as const) : []),
      ...(own && (left.some((l) => !isOn(l)) || plan.draft) ? (['stop'] as const) : []),
      ...(this.agrees && isOpen && agreeable ? (['agree'] as const) : []),
      ...(this.reduces && isOpen && left.some(isOn) ? (['reduce'] as const) : []),
      ...(this.writes && !own && plan.stopped === null ? (['take_over'] as const) : []),
    ];
    const items = now.lines.map((l) => ({
      ...itemView(l, this.prices, [
        ...(offer && answerable(l) ? (['answer'] as const) : []),
        ...(own && left.includes(l) ? (['stop'] as const) : []),
      ]),
      appointment: this.booked.get(l.id) ?? null,
      charged: this.charged.get(l.id) ?? null,
    }));
    const first = now.draft && draftView(now.draft, this.prices);
    const body = offer
      ? {
          phases: offer.phases.map((name) => ({ name })),
          items,
          ...(this.prices
            ? { totals: totalsIn(now.lines), totalDiscounts: offer.totalDiscounts }
            : {}),
          discountReasonCode: offer.reason,
        }
      : must(first, 'a draft');
    const { number, offeredAt, validUntil, documentId } = offer ?? {};
    return {
      ...{ id: plan.id, version: plan.version, name: plan.name, state: now.state },
      ...{ dentist: plan.dentist, branchId: plan.branchId },
      ...body,
      offer: offer && ({ number, offeredAt, validUntil, documentId } as Schemas['PlanOffer']),
      answersVersion: plan.answersVersion,
      draftOf: offer && first,
      renewal: now.renewal && draftView(now.renewal, this.prices),
      app,
      ...{ answers: plan.answers, stopped: plan.stopped, allowed },
    };
  }

  /** The same plan at reception: no draft, record, note, reason nor what is counted. */
  deskView(plan: Kept): DeskPlan {
    const { offer, items, totals, answers, dentist, ...of } = this.view(plan);
    const { number, documentId, validUntil } = must(offer, 'an offer');
    const [last] = answers;
    return {
      ...{ id: of.id, version: of.version, name: of.name, state: of.state },
      ...{ branchId: of.branchId, phases: of.phases },
      allowed: of.allowed.filter((a) => a === 'agree' || a === 'reduce'),
      ...{ dentistName: dentist.name, dentistMemberId: dentist.active ? dentist.id : null },
      ...{ offerNumber: number, documentId, validUntil, answersVersion: of.answersVersion },
      answered: last ? { at: last.at, how: last.how, byName: last.byName } : null,
      items: items.map((i) => ({
        ...{ id: i.id, name: i.name, teeth: i.teeth, area: i.area, phase: i.phase },
        ...{ choice: i.choice, state: i.state, minutes: i.minutes, doneOn: i.doneOn },
        ...{ charged: i.charged !== null, unaccepted: i.unaccepted },
        ...{ appointment: i.appointment, missedAt: this.missed.get(i.id) ?? null },
        ...(i.net === undefined ? {} : { net: i.net, before: beforeOf(i) }),
      })),
      ...(totals === undefined ? {} : { totals }),
    };
  }
  desk(): Schemas['DeskPlans'] {
    const { plans } = this.read();
    return {
      plans: plans.filter((p) => p.offer !== null).map((p) => this.deskView(this.of(p.id))),
    };
  }

  read(): PatientPlans {
    const over = (p: Kept) => {
      const { state, draft } = this.now(p);
      return (
        state === 'stopped' ||
        (['completed', 'declined', 'expired'].includes(state) && draft === null)
      );
    };
    const held = this.held();
    const taken = new Set(held.map((h) => h.recordId));
    const treatments = this.pack ? this.treatments : [];
    return {
      plans: [...this.kept.filter((p) => !over(p)), ...this.kept.filter(over)].map((p) =>
        this.view(p),
      ),
      treatments: treatments.map(({ price, priceSource, ...t }) =>
        this.prices && price && priceSource ? { ...t, price, priceSource } : t,
      ),
      free: plannedPlaces(this.mouth.mouth)
        .filter((p) => !p.recordIds.some((id) => taken.has(id)))
        .map(({ recordIds, units }) => {
          const first = must(units[0], 'a unit');
          return {
            recordIds,
            item: first.values.item,
            detail: first.values.detail as Schemas['ToothDetail'] | null,
            teeth: units.flatMap((u) => u.tooth ?? []),
            area: first.area,
            serviceIds: treatments
              .filter((t) => fitsRecords(t.dental, units))
              .map((t) => t.serviceId),
          };
        }),
      held,
      mayWrite: this.writes && this.pack,
    };
  }

  of = (id: string): Kept =>
    must(
      this.kept.find((p) => p.id === id),
      'a plan',
    );
  get first(): Kept {
    return must(this.kept[0], 'a plan');
  }
}
