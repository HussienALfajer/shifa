// How the treatments of a chart stand for consent (spec B-02c criteria 11–13; slice B-02-09): the rules
// are `@shifa/dental-plans`' (consents.ts), and here what they are asked with: what the patient said,
// what is done, and which consent a treatment needs, by the price list as it is now.
import { ConsentKind, type PlanItemConsent, type ServiceDental } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Mouth, ToothHeld } from '@shifa/dental-chart';
import {
  type ConsentDone,
  type ConsentGiven,
  type ConsentNeeded,
  type ConsentStands,
  consentFor,
  consentKindOf,
} from '@shifa/dental-plans';
import { treatmentsOfClinic } from '../billing/index.ts';
import { type ClinicalChart, signsFrom } from '../patients/index.ts';
import {
  type ConsentRow,
  consentsOfChart,
  type DoneWork,
  doneWorksOf,
  type KeptConsent,
  keptWordsOf,
} from './consent-store.ts';
import { teethOf, unitsOf } from './plan-chart.ts';
import type { PlanLine } from './plan-lines.ts';

type Records = Pick<Mouth, 'records'>;
const kindIn = (said: string | null) => ConsentKind.safeParse(said).data ?? null;

type Birth = Pick<ClinicalChart, 'birthDate'>;
/** Who signs for a patient under 18 (OD-345). */
export const GUARDIANS: readonly (string | null)[] = ['father', 'mother', 'guardian'];

/** What a consent did not say yet at a moment that is over. */
export interface Later {
  /** The refusal or the withdrawal. */
  readonly said: (row: ConsentRow) => boolean;
  readonly signed: (row: ConsentRow) => boolean;
}
/**
 * How a signature covers by the birth date as it is now, which may have been corrected since; null: it
 * does not, for under 18 a parent or guardian signs. `adultOn`: the day the patient turns 18, where it
 * ends: also of a guardian who signed, without a reason, for who turns out to have been 18 by then. A
 * paper whose signer was not typed stands as its photo shows.
 */
function signedFor(
  { signerName, signerRelation, signerReason }: ConsentRow,
  { birth, on }: { readonly birth: Birth; readonly on: string },
): Pick<ConsentGiven, 'adultOn'> | null {
  const adult = signsFrom(birth);
  if (on < adult) {
    return signerName === null || GUARDIANS.includes(signerRelation) ? { adultOn: adult } : null;
  }
  const isTheirs = signerName === null || signerRelation === null || signerReason !== null;
  return { adultOn: isTheirs ? null : adult };
}
/** On the day a work was done; a signature that came later counts. */
const afterDay = (day: string): Later => ({
  said: ({ saidOn }) => saidOn !== null && saidOn > day,
  signed: () => false,
});
/**
 * For work that reached the server later than it was done (criteria 13, 14). A paper has a day and no
 * hour: one of the same day was there, unless the dentist said that they went on without.
 */
export const afterWork = ({
  at,
  day,
  wentOn,
}: {
  readonly at: Date;
  readonly day: string;
  readonly wentOn: boolean;
}): Later => ({
  said: ({ saidOn, saidAt }) => saidOn !== null && saidAt !== null && saidAt > at && saidOn >= day,
  signed: ({ signedOn, signedAt, photoId }) =>
    signedOn !== null &&
    signedAt !== null &&
    signedAt > at &&
    (photoId === null || wentOn ? signedOn >= day : signedOn > day),
});
/** Work that is done, by the row it is accounted for by. */
type Done = ConsentDone & { readonly id: string; readonly serviceId: string | null };

/**
 * What the patient said last with one consent; null: nothing yet, or it was a mistake. `later`: as it was
 * at a moment that is over: one taken back later was signed, a later refusal was not there.
 */
export function givenOf(
  { row, items, unseen }: KeptConsent,
  birth: Birth,
  later?: Later,
): ConsentGiven | null {
  const { id, kind } = row;
  const said = (): Pick<ConsentGiven, 'state' | 'on' | 'at' | 'adultOn'> | null => {
    const { state, saidOn, saidAt } = row;
    const isLater = later?.said(row) ?? false;
    if (state === 'refused' && isLater) return null;
    if (state === 'refused' || (state === 'withdrawn' && !isLater)) {
      if (saidOn === null || saidAt === null) return null;
      return { state, on: saidOn, at: saidAt.getTime(), adultOn: null };
    }
    if (!['signed', 'on_paper', 'withdrawn'].includes(state) || unseen) return null;
    if (row.signedOn === null || row.signedAt === null || later?.signed(row)) return null;
    const { signedOn: on, signedAt } = row;
    const covers = signedFor(row, { birth, on });
    return covers && { state: 'signed', on, at: signedAt.getTime(), ...covers };
  };
  const last = said();
  return last && { id, kind, ...last, items };
}

/** The consents of a chart and the work they were for, read once for a request. */
export class ConsentsNow {
  readonly #given: readonly ConsentGiven[];
  private constructor(
    readonly all: readonly KeptConsent[],
    readonly done: readonly Done[],
    private readonly birth: Birth,
    private readonly services: ReadonlyMap<string, ServiceDental>,
  ) {
    this.#given = all.flatMap((c) => givenOf(c, birth) ?? []);
  }

  static async read(tx: Tx, chart: ClinicalChart, mouth: Records): Promise<ConsentsNow> {
    const all = await consentsOfChart(tx, chart.id);
    const services = await treatmentsOfClinic(tx);
    const works = await doneWorksOf(tx, chart.id);
    return new ConsentsNow(
      all,
      works.flatMap((w) => doneOf(w, mouth, services) ?? []),
      chart,
      services,
    );
  }

  /** Which consent a treatment needs: as the price list says now, else as it was offered. */
  kindOf(serviceId: string | null, offered: string | null): ConsentKind | null {
    return serviceKind(this.services, serviceId, offered);
  }

  /**
   * `done`: beside the work that is done already, more that a request did before this. `later`: of work
   * that was done before now.
   */
  stands(
    need: ConsentNeeded,
    today: string,
    { done = this.done, later }: { done?: readonly ConsentDone[]; later?: Later | undefined } = {},
  ): ConsentStands {
    const given = later ? this.#givenBefore(later) : this.#given;
    return consentFor(need, given, { done, today });
  }
  readonly #givenBefore = (later: Later): ConsentGiven[] =>
    this.all.flatMap((c) => givenOf(c, this.birth, later) ?? []);
  /** How it stood for work that is done, on its day; a signature that came later counts. */
  stood(need: ConsentNeeded, doneOn: string, isOwn: (done: Done) => boolean): ConsentStands {
    const given = this.#givenBefore(afterDay(doneOn));
    const done = this.done.filter((d) => !isOwn(d));
    return consentFor(need, given, { done, today: doneOn });
  }
}

const serviceKind = (
  services: ReadonlyMap<string, ServiceDental>,
  serviceId: string | null,
  offered: string | null,
): ConsentKind | null => {
  const listed = serviceId === null ? undefined : services.get(serviceId);
  return listed ? listed.consentKind : kindIn(offered);
};
/** Of work whose treatment nobody named: what it is on the chart. */
export const kindOfRecords = (units: readonly ToothHeld[]): ConsentKind | null => {
  for (const { values } of units) {
    const kind = consentKindOf(values.item);
    if (kind) return kind;
  }
  return null;
};

function doneOf(
  work: DoneWork,
  mouth: Records,
  services: ReadonlyMap<string, ServiceDental>,
): Done | null {
  const units = unitsOf(mouth, work.recordIds);
  const { serviceId, planItemId, recordIds, createdAt } = work;
  const named = serviceId !== null || planItemId !== null;
  const kind = named ? serviceKind(services, serviceId, work.offered) : kindOfRecords(units);
  if (!kind) return null;
  const place = { planItemId, recordIds, teeth: teethOf(units), area: units[0]?.area ?? null };
  return { ...place, kind, id: work.id, serviceId, at: createdAt.getTime() };
}

export const saidOf = ({ word, consent }: ConsentStands): PlanItemConsent => ({
  word,
  on: consent?.on ?? null,
});

/** The word of each treatment of plans that needs a consent; what was kept when it was done stays. */
export async function consentsOfLines(
  tx: Tx,
  now: ConsentsNow,
  lines: readonly PlanLine[],
  today: string,
): Promise<ReadonlyMap<string, PlanItemConsent>> {
  const isDone = (l: PlanLine) => l.doneOn !== null;
  const kept = await keptWordsOf(
    tx,
    lines.filter(isDone).map((l) => l.id),
  );
  return new Map(
    lines.flatMap((line) => {
      const { id, serviceId, consentKind, recordIds, teeth, area, doneOn } = line;
      const word = kept.get(id);
      // Signed when it was done again: as long as that consent stands, like any other.
      if (word && word.word !== 'signed') return [[id, { word: word.word, on: word.on }] as const];
      const kind = now.kindOf(serviceId, consentKind);
      if (!kind) return [];
      const need = { planItemId: id, recordIds, teeth, area, kind };
      if (doneOn === null) return [[id, saidOf(now.stands(need, today))] as const];
      const then = now.stood(need, doneOn, (d) => d.planItemId === id);
      // Done before consents were asked for, or its consent was cancelled since: nothing to say.
      return then.word === 'signed' ? [[id, saidOf(then)] as const] : [];
    }),
  );
}
