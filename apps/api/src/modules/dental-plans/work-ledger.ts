// What a work is charged by, as one request leaves it (spec B-02b criteria 1–4, 7, 8, 14; slice
// B-02-07). A work of `n` units is held against the charges it has: that of an agreement, or the line
// of a visit, then the lines of extra units. What is on a draft follows the work; an issued invoice
// stays as it is, and what it charges and was not done waits in «حسابات تحتاج مراجعة»; units above all
// of them are a new line. The caller holds the mouth and every invoice named here.
import type { KeptToothCharge, Tx } from '@shifa/db';
import {
  addTreatmentLine,
  giveLineTo,
  giveTypedLines,
  type HeldInvoice,
  type LineLeft,
  type LineWriter,
  labCostsGone,
  removeTreatmentLine,
  resizeTreatmentLine,
  type Typed,
  takeTypedLines,
  typedUnitsIssued,
} from '../billing/index.ts';
import type { KeptItem } from './plans-store.ts';
import { lineFor, termsOf, type WorkPrice } from './work-prices.ts';
import {
  type ChargeRow,
  changeCharge,
  changeReview,
  changeWork,
  type DoneRow,
  endCharge,
  endReview,
  insertCharge,
  openReview,
  type ReviewOf,
  type ReviewRow,
  typedBefore,
  typedIn,
  unitsAsked,
  type Writer,
} from './work-store.ts';

type BilledVisit = Parameters<typeof addTreatmentLine>[1];
export interface LedgerFacts {
  readonly tx: Tx;
  readonly writer: Writer & LineWriter;
  readonly visit: BilledVisit;
  readonly invoices: ReadonlyMap<string, HeldInvoice>;
  readonly charges: readonly ChargeRow[];
  readonly reviews: readonly ReviewRow[];
  /** Whether a member left a charge as it is when its row said this. */
  readonly isLeft: (chargeId: string, cause: ReviewOf['cause']) => boolean;
  readonly itemOf: (id: string) => KeptItem | undefined;
  /** Of a plan that was stopped. */
  readonly isStopped: (itemId: string) => boolean;
  /** The dentist of its plan. */
  readonly dentistOf: (itemId: string) => string | undefined;
}
export type LedgerWork = Omit<DoneRow, 'how' | 'units' | 'teeth'>;
/** What gave way to work that was taken back. */
interface GivenBack extends Typed {
  readonly visitId: string;
  /** The draft its line left. */
  readonly invoiceId: string;
}

const subjectOf = ({ id: visitId, appointmentId }: BilledVisit) => ({ appointmentId, visitId });

export class WorkLedger {
  readonly #facts: LedgerFacts;
  #charges: ChargeRow[];
  #reviews: ReviewRow[];
  /** Of the lines the command now written took off their drafts, for the one that takes their place. */
  #left: LineLeft[] = [];
  /** What gave way to work, as this request leaves it. */
  readonly #typed = new Map<string, Typed | null>();
  /** Of work the command now written took back: the work in its place has it, or the draft again. */
  #back: GivenBack[] = [];
  /** When the work now settled was done or taken back, as far as it is known. */
  since: Date;
  constructor(facts: LedgerFacts) {
    this.#facts = facts;
    this.since = facts.writer.at;
    this.#charges = [...facts.charges];
    this.#reviews = [...facts.reviews];
  }

  /** Those of an agreement first, then the visit's line, then extra units. */
  chargesOf({ id, planItemId }: Pick<LedgerWork, 'id' | 'planItemId'>): ChargeRow[] {
    const agreed = this.#charges.filter((c) => c.by === 'agreement' && c.planItemId === planItemId);
    const own = this.#charges.filter((c) => c.doneId === id);
    return [
      ...agreed,
      ...own.filter((c) => c.by === 'visit'),
      ...own.filter((c) => c.by === 'extra'),
    ];
  }
  /** One opened in this request is a draft. */
  isDraft({ invoiceId }: Pick<ChargeRow, 'invoiceId'>): boolean {
    return (this.#facts.invoices.get(invoiceId)?.state ?? 'draft') === 'draft';
  }

  /**
   * The charges of `work`, now that `n` of its unit are done; 0: it was taken back. `price`: of units
   * no charge covers; null: they have none. `isAnew`: this visit did it, not only corrected it.
   */
  async settle(
    work: LedgerWork,
    n: number,
    price: WorkPrice | null,
    { isAnew }: { readonly isAnew: boolean } = { isAnew: true },
  ): Promise<KeptToothCharge[]> {
    const charges = this.chargesOf(work);
    let left = n;
    const targets = charges.map((c) => {
      const units = Math.min(c.units, left);
      left -= units;
      return units;
    });
    const last = charges.findLastIndex((c) => c.by !== 'agreement' && this.isDraft(c));
    if (last >= 0 && left > 0) {
      targets[last] = (targets[last] ?? 0) + left;
      left = 0;
    }
    const draft = last < 0 ? undefined : charges[last]?.invoiceId;
    const told: KeptToothCharge[] = [];
    for (const [i, charge] of charges.entries()) {
      const theirs = n > 0 && isAnew ? this.#facts.visit.doctorMemberId : null;
      const units = targets[i] ?? 0;
      told.push(await this.#hold(work, charge, { units, n, theirs }));
      if (charge.by === 'agreement' && isAnew) await this.#takeAhead(work, units);
    }
    if (left > 0) told.push(await this.#charge(work, left, price, charges.length > 0));
    if (draft !== undefined) await this.#letGo(work, draft);
    return told;
  }

  async #hold(
    work: LedgerWork,
    charge: ChargeRow,
    {
      units,
      n,
      theirs,
    }: { readonly units: number; readonly n: number; readonly theirs: string | null },
  ): Promise<KeptToothCharge> {
    const { tx, writer, visit, dentistOf, isStopped } = this.#facts;
    const { invoiceId, lineId, planItemId } = charge;
    if (lineId === null) throw new Error('a charge in force without its line');
    const line = { invoiceId, lineId };
    const agreed = charge.by === 'agreement';
    if (!agreed && this.isDraft(charge)) {
      if (units === 0) {
        await this.#end(charge);
        const left = await removeTreatmentLine(tx, line, writer);
        if (left) this.#left.push(left);
        return { how: 'line_removed', planItemId, invoiceId, lineId: null };
      }
      await this.#resize(work, charge, units);
      return { how: 'added', planItemId, ...line };
    }
    // Whose it is from then on: what was collected before stays the other's (criterion 14). An
    // agreement whose work was taken back is the plan's dentist's again.
    const back = agreed && n === 0 && planItemId !== null ? dentistOf(planItemId) : undefined;
    const doctorMemberId = theirs ?? back;
    if (doctorMemberId !== undefined) {
      await giveLineTo(tx, writer, { lineId, doctorMemberId, since: this.since });
    }
    // An agreement charges before the work: only units a finished treatment lacks are too many, and
    // all of one that was taken back after its plan was stopped.
    const waits = agreed && n === 0 && !(planItemId !== null && isStopped(planItemId));
    const missing = waits ? 0 : charge.units - units;
    await this.#review(
      { chargeId: charge.id },
      missing === 0 ? null : { cause: 'not_done', units: missing, day: work.doneOn },
      this.#facts.invoices.get(invoiceId)?.branchId ?? visit.branchId,
    );
    if (agreed && (waits || n > 0)) return { how: 'in_agreement', planItemId, ...line };
    return { how: missing === 0 ? 'added' : 'waits_for_review', planItemId, ...line };
  }

  async #resize(work: LedgerWork, charge: ChargeRow, units: number): Promise<void> {
    const { tx, writer, itemOf } = this.#facts;
    const { invoiceId, lineId } = charge;
    if (units === charge.units || lineId === null) return;
    const item = charge.planItemId === null ? undefined : itemOf(charge.planItemId);
    if (units < charge.units) {
      await changeCharge(tx, charge.id, { units });
      this.#put({ ...charge, units });
    } else {
      const serviceId = item?.terms.serviceId ?? work.serviceId;
      if (serviceId !== null) await this.#takeTyped(work, serviceId, units - charge.units);
      // The units of one never rise: it ends, and another has its line.
      await this.#end(charge);
      const { planItemId, doneId, by, commandId } = charge;
      const more = { planItemId, doneId, by, commandId, units, invoiceId, lineId };
      this.#charges.push(await insertCharge(tx, writer, more));
    }
    const terms = item ? termsOf(item) : null;
    await resizeTreatmentLine(tx, { invoiceId, lineId }, { units, terms }, writer);
  }

  /** `units` on a new line, or waiting for one. */
  async #charge(
    work: LedgerWork,
    units: number,
    price: WorkPrice | null,
    isExtra: boolean,
  ): Promise<KeptToothCharge> {
    const { tx, writer, visit } = this.#facts;
    const { id: doneId, planItemId, commandId, doneOn: day } = work;
    const treatment = planItemId === null ? 'chair' : 'plan';
    const isAsked = !isExtra && price !== null && (await this.#isPaidAsType(doneId, price));
    const made =
      price && !isAsked
        ? await addTreatmentLine(tx, visit, lineFor(price, units, treatment), writer, {
            before: this.#left.splice(0),
            typed: units - this.#backOf(price.serviceId, units),
          })
        : null;
    if (!price || !made) {
      const cause = price ? 'not_charged' : 'no_price';
      await this.#review({ doneId }, { cause, units, day }, visit.branchId);
      const how = price ? 'waits_for_review' : 'waits_for_price';
      return { how, planItemId, invoiceId: null, lineId: null };
    }
    const { typed, ...line } = made;
    await this.#gaveWay(work, units, typed);
    const by = isExtra ? 'extra' : 'visit';
    const row = { planItemId, doneId, by, units, commandId, ...line } as const;
    this.#charges.push(await insertCharge(tx, writer, row));
    return { how: 'added', planItemId, ...line };
  }

  /**
   * Reception issued this very service before the work, as the visit's type has it or as they typed it:
   * whether it is one charge or two is theirs to say, once for each of them. What more of it is done
   * in the visit is charged.
   */
  async #isPaidAsType(doneId: string, { serviceId }: WorkPrice): Promise<boolean> {
    const { tx, visit } = this.#facts;
    const issued = await typedUnitsIssued(tx, subjectOf(visit), serviceId);
    if (issued === 0) return false;
    return (await unitsAsked(tx, { visitId: visit.id, serviceId, doneId })) < issued;
  }

  /**
   * An agreement charged it already: a line the visit's draft has for it is no second charge. Done,
   * taken back and done again, it takes no more than it did.
   */
  async #takeAhead(work: LedgerWork, units: number): Promise<void> {
    const { tx, visit, itemOf } = this.#facts;
    const { planItemId } = work;
    const serviceId = planItemId === null ? undefined : itemOf(planItemId)?.terms.serviceId;
    if (planItemId === null || serviceId === undefined) return;
    const before = await typedBefore(tx, { visitId: visit.id, planItemId });
    if (units > before) await this.#takeTyped(work, serviceId, units - before);
  }
  async #takeTyped(work: LedgerWork, serviceId: string, units: number): Promise<void> {
    const { tx, writer, visit } = this.#facts;
    if (work.visitId !== visit.id) return;
    const its = { serviceId, units: units - this.#backOf(serviceId, units) };
    const taken = await takeTypedLines(tx, subjectOf(visit), its, writer);
    this.#left.push(...taken.left);
    await this.#gaveWay(work, units, taken.typed);
  }

  #typedOf({ id, typedServiceId, typedUnits: units, typedByMemberId: by }: LedgerWork) {
    const now = this.#typed.get(id);
    if (now !== undefined) return now;
    return typedServiceId === null ? null : { serviceId: typedServiceId, units, by };
  }
  async #keepTyped({ id }: LedgerWork, typed: Typed | null): Promise<void> {
    this.#typed.set(id, typed);
    await changeWork(this.#facts.tx, id, typedIn(typed));
  }
  /** Of this service, what work of the visit that is replaced had: so many need not leave the drafts. */
  #backOf(serviceId: string, units: number): number {
    const its = this.#back.find(
      (b) => b.visitId === this.#facts.visit.id && b.serviceId === serviceId,
    );
    return Math.min(its?.units ?? 0, units);
  }
  /**
   * `own` left the drafts for `units` of `work`, and what the work it replaces had is its own too: of
   * the same service, or of another one that reception named the work by before it was corrected.
   */
  async #gaveWay(work: LedgerWork, units: number, own: Typed): Promise<void> {
    const here = this.#back.filter((b) => b.visitId === this.#facts.visit.id);
    const theirs =
      here.find((b) => b.serviceId === own.serviceId) ?? (own.units === 0 ? here[0] : undefined);
    const count = Math.min(theirs?.units ?? 0, units - own.units);
    if (theirs && count > 0) {
      const rest = { ...theirs, units: theirs.units - count };
      this.#back = this.#back.flatMap((b) => (b !== theirs ? [b] : rest.units > 0 ? [rest] : []));
    }
    if (count + own.units === 0) return;
    const { serviceId, by } = theirs && count > 0 ? theirs : own;
    const had = this.#typedOf(work);
    // One service each: that of the lines it took first.
    if (had !== null && had.serviceId !== serviceId) return;
    const all = { serviceId, units: (had?.units ?? 0) + count + own.units };
    await this.#keepTyped(work, { ...all, by: had === null || had.by === by ? by : null });
  }
  /** What gave way to more than is charged for it now goes back to the draft its line left. */
  async #letGo(work: LedgerWork, invoiceId: string): Promise<void> {
    const typed = this.#typedOf(work);
    if (!typed) return;
    const { visitId, planItemId } = work;
    const charges = this.chargesOf(work);
    const units = (agreed: boolean) =>
      charges.filter((c) => (c.by === 'agreement') === agreed).reduce((n, c) => n + c.units, 0);
    // An agreement keeps what it took, once: work of it that was undone before has that already.
    const before =
      planItemId === null || units(true) === 0
        ? 0
        : (await typedBefore(this.#facts.tx, { visitId, planItemId })) - typed.units;
    const kept = Math.min(typed.units, units(false) + Math.max(0, units(true) - before));
    if (kept === typed.units) return;
    this.#back.push({ ...typed, units: typed.units - kept, visitId, invoiceId });
    await this.#keepTyped(work, kept === 0 ? null : { ...typed, units: kept });
  }

  /**
   * The command is written: what gave way to work that is undone is on the draft again, and a lab cost
   * no line took is gone with its line.
   */
  async close(): Promise<void> {
    const { tx, writer } = this.#facts;
    for (const { invoiceId, ...typed } of this.#back.splice(0)) {
      this.#left = [...(await giveTypedLines(tx, invoiceId, typed, writer, this.#left))];
    }
    writer.found?.clear();
    await labCostsGone(
      tx,
      writer,
      this.#left.splice(0).map((l) => l.lab),
    );
  }

  async #end(charge: ChargeRow): Promise<void> {
    const { tx, writer } = this.#facts;
    await endCharge(tx, writer, charge.id, 'undone');
    await this.#review({ chargeId: charge.id }, null, '');
    this.#charges = this.#charges.filter((c) => c.id !== charge.id);
  }
  #put(charge: ChargeRow): void {
    this.#charges = this.#charges.map((c) => (c.id === charge.id ? charge : c));
  }

  /** What was agreed to and is not done: why it will not be; null: it still can (criterion 15). */
  async agreedLeft(
    charge: ChargeRow,
    cause: 'impossible' | 'not_done' | null,
    day: string,
  ): Promise<void> {
    const { invoices, isLeft, visit } = this.#facts;
    const branchId = invoices.get(charge.invoiceId)?.branchId ?? visit.branchId;
    if (isLeft(charge.id, cause ?? 'impossible')) return;
    await this.#review(
      { chargeId: charge.id },
      cause && { cause, units: charge.units, day },
      branchId,
    );
  }

  /** What waits of a work or a charge: `now`, or nothing any more. */
  waiting(doneId: string): ReviewRow | undefined {
    return this.#reviews.find((r) => r.doneId === doneId);
  }
  async review(work: LedgerWork, now: Pick<ReviewOf, 'cause' | 'units'> | null): Promise<void> {
    const of = now && { ...now, day: work.doneOn };
    await this.#review({ doneId: work.id }, of, this.#facts.visit.branchId);
  }
  async #review(
    of: { readonly doneId: string } | { readonly chargeId: string },
    now: Pick<ReviewOf, 'cause' | 'units' | 'day'> | null,
    branchId: string,
  ): Promise<void> {
    const { tx, writer } = this.#facts;
    const is = (r: ReviewRow) =>
      'doneId' in of ? r.doneId === of.doneId : r.chargeId === of.chargeId;
    const open = this.#reviews.find(is);
    if (open && open.cause === now?.cause) {
      if (open.units !== now.units) await changeReview(tx, open.id, now.units);
      return;
    }
    if (open) {
      await endReview(tx, writer, open.id, 'gone');
      this.#reviews = this.#reviews.filter((r) => r !== open);
    }
    if (now) this.#reviews.push(await openReview(tx, writer, { ...of, ...now, branchId }));
  }
}
