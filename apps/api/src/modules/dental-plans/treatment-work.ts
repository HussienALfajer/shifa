// The clinical module's TREATMENT_WORK_PORT (spec B-02b criteria 1–11; slice B-02-07): what the
// commands of one request did on the teeth, matched to the treatments of the chart's plans and to
// the price list, and charged. Decided in memory beside the chart, command by command
// (@shifa/dental-plans, desk.ts), so a question is asked before anything is written; then written in
// the same order (work-ledger.ts). Whether the patient's consent covers it is asked beside it, and never
// stops it (work-consents.ts; spec B-02c criterion 12). Audit rows name ids and counts alone.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ToothChargeOption, ToothCommand } from '@shifa/contracts';
import type { KeptToothCharge, Tx } from '@shifa/db';
import type { Mouth } from '@shifa/dental-chart';
import {
  type Carried,
  type Desk,
  type DeskAct,
  type DeskRow,
  decideWork,
  type Listed,
  type Sorted,
  type Work,
  workBetween,
} from '@shifa/dental-plans';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import {
  holdInvoices,
  type ListedTreatment,
  lineCosts,
  listedTreatments,
} from '../billing/index.ts';
import {
  auditVisit,
  type TreatmentWork,
  type TreatmentWorkPort,
  type WorkedVisit,
  type WorkKept,
  type WorkQuestion,
} from '../clinical/index.ts';
import { appointmentBranch, todayIn } from '../scheduling/index.ts';
import { chargeOptions, teethOf } from './charge-options.ts';
import { fitsOf } from './consent-needs.ts';
import { ConsentsNow } from './consent-standing.ts';
import { seesPrices } from './plan-access.ts';
import { recordEnded } from './plan-chart.ts';
import { type KeptItem, type KeptPlan, plansOfChart } from './plans-store.ts';
import { type DoneWhen, type NeededWork, WorkConsents } from './work-consents.ts';
import { writeDone } from './work-items.ts';
import { WorkLedger } from './work-ledger.ts';
import { itemPrice, listPrice, type WorkPrice } from './work-prices.ts';
import {
  changeWork,
  chargesOf,
  type DoneRow,
  insertWork,
  type KeptWork,
  leftCharges,
  openReviewsOf,
  WAITS,
  worksOf,
  writeRecords,
} from './work-store.ts';

/** What a request found, before its first command. */
interface Found {
  readonly plans: readonly KeptPlan[];
  /** By plan: today in its branch. */
  readonly today: ReadonlyMap<string, string>;
  readonly listed: ReadonlyMap<string, ListedTreatment>;
  readonly works: readonly KeptWork[];
  readonly consents: WorkConsents;
  /** The branch's day of a moment. */
  readonly dayOf: (at: Date) => string;
  readonly ledger: Omit<ConstructorParameters<typeof WorkLedger>[0], 'tx' | 'writer' | 'visit'>;
}

/** A command older than this was done before it could be sent; less may be a clock that is wrong. */
const LATE_MS = 10 * 60_000;
const recordsOf = (works: readonly Work[]) => works.map((w) => w.record);

@Injectable()
export class TreatmentWorks implements TreatmentWorkPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async begin(tx: Tx, visit: WorkedVisit, mouth: Mouth): Promise<TreatmentWork> {
    const { patientId, branchId, id, appointmentId } = visit.row;
    const plans = await plansOfChart(tx, patientId);
    const today = new Map<string, string>();
    for (const { row } of plans) {
      const branch = await appointmentBranch(tx, row.branchId);
      if (!branch) throw new Error('a plan without its branch');
      today.set(row.id, todayIn(branch.timeZone, this.clock));
    }
    const items = plans.flatMap((p) => p.items);
    const itemIds = items.map((i) => i.id);
    const works = await worksOf(tx, { recordIds: mouth.records.map((r) => r.id), itemIds });
    const charges = await chargesOf(tx, { doneIds: works.map((w) => w.row.id), itemIds });
    const reviews = await openReviewsOf(tx, {
      doneIds: works.map((w) => w.row.id),
      chargeIds: charges.map((c) => c.id),
    });
    const agreed = charges.filter((c) => c.by === 'agreement').map((c) => c.id);
    const left = await leftCharges(tx, agreed);
    const invoices = await holdInvoices(
      tx,
      { id, appointmentId },
      charges.map((c) => c.invoiceId),
    );
    const listed = new Map((await listedTreatments(tx, branchId)).map((t) => [t.serviceId, t]));
    const own = await appointmentBranch(tx, branchId);
    if (!own) throw new Error('a visit without its branch');
    const itemOf = (itemId: string) => items.find((i) => i.id === itemId);
    const dentistOf = (itemId: string) =>
      plans.find((p) => p.items.some((i) => i.id === itemId))?.row.dentistMemberId;
    return new RequestWork(tx, this.clock, visit, {
      ...{ plans, today, listed, works },
      consents: new WorkConsents(
        await ConsentsNow.read(tx, visit.chart, mouth),
        visit,
        this.clock.now(),
        fitsOf({ listed }),
      ),
      dayOf: (at) => todayIn(own.timeZone, { now: () => at }),
      ledger: { charges, reviews, left, invoices, itemOf, dentistOf },
    });
  }

  amounts(tx: Tx, lineIds: readonly string[]) {
    return lineCosts(tx, lineIds);
  }
}

class RequestWork implements TreatmentWork {
  #desk: Desk;
  readonly #acts: {
    readonly commandId: string;
    readonly doneAt: Date;
    readonly acts: readonly DeskAct[];
    readonly needed: readonly NeededWork[];
    readonly wentOn: boolean;
  }[] = [];
  readonly #priced: readonly Listed[];
  #mouth: Mouth | null = null;
  constructor(
    private readonly tx: Tx,
    private readonly clock: Clock,
    private readonly visit: WorkedVisit,
    private readonly found: Found,
  ) {
    this.#priced = [...found.listed.values()]
      .filter((t) => t.offered)
      .map((t) => ({ id: t.serviceId, treatment: t.dental }));
    this.#desk = { rows: this.#rows(), items: this.#items() };
  }

  #items(): Desk['items'] {
    return this.found.plans
      .filter((p) => p.row.stoppedAt === null)
      .flatMap((p) => p.items)
      .filter((i) => i.cancelledAt === null && i.droppedAt === null)
      .map(({ id, terms, answer, doneOn }) => ({
        ...{ id, records: terms.recordIds, accepted: answer === 'yes', per: terms.per },
        ...{ count: terms.count, done: doneOn !== null },
        treatment: this.found.listed.get(terms.serviceId)?.dental ?? null,
      }));
  }
  #rows(): DeskRow[] {
    const { charges, invoices } = this.found.ledger;
    const issued = (id: string) => (invoices.get(id)?.state ?? 'draft') !== 'draft';
    return this.found.works.flatMap(({ row, records }): DeskRow[] => {
      const { id, planItemId: itemId, serviceId, units } = row;
      const undone = row.undoneAt !== null;
      const stands = charges.some((c) => c.doneId === id && issued(c.invoiceId));
      if (undone && !stands) return [];
      const per =
        this.#item(itemId)?.item.terms.per ??
        (serviceId === null ? null : (this.found.listed.get(serviceId)?.dental.per ?? null));
      const ids = (planned: boolean) =>
        records.filter((r) => r.planned === planned).map((r) => r.id);
      return [
        {
          ...{ id, itemId, serviceId, per, units, undone, stands },
          ...{ records: ids(false), planned: ids(true) },
        },
      ];
    });
  }
  #item(id: string | null): { readonly plan: KeptPlan; readonly item: KeptItem } | undefined {
    for (const plan of this.found.plans) {
      const item = plan.items.find((i) => i.id === id);
      if (item) return { plan, item };
    }
    return undefined;
  }
  #price(itemId: string | null, serviceId: string | null): WorkPrice | null {
    const of = this.#item(itemId);
    if (of) {
      return itemPrice(of.item, this.found.today.get(of.plan.row.id) ?? '', this.found.listed);
    }
    return serviceId === null ? null : listPrice(this.found.listed.get(serviceId));
  }

  decide(
    {
      commandId,
      deviceTime,
      ask = false,
      charges: answers,
      consentAnswer,
    }: Pick<ToothCommand, 'commandId' | 'deviceTime' | 'ask' | 'charges' | 'consentAnswer'>,
    before: Mouth,
    after: Mouth,
  ): WorkQuestion | null {
    const change = workBetween(before, after);
    if ([change.done, change.undone, change.altered].every((of) => of.length === 0)) {
      this.#mouth = after;
      return null;
    }
    const listed = this.#priced;
    const said = { answers, ask, listed, newId: randomUUID };
    let outcome = decideWork(this.#desk, change, after, said);
    const { consents } = this.found;
    const done = change.done.map((w) => w.record.id);
    const when = this.#when(deviceTime, ask, consentAnswer === 'went_on');
    /** What the work needs a consent for, and whether that is still to be asked. */
    const neededBy = (acts: readonly DeskAct[]) => {
      const named = (row: DeskRow, carried: Carried | null) => this.#named(row, carried);
      const needed = consents.neededBy(acts, after, named, when);
      const asks = ask && consentAnswer === undefined;
      return { needed, question: asks ? consents.questionOf(needed, done) : null };
    };
    if ('question' in outcome) {
      const treatments = this.#options(outcome.question.sorted);
      if (treatments.length > 0) {
        // Of work not told apart yet, by what it is on the chart.
        const { acts } = this.#unasked(change, after);
        return { treatments, consent: neededBy(acts).question };
      }
      // Nothing to choose: the answer named what is not there any more.
      outcome = decideWork(this.#desk, change, after, { ...said, answers: undefined });
      if ('question' in outcome) throw new Error('a question without a choice');
    }
    const { needed, question } = neededBy(outcome.acts);
    if (question) return { treatments: [], consent: question };
    consents.record(outcome.acts, needed);
    this.#mouth = after;
    this.#desk = outcome.desk;
    const { acts } = outcome;
    const wentOn = consentAnswer === 'went_on';
    this.#acts.push({ commandId, doneAt: new Date(deviceTime), acts, needed, wentOn });
    return null;
  }

  /**
   * A screen that can ask is online: what it sends is done now. Never before the visit was opened,
   * whatever the device's clock says: a slow one would lose a signature that was there.
   */
  #when(deviceTime: string, ask: boolean, wentOn: boolean): DoneWhen {
    const now = this.clock.now();
    const said = new Date(deviceTime);
    const late = !ask && now.getTime() - said.getTime() > LATE_MS;
    const { createdAt: opened } = this.visit.row;
    const at = late ? new Date(Math.max(said.getTime(), opened.getTime())) : now;
    return { at, day: this.found.dayOf(at), late, wentOn };
  }

  /** What the command would do if nobody were asked. */
  #unasked(change: ReturnType<typeof workBetween>, after: Mouth) {
    const quiet = { answers: undefined, ask: false, listed: this.#priced, newId: randomUUID };
    const outcome = decideWork(this.#desk, change, after, quiet);
    if ('question' in outcome) throw new Error('a question of one that was not asked');
    return outcome;
  }

  /** The treatment a work is, as far as anybody named one. */
  #named(
    row: DeskRow,
    carried: Carried | null,
  ): { serviceId: string; offered: string | null } | null {
    const item = this.#item(row.itemId)?.item;
    if (item) return { serviceId: item.terms.serviceId, offered: item.terms.consentKind };
    const serviceId = carried ? serviceOf(carried, undefined) : row.serviceId;
    return serviceId === null ? null : { serviceId, offered: null };
  }

  /** What the dentist picks from. */
  #options(sorted: Sorted): ToothChargeOption[] {
    const { charges } = this.found.ledger;
    return chargeOptions(sorted, {
      listed: this.#priced,
      itemOf: (id) => this.#item(id),
      priceOf: (itemId, serviceId) => this.#price(itemId, serviceId),
      isAgreed: (id) => charges.some((c) => c.by === 'agreement' && c.planItemId === id),
      seesPrices: seesPrices(this.visit.who, this.visit.row.branchId),
    });
  }

  async write(at: Date): Promise<ReadonlyMap<string, WorkKept>> {
    const told = new Map<string, WorkKept>();
    const { scope } = this.visit.who;
    const { tenantId, userId } = scope;
    const { tx, clock, visit } = this;
    const { requestId } = visit;
    const writer = { tenantId, userId, at, scope, clock, requestId };
    const ledger = new WorkLedger({ ...this.found.ledger, tx, writer, visit: visit.row });
    const works = new Map<string, DoneRow>(this.found.works.map(({ row }) => [row.id, row]));
    const items = new Map<string, string | null>();
    for (const { commandId, doneAt, acts, needed, wentOn } of this.#acts) {
      // On a device that was offline it was done before it is written, and in this visit.
      const { createdAt: opened } = visit.row;
      ledger.since = doneAt > at ? at : doneAt < opened ? opened : doneAt;
      const own: KeptToothCharge[] = [];
      let part = 0;
      for (const act of acts) {
        const { itemId } = act.row;
        if (act.kind === 'undone') {
          own.push(...(await this.#undo(ledger, works, act.row, at)));
          if (itemId !== null) items.set(itemId, null);
          continue;
        }
        if (act.kind === 'changed') own.push(...(await this.#change(ledger, works, act)));
        else {
          own.push(...(await this.#record(ledger, works, act, { commandId, part, at })));
          part += 1;
        }
        if (itemId !== null && (act.kind === 'done' || act.was.undone)) {
          items.set(itemId, visit.day);
        }
      }
      await ledger.close();
      const consent = await this.found.consents.keep(tx, { commandId, needed, wentOn, at });
      told.set(commandId, { charges: own, consent });
    }
    await this.#agreedLeft(ledger, items);
    if (items.size > 0) await writeDone(tx, this.found.plans, items, at);
    return told;
  }

  /** The treatments of an agreement that wait for their work: a tooth taken out ends some. */
  async #agreedLeft(ledger: WorkLedger, items: ReadonlyMap<string, string | null>): Promise<void> {
    const mouth = this.#mouth;
    if (!mouth) return;
    for (const charge of this.found.ledger.charges) {
      const item = this.#item(charge.planItemId)?.item;
      if (charge.by !== 'agreement' || !item) continue;
      if ((items.has(item.id) ? items.get(item.id) : item.doneOn) !== null) continue;
      const gone = recordEnded(mouth, item.terms.recordIds);
      await ledger.agreedLeft(charge, gone, this.visit.day);
    }
  }

  /** New work: the row it is accounted for by, and its charge. */
  async #record(
    ledger: WorkLedger,
    works: Map<string, DoneRow>,
    { row, carried }: Extract<DeskAct, { kind: 'done' }>,
    { commandId, part, at }: { commandId: string; part: number; at: Date },
  ): Promise<KeptToothCharge[]> {
    const { tx, visit } = this;
    const { tenantId, userId } = visit.who.scope;
    const serviceId = serviceOf(carried, this.#item(row.itemId)?.item);
    const free = carried.as === 'free';
    const made = await insertWork(
      tx,
      { tenantId, userId, at },
      {
        ...{ id: row.id, visitId: visit.row.id, commandId, part, serviceId, units: row.units },
        ...{ doctorMemberId: visit.row.doctorMemberId, doneOn: visit.day, planItemId: row.itemId },
        ...{ teeth: teethOf(recordsOf(carried.works)), how: free ? 'free' : 'waits_for_review' },
      },
    );
    works.set(row.id, made);
    await writeRecords(tx, { tenantId }, row.id, row, { done: true, held: true });
    if (free) {
      await this.#audit('dental.work_free', at, { doneId: row.id });
      return [{ how: 'free', planItemId: null, invoiceId: null, lineId: null }];
    }
    if (carried.as === 'review') {
      await ledger.review(made, { cause: 'not_charged', units: row.units });
      return [{ how: 'waits_for_review', planItemId: null, invoiceId: null, lineId: null }];
    }
    if (carried.as === 'item' && carried.count !== carried.item.count) {
      const { id: itemId, count: planned } = carried.item;
      const counted = { doneId: row.id, itemId, count: carried.count, planned };
      await this.#audit('dental.work_recounted', at, counted);
    }
    const told = await ledger.settle(made, row.units, this.#price(row.itemId, serviceId));
    await this.#stand(works, made, told);
    return told;
  }

  /** The same work, more or less of it, or done again. */
  async #change(
    ledger: WorkLedger,
    works: Map<string, DoneRow>,
    { row, was, works: units }: Extract<DeskAct, { kind: 'changed' }>,
  ): Promise<KeptToothCharge[]> {
    const { tx, visit } = this;
    const before = works.get(row.id);
    if (!before) throw new Error('a work changed and not found');
    const teeth = teethOf(recordsOf(units));
    const now = { ...before, units: row.units, teeth, undoneAt: null };
    await changeWork(tx, row.id, { units: row.units, teeth, undoneAt: null });
    await writeRecords(tx, visit.who.scope, row.id, row, { done: true, held: true });
    works.set(row.id, now);
    const waits = ledger.waiting(row.id);
    if (!was.undone && ledger.chargesOf(now).length === 0) {
      if (waits) await ledger.review(now, { cause: waits.cause, units: row.units });
      const none = { planItemId: row.itemId, invoiceId: null, lineId: null };
      return [{ how: now.how, ...none }];
    }
    const price = this.#price(row.itemId, now.serviceId);
    const told = await ledger.settle(now, row.units, price, { isAnew: was.undone });
    await this.#stand(works, now, told);
    return told;
  }

  async #undo(
    ledger: WorkLedger,
    works: Map<string, DoneRow>,
    row: DeskRow,
    at: Date,
  ): Promise<KeptToothCharge[]> {
    const { tx, visit } = this;
    const before = works.get(row.id);
    if (!before) throw new Error('a work taken back and not found');
    const now = { ...before, undoneAt: at };
    await changeWork(tx, row.id, { undoneAt: at });
    works.set(row.id, now);
    await ledger.review(now, null);
    const told = await ledger.settle(now, 0, null);
    await writeRecords(tx, visit.who.scope, row.id, row, { done: false, held: row.stands });
    return told;
  }

  /** How the work stands, by what it was told last. */
  async #stand(
    works: Map<string, DoneRow>,
    row: DoneRow,
    told: readonly KeptToothCharge[],
  ): Promise<void> {
    const waiting = told.find((t) => t.lineId === null && t.how !== 'line_removed');
    const agreed = told.some((t) => t.how === 'in_agreement');
    const how = agreed
      ? 'in_agreement'
      : waiting && WAITS.includes(waiting.how as DoneRow['how'])
        ? (waiting.how as DoneRow['how'])
        : 'added';
    if (how === row.how) return;
    await changeWork(this.tx, row.id, { how });
    works.set(row.id, { ...row, how });
  }

  #audit(
    event: 'dental.work_free' | 'dental.work_recounted',
    at: Date,
    data: Record<string, string | number>,
  ): Promise<void> {
    const { tx, visit } = this;
    const { tenantId, userId } = visit.who.scope;
    const actor = { tenantId, userId, requestId: visit.requestId, at };
    return auditVisit(tx, actor, event, visit.row.id, { patientId: visit.row.patientId, ...data });
  }
}

function serviceOf(carried: Carried, item: KeptItem | undefined): string | null {
  if (carried.as === 'item') return item?.terms.serviceId ?? null;
  return 'serviceId' in carried ? carried.serviceId : null;
}
