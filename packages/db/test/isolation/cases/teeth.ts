// Isolation cases of the B-01-02 and B-01-03 tables: `tooth_event` and `tooth_merge` (append-only),
// and `dental_favourite` (its bar replaced in place, never deleted). The same ids in both clinics: unique within a clinic only.
import { and, eq, inArray } from 'drizzle-orm';
import { dentalFavourite, toothEvent, toothMerge, visit } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareMemberships } from './parents.ts';
import { chartId } from './patients.ts';
import { prepareVisit, VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation tooth author');
const RECORD = fixtureId('isolation tooth record');
const AT = new Date('2026-12-28T08:00:00Z');

/** Caries on 16, as its first event. */
export const toothEventRow = (tenantId: string) => ({
  tenantId,
  id: fixtureId('isolation tooth event'),
  visitId: VISIT,
  commandId: fixtureId('isolation tooth command'),
  command: 'add' as const,
  subject: 'tooth' as const,
  recordId: RECORD,
  version: 1,
  kind: 'added' as const,
  tooth: 16,
  beside: false,
  item: 'caries',
  status: 'finding' as const,
  surfaces: ['M' as const, 'O' as const],
  referred: false,
  day: '2026-12-28',
  writtenBy: ACTOR,
  writtenAt: AT,
  position: 0,
});

export const toothEventCase = defineIsolationCase({
  table: 'tooth_event',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(toothEvent).values(toothEventRow(tenantId));
  },
  paths: {
    'the events of a chart, in order': (tx) =>
      tx
        .select({ tenantId: toothEvent.tenantId, id: toothEvent.id })
        .from(toothEvent)
        .innerJoin(
          visit,
          and(eq(visit.tenantId, toothEvent.tenantId), eq(visit.id, toothEvent.visitId)),
        )
        .where(eq(visit.patientId, chartId(0)))
        .orderBy(toothEvent.writtenAt, toothEvent.position),
    'whether an id is taken': (tx) =>
      tx
        .select()
        .from(toothEvent)
        .where(inArray(toothEvent.recordId, [RECORD])),
    'the visits that hold events': (tx) =>
      tx
        .select()
        .from(toothEvent)
        .where(inArray(toothEvent.visitId, [VISIT])),
  },
});

/** The visit as the kept chart's side of a merge. */
export const toothMergeRow = (tenantId: string) => ({
  tenantId,
  mergeId: fixtureId('isolation tooth merge'),
  visitId: VISIT,
  kept: true,
  mergedBy: ACTOR,
  mergedAt: AT,
});

export const toothMergeCase = defineIsolationCase({
  table: 'tooth_merge',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(toothMerge).values(toothMergeRow(tenantId));
  },
  paths: {
    'the merges of a chart': (tx) =>
      tx
        .select({ tenantId: toothMerge.tenantId, mergeId: toothMerge.mergeId })
        .from(toothMerge)
        .innerJoin(
          visit,
          and(eq(visit.tenantId, toothMerge.tenantId), eq(visit.id, toothMerge.visitId)),
        )
        .where(eq(visit.patientId, chartId(0)))
        .orderBy(toothMerge.mergedAt),
    'the merges of its visits': (tx) =>
      tx
        .select()
        .from(toothMerge)
        .where(inArray(toothMerge.visitId, [VISIT])),
  },
});

export const dentalFavouriteCase = defineIsolationCase({
  table: 'dental_favourite',
  prepare: prepareMemberships,
  updatable: { column: 'updated_at', value: '2026-12-28T09:00:00Z' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalFavourite).values({
      tenantId,
      memberId: parentsOf(tenantId).membership,
      adult: ['caries', 'filling'],
      child: ['pulpotomy'],
      updatedAt: AT,
    });
  },
  paths: {
    'a member’s favourites': (tx) => tx.select().from(dentalFavourite),
  },
});
