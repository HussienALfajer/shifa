// The versions of what a patient was sent, read for the app (app-papers.ts): a summary's words and
// the mouth's copy, as they are now and whether another was shown before.
import { MouthCopy, type PaperDetail, type VisitSummaryDraft } from '@shifa/contracts';
import { patientRelease, patientReleaseVersion, type Tx } from '@shifa/db';
import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { ReleaseRow } from './release-store.ts';

export interface Words {
  now: VisitSummaryDraft;
  before: VisitSummaryDraft | null;
}

/**
 * The words of summaries now, and those the patient was shown before them when they differ: none of
 * those that were taken back.
 */
export async function sentBefore(
  tx: Tx,
  releases: readonly ReleaseRow[],
): Promise<Map<string, Words>> {
  const { releaseId, version, state, found, todo, followUp } = patientReleaseVersion;
  const ids = releases.map((r) => r.id);
  const versions = await tx
    .select({ releaseId, version, state, found, todo, followUp })
    .from(patientReleaseVersion)
    .where(inArray(releaseId, ids))
    .orderBy(asc(version));
  const wordsOf = (v: (typeof versions)[number]): VisitSummaryDraft => ({
    found: v.found ?? '',
    todo: v.todo ?? '',
    followUp: v.followUp ?? '',
  });
  return new Map(
    releases.flatMap((r) => {
      const all = versions.filter((v) => v.releaseId === r.id && v.version <= r.version);
      const own = all.slice(all.findLastIndex((v) => v.state !== 'shown') + 1);
      const last = own.at(-1);
      if (!last) return [];
      const now = wordsOf(last);
      const before = own
        .slice(0, -1)
        .map(wordsOf)
        .findLast((w) => changesOf({ now, before: w }).length > 0);
      return [[r.id, { now, before: before ?? null }]];
    }),
  );
}

/** The copy each release has now; `isAgain`: the patient was shown another before it. */
export async function mouthsOf(
  tx: Tx,
  releases: readonly ReleaseRow[],
): Promise<Map<string, { copy: MouthCopy; isAgain: boolean }>> {
  const { releaseId, version, state, mouth } = patientReleaseVersion;
  const rows = await tx
    .select({
      releaseId,
      version,
      state,
      // Of the earlier ones only that they were.
      mouth: sql<unknown>`case when ${version} = ${patientRelease.version} then ${mouth} end`,
    })
    .from(patientReleaseVersion)
    .innerJoin(patientRelease, eq(patientRelease.id, releaseId))
    .where(
      inArray(
        releaseId,
        releases.map((r) => r.id),
      ),
    );
  return new Map(
    releases.flatMap((r) => {
      const own = rows.filter((v) => v.releaseId === r.id);
      const now = own.find((v) => v.version === r.version && v.mouth !== null);
      const before = own.find((v) => v.version === r.version - 1);
      if (!now) return [];
      return [[r.id, { copy: MouthCopy.parse(now.mouth), isAgain: before?.state === 'shown' }]];
    }),
  );
}

export function changesOf({ now, before }: Words): NonNullable<PaperDetail['summary']>['changed'] {
  if (before === null) return [];
  const fields = [
    ['found', 'found'],
    ['todo', 'todo'],
    ['follow_up', 'followUp'],
  ] as const;
  return fields.flatMap(([field, key]) =>
    before[key] === now[key] ? [] : [{ field, before: before[key], after: now[key] }],
  );
}
