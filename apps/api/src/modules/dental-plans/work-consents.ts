// Whether the patient's consent covers the work of one request (spec B-02c criteria 11 to 13; slice
// B-02-09): asked command by command beside its charge (treatment-work.ts), told once, and kept with
// the work as it was when it was recorded. It never stops one: without a screen that can ask, the word
// is kept and nobody is refused. Audit rows name ids and the word alone.
import type { ConsentStanding } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Mouth } from '@shifa/dental-chart';
import {
  type Carried,
  type ConsentDone,
  type ConsentStands,
  type DeskAct,
  type DeskRow,
  gravest,
} from '@shifa/dental-plans';
import { auditVisit, type WorkedVisit, type WorkQuestion } from '../clinical/index.ts';
import { type Fits, kindOfUnits } from './consent-needs.ts';
import { afterWork, type ConsentsNow } from './consent-standing.ts';
import { insertDoneConsent } from './consent-store.ts';
import { teethOf, unitsOf } from './plan-chart.ts';

/** A work that needs a consent, with how it stands. */
export interface NeededWork {
  readonly doneId: string;
  /** The records of the work, but not the planned ones it carried out. */
  readonly records: readonly string[];
  readonly need: ConsentDone;
  readonly stands: ConsentStands;
  /** Of work judged by the time a device gave: how it stands by now, where that is another word. */
  readonly since: ConsentStands['word'] | null;
  /** Done again on its own row, whose word of the first time may be kept: this one takes its place. */
  readonly again: boolean;
}
/** When the work of a command was done. */
export interface DoneWhen {
  readonly at: Date;
  /** The branch's day of it. */
  readonly day: string;
  /** It reached the server later. */
  readonly late: boolean;
  /** «متابعة دون موافقة». */
  readonly wentOn: boolean;
}
type Named = (
  row: DeskRow,
  carried: Carried | null,
) => { readonly serviceId: string; readonly offered: string | null } | null;

/** The work an act leaves done now that was not before; null: it corrects or takes back. */
const newlyDone = (
  act: DeskAct,
): { row: DeskRow; carried: Carried | null; again: boolean } | null => {
  if (act.kind === 'done') return { row: act.row, carried: act.carried, again: false };
  return act.kind === 'changed' && act.was.undone
    ? { row: act.row, carried: null, again: true }
    : null;
};
const standingOf = ({ word }: ConsentStands): ConsentStanding | null =>
  word === 'signed' ? null : word;

export class WorkConsents {
  readonly #now: ConsentsNow;
  readonly #visit: WorkedVisit;
  /** What is done as the request goes on, by its row. */
  readonly #done: Map<string, ConsentDone>;
  readonly #at: number;
  readonly #fits: Fits;
  constructor(now: ConsentsNow, visit: WorkedVisit, at: Date, fits: Fits) {
    this.#now = now;
    this.#visit = visit;
    this.#at = at.getTime();
    this.#fits = fits;
    this.#done = new Map(now.done.map((d) => [d.id, d]));
  }

  /** The works among `acts` that are new and need a consent. */
  neededBy(acts: readonly DeskAct[], after: Mouth, named: Named, when: DoneWhen): NeededWork[] {
    const back = new Set(acts.map((a) => a.row.id));
    const done = [...this.#done].flatMap(([id, d]) => (back.has(id) ? [] : [d]));
    return acts.flatMap((act): NeededWork[] => {
      const work = newlyDone(act);
      if (!work) return [];
      const { id: doneId, itemId: planItemId, records, planned } = work.row;
      const units = unitsOf(after, records);
      const treatment = named(work.row, work.carried);
      const kind = treatment
        ? this.#now.kindOf(treatment.serviceId, treatment.offered)
        : kindOfUnits(units, this.#fits);
      if (!kind) return [];
      const need = {
        ...{ planItemId, recordIds: [...records, ...planned], teeth: teethOf(units), kind },
        ...{ area: units[0]?.area ?? null, at: this.#at },
      };
      const later = when.late ? afterWork(when) : undefined;
      const stands = this.#now.stands(need, when.day, { done, later });
      const { word } = this.#now.stands(need, when.day, { done });
      const since = word === stands.word ? null : word;
      return [{ doneId, records, need, stands, since, again: work.again }];
    });
  }

  /** The gravest word of the works this very command did: a correction is not asked about. */
  questionOf(needed: readonly NeededWork[], done: readonly string[]): WorkQuestion['consent'] {
    const own = needed.filter((n) => n.records.some((id) => done.includes(id)));
    const worst = gravest(own.map(({ stands, need }) => ({ ...stands, kind: need.kind })));
    const word = worst && standingOf(worst);
    return word && { word, on: worst.consent?.on ?? null, kind: worst.kind };
  }

  /** The command came through: what it did counts for the next one. */
  record(acts: readonly DeskAct[], needed: readonly NeededWork[]): void {
    for (const act of acts) if (act.kind === 'undone') this.#done.delete(act.row.id);
    for (const { doneId, need } of needed) this.#done.set(doneId, need);
  }

  /** Written after the rows of the works; answers the word that is told with the command. */
  async keep(
    tx: Tx,
    {
      commandId,
      needed,
      wentOn,
      at,
    }: {
      readonly commandId: string;
      readonly needed: readonly NeededWork[];
      readonly wentOn: boolean;
      readonly at: Date;
    },
  ): Promise<ConsentStanding | null> {
    const { who, row, requestId } = this.#visit;
    const { tenantId, userId } = who.scope;
    for (const { doneId, need, stands, since, again } of needed) {
      const { consent, word } = stands;
      if (word !== 'signed' || again) {
        await insertDoneConsent(tx, {
          ...{ tenantId, doneId, commandId, kind: need.kind, word },
          wentOn: wentOn && word !== 'signed',
          ...{ consentId: consent?.id ?? null, consentOn: consent?.on ?? null },
          ...{ createdBy: userId, createdAt: at },
        });
      }
      // A device's own time never changes the word without a trace.
      if (word === 'signed' && since === null) continue;
      const actor = { tenantId, userId, requestId, at };
      await auditVisit(tx, actor, 'dental.consent_missing', row.id, {
        ...{ patientId: row.patientId, doneId, word, wentOn },
        ...(since !== null && { since }),
        ...(consent && { consentId: consent.id }),
      });
    }
    const worst = gravest(needed.map((n) => n.stands));
    return worst && standingOf(worst);
  }
}
