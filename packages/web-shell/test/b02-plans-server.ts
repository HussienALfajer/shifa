// The dental plans of a patient on a server of its own (slice B-02-03): reads and writes as the API does
// (contracts of `dental-plans.ts`; apps/api `modules/dental-plans`), on the mouth of a FakeMouth, with
// the refusals the screens answer to. The contract test parses what it answers. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import {
  discountShareOf,
  fitsRecords,
  grossOf,
  isAsked,
  isOver,
  isSignature,
  needsNoRecord,
  netOf,
} from '@shifa/dental-plans';
import { dec, discountFits } from '@shifa/money';
import { addDays } from '../src/appointments/time.ts';
import { must } from './a03-support.ts';
import { HEAD, IMAGES, paper } from './a08-documents-support.ts';
import { nextId } from './b01-teeth-support.ts';
import { invalid, type Plan, PlansBook, Refused } from './b02-plans-book.ts';
import {
  askedIn,
  type Draft,
  type Kept,
  type Offered,
  type Priced,
  paperOf,
  plannedPlaces,
  pricedDraft,
  reconciled,
  staysRefused,
  waitingOf,
} from './b02-plans-lines.ts';

export { COLLEAGUE, ME, Refused } from './b02-plans-book.ts';

const NOW = '2026-12-03T08:10:00.000Z';

export class FakePlans extends PlansBook {
  readonly #commands = new Map<string, string>();
  #offers = 317;

  /** `write` once for each command; the plan as it is now. */
  #once(commandId: string, write: () => Kept): Plan {
    const before = this.#commands.get(commandId);
    if (before !== undefined) return this.view(this.of(before));
    const plan = write();
    this.#commands.set(commandId, plan.id);
    return this.view(plan);
  }
  #open(id: string, expectVersion: number, own = true): Kept {
    const plan = this.of(id);
    if (own && plan.dentist.id !== this.me.id) throw new Refused(403, 'forbidden');
    if (plan.stopped) throw new Refused(409, 'plan_stopped');
    if (plan.version !== expectVersion) throw new Refused(409, 'stale');
    return plan;
  }

  make({ commandId, name, branchId, records }: Schemas['MakePlanRequest']): Plan {
    return this.#once(commandId, () => {
      const plan: Kept = {
        ...{ id: nextId(), version: 1, name, dentist: this.me, branchId, offer: null, items: [] },
        ...{ draft: null, answersVersion: 0, answers: [], stopped: null },
      };
      plan.draft = this.#checked(plan, {
        phases: [{ name: null, was: null }],
        items: records.map((r) => ({
          ...{ id: nextId(), ...r, phase: 0, discount: null, choice: null },
        })),
        ...{ totalDiscounts: [], discountReasonCode: null },
      });
      this.kept.unshift(plan);
      return plan;
    });
  }

  save(id: string, body: Schemas['SavePlanRequest']): Plan {
    return this.#once(body.commandId, () => {
      const plan = this.#open(id, body.expectVersion);
      plan.draft = this.#checked(plan, body);
      plan.name = body.name;
      plan.version += 1;
      return plan;
    });
  }

  #checked(
    plan: Kept,
    asked: Pick<
      Schemas['SavePlanRequest'],
      'phases' | 'items' | 'totalDiscounts' | 'discountReasonCode'
    >,
  ): Draft {
    const facts = this.facts;
    const places = plannedPlaces(facts.mouth);
    const waiting = waitingOf(plan.items);
    const items = asked.items.map(({ count, again, ...item }) => {
      const offered = plan.items.find((i) => i.line.id === item.id);
      if (offered && !waiting.includes(offered)) throw invalid('item_settled');
      const treatment = facts.listed.get(item.serviceId);
      if (!treatment?.price && offered?.line.serviceId !== item.serviceId)
        throw invalid('no_price');
      const place = places.find(
        (p) =>
          p.recordIds.length === item.recordIds.length &&
          p.recordIds.every((r) => item.recordIds.includes(r)),
      );
      const known = offered ?? plan.draft?.items.some((d) => d.id === item.id);
      if (item.recordIds.length === 0) {
        if (treatment && !needsNoRecord(treatment.dental)) throw invalid('record_needed');
      } else if (!known && !(place && treatment && fitsRecords(treatment.dental, place.units)))
        throw new Refused(409, 'record_changed', { recordIds: item.recordIds });
      return { ...item, count: count ?? 1, again: again === true };
    });
    for (const { choice, phase } of items) {
      if (choice === null) continue;
      const group = items.filter((i) => i.choice?.groupId === choice.groupId);
      const was = plan.items.some((i) => i.line.choice?.groupId === choice.groupId);
      const size = group.length >= 2 && group.length <= 3;
      const one = group.filter((i) => i.choice?.recommended).length === 1;
      if (!((size && one) || (was && group.length === 1)) || group.some((i) => i.phase !== phase))
        throw invalid('choice_size');
    }
    const mine = items
      .filter(
        (i) =>
          !staysRefused(
            i,
            plan.items.find((o) => o.line.id === i.id),
          ),
      )
      .flatMap((i) => i.recordIds);
    const held = this.held().filter((h) => h.planId !== plan.id && mine.includes(h.recordId));
    if (held.length > 0) throw new Refused(409, 'record_held', { held });
    const draft: Draft = {
      ...{ phases: asked.phases, items, totalDiscounts: asked.totalDiscounts },
      reason: asked.discountReasonCode,
    };
    const { lines, unshared } = pricedDraft(draft, plan, facts);
    lines.forEach((line, i) => {
      const discount = items[i]?.discount ?? null;
      if (discount && !discountFits(discount, grossOf(line))) throw invalid('discount_value');
    });
    const share = discountShareOf(unshared.filter(isAsked), asked.totalDiscounts);
    if (share.greaterThan(dec(this.limit))) {
      if (!this.above) throw new Refused(403, 'discount_limit', { limitPct: this.limit });
      if (asked.discountReasonCode === null) throw invalid('reason_required');
    } else draft.reason = null;
    return draft;
  }

  discard(id: string, { commandId, expectVersion }: Schemas['PlanWriteRequest']): Plan {
    return this.#once(commandId, () => {
      const plan = this.#open(id, expectVersion);
      if (!plan.offer || !plan.draft) throw new Refused(409, 'stale');
      plan.draft = null;
      plan.version += 1;
      return plan;
    });
  }
  takeOver(id: string, { commandId, expectVersion }: Schemas['PlanWriteRequest']): Plan {
    return this.#once(commandId, () => {
      const plan = this.#open(id, expectVersion, false);
      plan.dentist = this.me;
      plan.version += 1;
      return plan;
    });
  }

  offer(id: string, body: Schemas['OfferPlanRequest']): Plan {
    return this.#once(body.commandId, () => {
      const plan = this.#open(id, body.expectVersion);
      const now = this.now(plan);
      const next = now.draft ?? now.renewal;
      const asked = next ? askedIn(next) : [];
      if (!next || asked.length === 0) throw invalid('empty_plan');
      const gone = next.lines.filter((l) => l.state === 'impossible');
      if (gone.length > 0)
        throw new Refused(409, 'record_ended', { itemIds: gone.map((l) => l.id) });
      const off = asked.filter((l) => !this.treatments.some((t) => t.serviceId === l.serviceId));
      if (off.length > 0) throw new Refused(409, 'service_off', { itemIds: off.map((l) => l.id) });
      const seen = new Map(body.seen.map((s) => [s.id, s.net]));
      if (
        seen.size !== asked.length ||
        asked.some((l) => seen.get(l.id)?.minor !== netOf(l).toString())
      )
        throw new Refused(409, 'stale');
      this.#offers += 1;
      const { validUntil } = body;
      plan.items = [
        ...plan.items
          .filter((i) => !next.lines.some((l) => l.id === i.line.id))
          .map((i) => ({
            ...i,
            dropped: i.dropped || waitingOf(plan.items).includes(i),
            line: { ...i.line, phase: this.#placeIn(next, i) },
          })),
        ...next.lines.map((line): Offered => {
          const answer = isAsked(line) ? ('open' as const) : ('no' as const);
          return { line, answer, doneOn: null, cancelled: false, dropped: false, validUntil };
        }),
      ];
      plan.offer = {
        ...{ number: `2026-${String(this.#offers).padStart(6, '0')}`, offeredAt: NOW, validUntil },
        documentId: HEAD.id,
        phases: next.stored.phases.map((p) => p.name),
        totalDiscounts: next.stored.totalDiscounts,
        reason: next.stored.reason,
      };
      plan.draft = null;
      plan.version += 1;
      return plan;
    });
  }
  #placeIn = (next: Priced, { line }: Offered) =>
    next.all.find((l) => l.id === line.id)?.phase ?? line.phase;

  stop(id: string, body: Schemas['StopPlanRequest']): Plan {
    return this.#once(body.commandId, () => {
      const plan = this.#open(id, body.expectVersion);
      const waited = new Set(waitingOf(plan.items));
      if (body.items === undefined)
        plan.stopped = { at: NOW, byName: this.me.name, reason: body.reason };
      for (const item of plan.items) {
        if (body.items?.includes(item.line.id) !== true) continue;
        if (item.doneOn !== null) throw new Refused(409, 'item_done', { itemIds: [item.line.id] });
        item.cancelled = true;
      }
      plan.draft = reconciled(plan.draft, waited, plan);
      plan.version += 1;
      return plan;
    });
  }

  answer(id: string, body: Schemas['AnswerPlanRequest']): Plan {
    return this.#once(body.commandId, () => {
      const plan = this.of(id);
      const { offer } = plan;
      if (plan.stopped) throw new Refused(409, 'plan_stopped');
      if (!offer) throw new Refused(404, 'not_found');
      if (offer.number !== body.offerNumber) throw new Refused(409, 'offer_changed');
      if (plan.answersVersion !== body.answersVersion) throw new Refused(409, 'stale');
      const strokes = body.signature?.strokes.map(({ points }) =>
        points.flatMap((x, i): [number, number][] =>
          i % 2 === 0 ? [[x, points[i + 1] ?? 0]] : [],
        ),
      );
      if (strokes && !isSignature(strokes)) throw invalid('signature_short');
      if (this.minor && body.guardian === null) throw invalid('guardian_needed');
      const said = new Map(body.items.map((i) => [i.id, i.answer]));
      const waited = new Set(waitingOf(plan.items));
      const groups = new Set<string>();
      for (const item of plan.items) {
        const answer = said.get(item.line.id);
        if (answer === undefined) continue;
        if (item.doneOn !== null) throw new Refused(409, 'item_done', { itemIds: [item.line.id] });
        if (this.charged.has(item.line.id) && answer !== item.answer)
          throw new Refused(409, 'item_charged', { itemIds: [item.line.id] });
        if (isOver({ validUntil: item.validUntil, today: this.today }))
          throw new Refused(409, 'offer_expired');
        const group = answer === 'yes' ? item.line.choice?.groupId : undefined;
        if (group !== undefined && groups.has(group)) throw invalid('one_of_choice');
        if (group !== undefined) groups.add(group);
      }
      const charged = plan.items.filter(
        ({ line }) => groups.has(line.choice?.groupId ?? '') && this.charged.has(line.id),
      );
      const others = charged.filter(({ line }) => said.get(line.id) !== 'yes');
      if (others.length > 0)
        throw new Refused(409, 'item_charged', { itemIds: others.map(({ line }) => line.id) });
      for (const item of plan.items) {
        const answer = said.get(item.line.id);
        if (answer !== undefined) item.answer = answer;
        if (answer !== 'yes' && groups.has(item.line.choice?.groupId ?? '')) item.answer = 'no';
      }
      plan.answersVersion += 1;
      plan.version += 1;
      plan.answers = [
        {
          ...{ at: NOW, offerNumber: offer.number, how: body.how, byName: this.me.name },
          ...{ guardian: body.guardian, items: body.items },
        },
        ...plan.answers,
      ];
      plan.draft = reconciled(plan.draft, waited, plan);
      return plan;
    });
  }

  send(id: string, body: Schemas['SendPlanRequest']): Schemas['PlanRelease'] {
    this.#once(body.commandId, () => {
      const plan = this.of(id);
      const number = this.#mayBeSent(plan);
      if (number !== body.offerNumber) throw new Refused(409, 'offer_changed');
      const has = this.inApp.get(id);
      if ((has?.version ?? 0) !== body.expectVersion) throw new Refused(409, 'stale');
      const version = body.expectVersion + 1;
      // By the clock of the page, which says «اليوم» of it.
      const at = new Date().toISOString();
      this.inApp.set(id, { offer: number, version, at, openedAt: null });
      return plan;
    });
    return this.app(this.of(id));
  }
  #mayBeSent(plan: Kept): string {
    if (plan.stopped) throw new Refused(409, 'plan_stopped');
    if (!plan.offer) throw new Refused(409, 'not_offered');
    if (isOver({ validUntil: plan.offer.validUntil, today: this.today }))
      throw new Refused(409, 'offer_expired');
    return plan.offer.number;
  }
  withdraw(id: string, body: Schemas['WithdrawPlanRequest']): Schemas['PlanRelease'] {
    this.#once(body.commandId, () => {
      const has = this.inApp.get(id);
      if (!has?.offer || has.version !== body.expectVersion) throw new Refused(409, 'stale');
      this.inApp.set(id, { ...has, offer: null, version: has.version + 1 });
      return this.of(id);
    });
    return this.app(this.of(id));
  }
  /** As the patient would read it. */
  preview(id: string): Schemas['PlanCopy'] {
    const plan = this.of(id);
    const offerNumber = this.#mayBeSent(plan);
    const { items, phases, totals, state, dentist, offer, answersVersion } = this.view(plan);
    const has = this.inApp.get(id);
    return {
      ...{ offerNumber, answersVersion, clinicName: 'عيادة تجريبية', doctorName: dentist.name },
      ...{ validUntil: offer?.validUntil ?? '', phases },
      items: items.flatMap((i): Schemas['PlanCopyItem'][] => {
        if (i.net === undefined || i.unitPrice === undefined || i.state === 'draft') return [];
        const gross = String(BigInt(i.unitPrice.minor) * BigInt(i.count));
        return [
          {
            ...{ id: i.id, plain: i.plain, name: i.name, phase: i.phase, net: i.net },
            ...{ choice: i.choice, doneOn: i.doneOn, appointment: i.appointment },
            teeth: i.teeth.map((tooth) => ({ tooth, words: 'سن تجريبي' })),
            place: i.teeth.length === 0 && i.area !== null ? 'الفم كله' : null,
            before: gross === i.net.minor ? null : { currency: i.net.currency, minor: gross },
            state: i.state === 'impossible' ? 'cancelled' : i.state,
            ...{ charged: false, mark: null, mayAnswer: i.state === 'offered' },
          },
        ];
      }),
      totals: (totals ?? []).map(({ currency, net, accepted }) => ({
        ...{ currency, net, accepted },
        waiting: { currency, minor: String(BigInt(net.minor) - BigInt(accepted.minor)) },
      })),
      ...{ again: has !== undefined, state: state === 'offered' ? 'open' : 'answered' },
      ...{ mayAnswer: true, whyNot: null },
    };
  }

  paper(id: string, day: string | null): Schemas['OfferPreview'] {
    const now = this.now(this.of(id));
    const next = now.draft ?? now.renewal;
    if (!next || askedIn(next).length === 0) throw invalid('empty_plan');
    const offer = paperOf(next, day ?? addDays(this.today, 30));
    return { page: paper({ kind: 'dental_offer', number: null, offer }), images: IMAGES };
  }

  // ---- What others did meanwhile, and the days that passed ----

  /** Offered `days` ago for `valid` days, straight from its draft. */
  offered(id = this.first.id, { days = 0, valid = 30 } = {}): this {
    const today = this.today;
    this.today = addDays(today, -days);
    const plan = this.of(id);
    const next = must(this.now(plan).draft, 'a draft');
    this.offer(id, {
      ...{ commandId: nextId(), expectVersion: plan.version },
      validUntil: addDays(this.today, valid),
      seen: askedIn(next).map((l) => ({
        id: l.id,
        net: { currency: l.currency, minor: netOf(l).toString() },
      })),
    });
    this.today = today;
    return this;
  }
  /** `said`: by the treatment's name. */
  answered(said: Readonly<Record<string, Schemas['PlanAnswer']>>, id = this.first.id): this {
    const plan = this.of(id);
    this.answer(id, {
      ...{ commandId: nextId(), offerNumber: plan.offer?.number ?? '' },
      ...{ answersVersion: plan.answersVersion, how: 'spoken', signature: null },
      guardian: this.minor ? { name: 'ولي تجريبي', relation: 'father' } : null,
      items: Object.entries(said).map(([name, answer]) => ({ id: this.itemOf(name, id), answer })),
    });
    return this;
  }
  /** Sent by the dentist before the page was opened, and read if `openedAt`. */
  sentToApp({ id = this.first.id, openedAt = null as string | null, at = NOW } = {}): this {
    const plan = this.of(id);
    const version = (this.inApp.get(id)?.version ?? 0) + 1;
    this.inApp.set(id, { offer: plan.offer?.number ?? null, version, at, openedAt });
    return this;
  }
  /** The same, said by the patient from their phone. */
  answeredInApp(said: Readonly<Record<string, Schemas['PlanAnswer']>>): this {
    this.answered(said);
    const [last, ...before] = this.first.answers;
    if (last) this.first.answers = [{ ...last, how: 'app', byName: null }, ...before];
    return this;
  }
  bookedFor(name: string, startsAt: string, id = nextId()): this {
    this.booked.set(this.itemOf(name), { id, startsAt });
    return this;
  }
  done(name: string, on = this.today): this {
    const item = must(
      this.first.items.find((i) => i.line.name === name),
      name,
    );
    item.doneOn = on;
    return this;
  }
  readonly itemOf = (name: string, id = this.first.id): string => {
    const plan = this.view(this.of(id));
    const all = [...plan.items, ...(plan.draftOf?.items ?? [])];
    return must(
      all.find((i) => i.name === name),
      name,
    ).id;
  };
}
