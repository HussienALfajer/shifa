// What a work is charged by, as one request leaves it (spec B-02b criteria 1–4, 7, 8, 14; slice
// B-02-07). A work of `n` units is held against the charges it has: that of an agreement, or the line
// of a visit, then the lines of extra units. What is on a draft follows the work; an issued invoice
// stays as it is, and what it charges and was not done waits in «حسابات تحتاج مراجعة»; units above all
// of them are a new line. The caller holds the mouth and every invoice named here.
import type { KeptToothCharge, Tx } from '@shifa/db';
import {
  addTreatmentLine,
  type ChargedLine,
  giveLineTo,
  type HeldInvoice,
  type LineWriter,
  removeTreatmentLine,
  resizeTreatmentLine,
} from '../billing/index.ts';
import type { KeptItem } from './plans-store.ts';
import { lineFor, termsOf, type WorkPrice } from './work-prices.ts';
import {
  type ChargeRow,
  changeCharge,
  changeReview,
  type DoneRow,
  endCharge,
  endReview,
  insertCharge,
  openReview,
  type ReviewOf,
  type ReviewRow,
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
  /** The charges whose tooth is gone and that a member left as they are. */
  readonly left: ReadonlySet<string>;
  readonly itemOf: (id: string) => KeptItem | undefined;
}
export type LedgerWork = Pick<DoneRow, 'id' | 'planItemId' | 'commandId' | 'doneOn'>;

export class WorkLedger {
  readonly #facts: LedgerFacts;
  #charges: ChargeRow[];
  #reviews: ReviewRow[];
  constructor(facts: LedgerFacts) {
    this.#facts = facts;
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
   * no charge covers; null: they have none.
   */
  async settle(work: LedgerWork, n: number, price: WorkPrice | null): Promise<KeptToothCharge[]> {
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
    const told: KeptToothCharge[] = [];
    for (const [i, charge] of charges.entries()) {
      told.push(await this.#hold(work, charge, targets[i] ?? 0, n));
    }
    if (left > 0) told.push(await this.#charge(work, left, price, charges.length > 0));
    return told;
  }

  async #hold(
    work: LedgerWork,
    charge: ChargeRow,
    units: number,
    n: number,
  ): Promise<KeptToothCharge> {
    const { tx, writer, visit } = this.#facts;
    const { invoiceId, lineId, planItemId } = charge;
    if (lineId === null) throw new Error('a charge in force without its line');
    const line = { invoiceId, lineId };
    const agreed = charge.by === 'agreement';
    if (!agreed && this.isDraft(charge)) {
      if (units === 0) {
        await this.#end(charge);
        await removeTreatmentLine(tx, line, writer);
        return { how: 'line_removed', planItemId, invoiceId, lineId: null };
      }
      await this.#resize(charge, units);
      return { how: 'added', planItemId, ...line };
    }
    // Whose it is from now on: what was collected before stays the other's (criterion 14).
    const doctorMemberId = n > 0 ? visit.doctorMemberId : null;
    if (agreed || n > 0) await giveLineTo(tx, writer, { lineId, doctorMemberId, since: writer.at });
    // An agreement charges before the work: only units a finished treatment lacks are too many.
    const missing = agreed && n === 0 ? 0 : charge.units - units;
    await this.#review(
      { chargeId: charge.id },
      missing === 0 ? null : { cause: 'not_done', units: missing, day: work.doneOn },
      this.#facts.invoices.get(invoiceId)?.branchId ?? visit.branchId,
    );
    if (agreed) return { how: 'in_agreement', planItemId, ...line };
    return { how: missing === 0 ? 'added' : 'waits_for_review', planItemId, ...line };
  }

  async #resize(charge: ChargeRow, units: number): Promise<void> {
    const { tx, writer, itemOf } = this.#facts;
    const { invoiceId, lineId } = charge;
    if (units === charge.units || lineId === null) return;
    const item = charge.planItemId === null ? undefined : itemOf(charge.planItemId);
    if (units < charge.units) {
      await changeCharge(tx, charge.id, { units });
      this.#put({ ...charge, units });
    } else {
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
    const line: ChargedLine | null =
      price && (await addTreatmentLine(tx, visit, lineFor(price, units, treatment), writer));
    if (!line) {
      const cause = price ? 'not_charged' : 'no_price';
      await this.#review({ doneId }, { cause, units, day }, visit.branchId);
      const how = price ? 'waits_for_review' : 'waits_for_price';
      return { how, planItemId, invoiceId: null, lineId: null };
    }
    const by = isExtra ? 'extra' : 'visit';
    const row = { planItemId, doneId, by, units, commandId, ...line } as const;
    this.#charges.push(await insertCharge(tx, writer, row));
    return { how: 'added', planItemId, ...line };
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

  /** What was agreed to and is not done: whether the chart still lets it be done (criterion 15). */
  async agreedLeft(charge: ChargeRow, impossible: boolean, day: string): Promise<void> {
    const branchId = this.#facts.invoices.get(charge.invoiceId)?.branchId;
    if (this.#facts.left.has(charge.id)) return;
    const now = { cause: 'impossible', units: charge.units, day } as const;
    await this.#review(
      { chargeId: charge.id },
      impossible ? now : null,
      branchId ?? this.#facts.visit.branchId,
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
