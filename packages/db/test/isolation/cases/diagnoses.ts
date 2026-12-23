// Isolation cases of the A-07-04 tables: `visit_diagnosis` (changed and removed while a draft),
// `visit_diagnosis_revision` (append-only), `chart_problem` (resolved in place, never deleted) and
// `doctor_diagnosis_favourite` (never updated). The same ids in both clinics: unique within a clinic
// only. The diagnoses are invented.
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import {
  chartProblem,
  doctorDiagnosisFavourite,
  visitDiagnosis,
  visitDiagnosisRevision,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';
import { prepareVisit, VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation diagnosis author');
const DIAGNOSIS = fixtureId('isolation diagnosis');
const PROBLEM = fixtureId('isolation chart problem');
const FAVOURITE = fixtureId('isolation favourite');
const AT = new Date('2026-12-23T08:00:00Z');

export const visitDiagnosisCase = defineIsolationCase({
  table: 'visit_diagnosis',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitDiagnosis).values({
      tenantId,
      id: DIAGNOSIS,
      visitId: VISIT,
      kind: 'list',
      code: 'J00',
      listVersion: '2026.1',
      certainty: 'confirmed',
      addedBy: ACTOR,
      addedAt: AT,
      savedBy: ACTOR,
      savedAt: AT,
    });
  },
  paths: {
    'a diagnosis by id': (tx) =>
      tx.select().from(visitDiagnosis).where(eq(visitDiagnosis.id, DIAGNOSIS)),
    'the diagnoses of a visit': (tx) =>
      tx
        .select()
        .from(visitDiagnosis)
        .where(inArray(visitDiagnosis.visitId, [VISIT])),
    'what a doctor added lately': (tx) =>
      tx
        .select()
        .from(visitDiagnosis)
        .where(eq(visitDiagnosis.addedBy, ACTOR))
        .orderBy(desc(visitDiagnosis.addedAt)),
  },
});

export const visitDiagnosisRevisionCase = defineIsolationCase({
  table: 'visit_diagnosis_revision',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitDiagnosisRevision).values({
      tenantId,
      visitId: VISIT,
      diagnosisId: DIAGNOSIS,
      version: 1,
      kind: 'free_text',
      text: 'تشخيص مختلق',
      certainty: 'provisional',
      status: 'active',
      savedBy: ACTOR,
      savedAt: AT,
      removed: true,
      replacedBy: ACTOR,
      replacedAt: AT,
    });
  },
  paths: {
    'what a visit’s diagnoses were': (tx) =>
      tx.select().from(visitDiagnosisRevision).where(eq(visitDiagnosisRevision.visitId, VISIT)),
  },
});

export const chartProblemCase = defineIsolationCase({
  table: 'chart_problem',
  prepare: prepareVisit,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(chartProblem).values({
      tenantId,
      id: PROBLEM,
      patientId: chartId(0),
      kind: 'list',
      code: 'I10',
      listVersion: '2026.1',
      certainty: 'confirmed',
      fromVisitId: VISIT,
      since: '2026-12-23',
      createdBy: ACTOR,
    });
  },
  paths: {
    'a problem by id': (tx) => tx.select().from(chartProblem).where(eq(chartProblem.id, PROBLEM)),
    'a chart’s active problems': (tx) =>
      tx
        .select()
        .from(chartProblem)
        .where(and(eq(chartProblem.patientId, chartId(0)), isNull(chartProblem.resolvedOn))),
  },
});

export const doctorDiagnosisFavouriteCase = defineIsolationCase({
  table: 'doctor_diagnosis_favourite',
  prepare: prepareVisit,
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx.insert(doctorDiagnosisFavourite).values({
      tenantId,
      id: FAVOURITE,
      memberId: parentsOf(tenantId).membership,
      kind: 'free_text',
      text: 'تشخيص مفضل مختلق',
    });
  },
  paths: {
    'a doctor’s favourites': (tx) =>
      tx.select().from(doctorDiagnosisFavourite).where(eq(doctorDiagnosisFavourite.id, FAVOURITE)),
  },
});
