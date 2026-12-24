// What of a bundle is added to a visit (slice A-08-07; `A08ApplyBundle`; spec A-08 criteria 18, 46), pure:
// the four parts, each ticked until the doctor says otherwise; what the visit has already is not
// offered; a drug that meets a recorded allergy is never ticked by itself, only one by one.
import { ADVICE_PART, FOLLOW_UP_PART } from '@shifa/contracts';
import { nameOf as diagnosisName } from '../diagnosis/model.ts';
import { nameOf } from '../prescription/model.ts';
import type { BundlePreview, VisitPlan } from './data.ts';

export type PartKey = 'diagnoses' | 'lines' | 'advice' | 'followUp';
export type PreviewLine = BundlePreview['lines'][number];

export interface Ticks {
  /** The parts the doctor took the tick off. */
  off: ReadonlySet<PartKey>;
  /** The lines added over an allergy, by id. */
  forced: ReadonlySet<string>;
}
export const ALL_ON: Ticks = { off: new Set(), forced: new Set() };

export const toggled = <T>(set: ReadonlySet<T>, value: T, on: boolean): ReadonlySet<T> => {
  const next = new Set(set);
  if (on) next.add(value);
  else next.delete(value);
  return next;
};

/** It meets a recorded allergy: added only when the doctor says so for it. */
export const meets = (line: PreviewLine): boolean => !line.already && line.safety.state === 'match';

export interface Plan {
  /** The parts the bundle has, in the order shown. */
  parts: { key: PartKey; on: boolean; possible: boolean }[];
  /** What is sent. */
  ids: string[];
  /** The lines that would join the draft, and those an allergy keeps out. */
  added: PreviewLine[];
  skipped: PreviewLine[];
  /** More lines than the draft takes. */
  noRoom: boolean;
  /** The doctor wants none of the lines: nothing is said to have been kept out. */
  linesOff: boolean;
}

export function planOf(preview: BundlePreview, { off, forced }: Ticks): Plan {
  const { diagnoses, lines, advice, followUp, linesLeft } = preview;
  const offered = lines.filter((l) => !l.already);
  const skipped = offered.filter((l) => meets(l) && !forced.has(l.id));
  const added = offered.filter((l) => !skipped.includes(l));
  const noRoom = added.length > linesLeft;
  const newDiagnoses = diagnoses.filter((d) => !d.already);
  const has: Record<PartKey, { there: boolean; possible: boolean; ids: string[] }> = {
    diagnoses: {
      there: diagnoses.length > 0,
      possible: newDiagnoses.length > 0,
      ids: newDiagnoses.map((d) => d.id),
    },
    lines: {
      there: lines.length > 0,
      possible: added.length > 0 && !noRoom,
      ids: added.map((l) => l.id),
    },
    advice: {
      there: advice !== null,
      possible: advice !== null && !advice.already && advice.fits,
      ids: [ADVICE_PART],
    },
    followUp: { there: followUp !== null, possible: followUp !== null, ids: [FOLLOW_UP_PART] },
  };
  const parts = (['diagnoses', 'lines', 'advice', 'followUp'] as const)
    .filter((key) => has[key].there)
    .map((key) => ({ key, possible: has[key].possible, on: has[key].possible && !off.has(key) }));
  const on = parts.filter((p) => p.on).map((p) => p.key);
  const linesOn = on.includes('lines');
  return {
    parts,
    ids: on.flatMap((key) => has[key].ids),
    added: linesOn ? added : [],
    skipped,
    noRoom,
    linesOff: off.has('lines'),
  };
}

/** What was added, held on this screen to be said over the visit until it is left. */
export interface Applied {
  applicationId: string;
  diagnoses: string[];
  drugs: string[];
  advice: boolean;
  skipped: Met;
  /** Those in the draft that wait for the reason to go on, as the server checked them. */
  forced: Met;
  /** The draft its lines are in. */
  prescriptionId: string | null;
}

type Line = Pick<PreviewLine, 'drug' | 'freeText' | 'safety'>;
export type MetAllergy = Pick<Line['safety']['allergies'][number], 'agent' | 'severity'>;
export interface Met {
  names: string[];
  allergies: MetAllergy[];
}

const lineName = (line: Line): string => nameOf({ drug: line.drug, free: line.freeText });
const metBy = (lines: readonly Line[]): Met => {
  const allergies = new Map<string, MetAllergy>();
  for (const { agent, severity } of lines.flatMap((l) => l.safety.allergies))
    allergies.set(agent, { agent, severity });
  return { names: lines.map(lineName), allergies: [...allergies.values()] };
};

export function appliedOf(
  preview: BundlePreview,
  plan: Plan,
  answer: Pick<VisitPlan, 'applicationId'> & {
    prescription: Pick<NonNullable<VisitPlan['prescription']>, 'id' | 'lines'> | null;
  },
): Applied {
  const on = new Set(plan.parts.filter((p) => p.on).map((p) => p.key));
  const added = new Set(plan.added.map(lineName));
  // An allergy recorded while the dialog was open is only in the answer.
  const waiting = (answer.prescription?.lines ?? []).filter(
    (l) =>
      added.has(lineName(l)) && l.safety.state === 'match' && l.safety.acknowledgement === null,
  );
  return {
    applicationId: answer.applicationId,
    diagnoses: on.has('diagnoses')
      ? preview.diagnoses.filter((d) => !d.already).map(diagnosisName)
      : [],
    drugs: plan.added.map(lineName),
    advice: on.has('advice'),
    skipped: metBy(plan.linesOff ? [] : plan.skipped),
    forced: metBy(waiting),
    prescriptionId: plan.added.length > 0 ? (answer.prescription?.id ?? null) : null,
  };
}
