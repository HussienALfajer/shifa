// Chart reads (spec A-03 criteria 18, 19, 25, 33, 36, 41; slice A-03-07): who opened a chart (the
// owner's card and full log, from its `patient.chart_viewed` audit rows), the member's own recently
// opened charts, and the impact of "my patients only" (numbers only). Paths carry chart ids only;
// none of these reads writes a `patient.chart_viewed` row.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { SessionRole } from './identity.ts';
import { PatientCard } from './patient-card.ts';
import { PatientIdParams } from './patients.ts';

/** Reads on a page at most (the full log; the chart's card asks for 5). */
export const CHART_READS_PAGE_MAX = 50;

/** Which openings the log lists (improvement 6): every one, or support sessions' only. */
export const ChartReadsFilter = z.enum(['all', 'only']).meta({ id: 'ChartReadsFilter' });
export type ChartReadsFilter = z.infer<typeof ChartReadsFilter>;

/** Page numbers from 1 (spec gap 14); `pageSize` 1–50 (5 on the card, 50 on the full log). */
export const ChartReadsQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(100_000).optional(),
    pageSize: z.coerce.number().int().min(1).max(CHART_READS_PAGE_MAX).optional(),
    support: ChartReadsFilter.optional(),
  })
  .meta({ id: 'ChartReadsQuery' });
export type ChartReadsQuery = z.infer<typeof ChartReadsQuery>;

/**
 * One opening of the chart (criteria 18, 19, 36): who (the member's name in the clinic; null for a
 * support session, shown as «الدعم الفني» with `supportAgentName`), their role keys in the clinic
 * at that moment, the branch they worked in (null for a clinic-wide session), when, and whether
 * sensitive custom fields were in the answer.
 */
export const ChartReadEntry = z
  .object({
    at: z.iso.datetime(),
    actorName: z.string().nullable(),
    roles: z.array(SessionRole),
    branchName: z.string().nullable(),
    support: z.boolean(),
    supportAgentName: z.string().nullable(),
    sensitiveIncluded: z.boolean(),
  })
  .meta({ id: 'ChartReadEntry' });
export type ChartReadEntry = z.infer<typeof ChartReadEntry>;

/** Newest first; `total` and `supportTotal` count every opening, whatever the filter. */
export const ChartReadPage = z
  .object({
    reads: z.array(ChartReadEntry).max(CHART_READS_PAGE_MAX),
    page: z.int().min(1),
    pageSize: z.int().min(1).max(CHART_READS_PAGE_MAX),
    total: z.int().min(0),
    supportTotal: z.int().min(0),
  })
  .meta({ id: 'ChartReadPage' });
export type ChartReadPage = z.infer<typeof ChartReadPage>;

/** A chart this member opened recently (criterion 25), with when they last opened it. */
export const RecentPatient = PatientCard.extend({ openedAt: z.iso.datetime() }).meta({
  id: 'RecentPatient',
});
export type RecentPatient = z.infer<typeof RecentPatient>;

/** At most 8 distinct charts, newest first; hidden ones left out, a merged one replaced. */
export const RecentPatients = z
  .object({ items: z.array(RecentPatient).max(8) })
  .meta({ id: 'RecentPatients' });
export type RecentPatients = z.infer<typeof RecentPatients>;

/**
 * "My patients only", before and after it is on (criterion 41; improvement 7): doctors it covers
 * out of all doctors, doctors who are also owners (never covered) and active charts with no
 * treating doctor. Numbers only.
 */
export const MyPatientsImpact = z
  .object({
    doctorsCovered: z.int().min(0),
    doctorsTotal: z.int().min(0),
    ownerDoctors: z.int().min(0),
    chartsWithoutDoctor: z.int().min(0),
  })
  .meta({ id: 'MyPatientsImpact' });
export type MyPatientsImpact = z.infer<typeof MyPatientsImpact>;

export const patientsReads = defineContract({
  operationId: 'patientsReads',
  method: 'GET',
  path: '/patients/:id/reads',
  summary: 'Who opened this chart, newest first, by page (writes no read row)',
  request: { params: PatientIdParams, query: ChartReadsQuery },
  // 404 `not_found`: no such chart in this clinic.
  responses: { 200: ChartReadPage, 404: ErrorEnvelope },
});

export const patientsRecent = defineContract({
  operationId: 'patientsRecent',
  method: 'GET',
  path: '/patients/recent',
  summary: 'The charts this member opened last (at most 8; writes no read row)',
  responses: { 200: RecentPatients },
});

export const patientsMyPatientsImpact = defineContract({
  operationId: 'patientsMyPatientsImpact',
  method: 'GET',
  path: '/patients/my-patients/impact',
  summary: 'What “my patients only” covers: numbers of doctors and charts',
  responses: { 200: MyPatientsImpact },
});
