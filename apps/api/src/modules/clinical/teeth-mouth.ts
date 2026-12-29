// The mouth of a chart as others than the chart's own screen need it (slice B-01-06): whole for a
// paper and a reading, or as signed visits made it for the patient. Every caller writes the audit row
// of its read.

import { isDeepStrictEqual } from 'node:util';
import type { ToothVersion } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type Mouth, mouthOf, mouthOfVisits, questionsOf } from '@shifa/dental-chart';
import { ApiError } from '../../platform/errors.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { clinicalAge } from './age.ts';
import { eventsOf, mergesOf, type StoredEvent, type VisitMark, visitMarks } from './teeth-store.ts';

export const ageOn = (chart: ClinicalChart, day: string): number =>
  clinicalAge(chart.birthDate, day, false).years;

export interface ChartMouth {
  readonly mouth: Mouth<StoredEvent>;
  readonly events: readonly StoredEvent[];
  readonly visits: ReadonlyMap<string, VisitMark>;
}
export async function mouthOfChart(
  tx: Tx,
  chart: ClinicalChart,
  today: string,
): Promise<ChartMouth> {
  const events = await eventsOf(tx, chart.id);
  const { merges } = await mergesOf(tx, chart.id, events);
  const mouth = mouthOf(events, ageOn(chart, today), merges);
  return { mouth, events, visits: await visitMarks(tx, chart.id) };
}
/** Only what signed visits wrote: the most a patient is ever sent. */
export const signedMouth = ({ mouth, visits }: ChartMouth): Mouth<StoredEvent> =>
  mouthOfVisits(mouth, (id) => visits.get(id)?.state === 'signed');

export const versionsIn = (mouth: Mouth): ToothVersion[] =>
  [...mouth.versions]
    .map(([tooth, version]) => ({ tooth, version }))
    .sort((a, b) => a.tooth - b.tooth);

/** 409 `stale` when somebody recorded since `seen` was looked at; a tooth not named is at 0. */
export function assertSeen(mouth: Mouth, seen: readonly ToothVersion[]): void {
  const plain = (all: readonly ToothVersion[]) =>
    all.filter((v) => v.version > 0).toSorted((a, b) => a.tooth - b.tooth);
  if (!isDeepStrictEqual(plain(seen), plain(versionsIn(mouth)))) throw new ApiError(409, 'stale');
}

/** 409 while merged charts disagree: neither of the two answers may leave the clinic. */
export function assertSettled(mouth: Mouth): void {
  if (questionsOf(mouth).some((q) => !q.same)) throw new ApiError(409, 'teeth_unsettled');
}
