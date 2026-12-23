// Diagnoses (spec A-07 criteria 11–13, 37, 39, 40, 60; slice A-07-04; the screen contract's «منتقي
// التشخيص» rows), for the doctor (`clinical.notes.write`).
// * While no reviewed version of the curated list is live, its search answers 409 `list_hidden`;
//   free text, favourites and recent ones go on working.
// * A diagnosis typed or searched travels in a body, never in a URL; a favourite's path carries a
//   code of the public classification, no patient's.
// * Additions carry `commandId` and `deviceTime`, so a device replays the ones it kept offline.
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import {
  Certainty,
  Diagnosis,
  DiagnosisKind,
  DiagnosisListItem,
  DiagnosisStatus,
  Laterality,
  NamedDiagnosis,
  Problem,
} from './clinical-diagnosis-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const DIAGNOSIS_RULES = {
  textMax: 200,
  queryMin: 2,
  queryMax: 100,
  resultsMax: 20,
  /** «آخر ما استعملت»: how many, over how many days. */
  recentMax: 10,
  recentDays: 90,
  favouritesMax: 100,
  /** Diagnoses in one visit. */
  visitMax: 50,
  resolveNoteMax: 200,
} as const;

/** PostgreSQL text holds no NUL character. */
const typed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !t.includes('\u0000'));
const Code = z.string().regex(/^[A-Z][0-9]{2}(\.[0-9])?$/);
const ListVersion = z.string().min(1).max(20);

export const DiagnosisListVisibility = z
  .enum(['live', 'hidden'])
  .meta({ id: 'DiagnosisListVisibility' });

/** The curated list for clinics: live with its review, or hidden (gap 6). */
export const DiagnosisListState = z
  .object({
    state: DiagnosisListVisibility,
    /** Null, all three, while hidden. */
    version: z.string().nullable(),
    reviewedByName: z.string().nullable(),
    reviewedOn: CalendarDate.nullable(),
  })
  .meta({ id: 'DiagnosisListState' });
export type DiagnosisListState = z.infer<typeof DiagnosisListState>;

export const FavouriteDiagnosis = NamedDiagnosis.extend({ id: z.uuid() }).meta({
  id: 'FavouriteDiagnosis',
});
export type FavouriteDiagnosis = z.infer<typeof FavouriteDiagnosis>;

export const DiagnosisStart = z
  .object({
    list: DiagnosisListState,
    /** The patient's active problems, newest first: the picker's first group (improvement 5). */
    problems: z.array(Problem),
    favourites: z.array(FavouriteDiagnosis),
    /** The doctor's own of the last 90 days, newest first, each once. */
    recent: z.array(NamedDiagnosis),
  })
  .meta({ id: 'DiagnosisStart' });
export type DiagnosisStart = z.infer<typeof DiagnosisStart>;

export const DiagnosisStartQuery = z
  .object({ patientId: z.uuid() })
  .meta({ id: 'DiagnosisStartQuery' });

export const DiagnosisSearchRequest = z
  .strictObject({
    query: typed(DIAGNOSIS_RULES.queryMax).min(DIAGNOSIS_RULES.queryMin),
    limit: z.int().min(1).max(DIAGNOSIS_RULES.resultsMax).default(DIAGNOSIS_RULES.resultsMax),
    /** The visit being written: its diagnoses are marked `inVisit`. */
    visitId: z.uuid().optional(),
  })
  .meta({ id: 'DiagnosisSearchRequest' });
export type DiagnosisSearchRequest = z.infer<typeof DiagnosisSearchRequest>;

export const DiagnosisMatchField = z
  .enum(['nameAr', 'nameEn', 'code'])
  .meta({ id: 'DiagnosisMatchField' });

/** `[start, end)` in UTF-16 units of the field, shown bold. */
export const DiagnosisMatch = z
  .object({
    field: DiagnosisMatchField,
    start: z.int().min(0),
    end: z.int().min(1),
  })
  .meta({ id: 'DiagnosisMatch' });
export type DiagnosisMatch = z.infer<typeof DiagnosisMatch>;

export const DiagnosisSearchItem = DiagnosisListItem.extend({
  match: z.array(DiagnosisMatch),
  favourite: z.boolean(),
  inVisit: z.boolean(),
}).meta({ id: 'DiagnosisSearchItem' });
export type DiagnosisSearchItem = z.infer<typeof DiagnosisSearchItem>;

export const DiagnosisSearchResult = z
  .object({ items: z.array(DiagnosisSearchItem) })
  .meta({ id: 'DiagnosisSearchResult' });
export type DiagnosisSearchResult = z.infer<typeof DiagnosisSearchResult>;

/** `code` and `listVersion` with kind `list`, `text` with free text; nothing else. */
export const AddDiagnosisRequest = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: Stamp,
    kind: DiagnosisKind,
    code: Code.optional(),
    listVersion: ListVersion.optional(),
    text: typed(DIAGNOSIS_RULES.textMax).optional(),
    laterality: Laterality.nullable().default(null),
    certainty: Certainty,
  })
  .refine(
    (b) =>
      b.kind === 'list'
        ? b.code !== undefined && b.listVersion !== undefined && b.text === undefined
        : b.text !== undefined && b.code === undefined && b.listVersion === undefined,
    { path: ['kind'] },
  )
  .meta({ id: 'AddDiagnosisRequest' });
export type AddDiagnosisRequest = z.infer<typeof AddDiagnosisRequest>;

export const VisitDiagnosisParams = z
  .object({ id: z.uuid(), diagnosisId: z.uuid() })
  .meta({ id: 'VisitDiagnosisParams' });

/** Only what changes; `laterality` null takes the side off. */
export const ChangeDiagnosisRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    laterality: Laterality.nullable().optional(),
    certainty: Certainty.optional(),
    status: DiagnosisStatus.optional(),
  })
  .meta({ id: 'ChangeDiagnosisRequest' });
export type ChangeDiagnosisRequest = z.infer<typeof ChangeDiagnosisRequest>;

export const RemoveDiagnosisQuery = z
  .object({ expectVersion: z.coerce.number().int().min(1) })
  .meta({ id: 'RemoveDiagnosisQuery' });

export const FavouriteCodeParams = z.object({ code: Code }).meta({ id: 'FavouriteCodeParams' });
/** A favourite's code, or the id of a free-text one. */
export const FavouriteKeyParams = z
  .object({ code: z.union([Code, z.uuid()]) })
  .meta({ id: 'FavouriteKeyParams' });

export const AddFavouriteTextRequest = z
  .strictObject({ text: typed(DIAGNOSIS_RULES.textMax) })
  .meta({ id: 'AddFavouriteTextRequest' });

export const ProblemParams = z.object({ id: z.uuid() }).meta({ id: 'ProblemParams' });

export const ResolveProblemRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    /** A calendar date in the zone of the branch that recorded the problem, not after today. */
    on: RealDate,
    note: typed(DIAGNOSIS_RULES.resolveNoteMax).optional(),
  })
  .meta({ id: 'ResolveProblemRequest' });
export type ResolveProblemRequest = z.infer<typeof ResolveProblemRequest>;

export const clinicalDiagnosesStart = defineContract({
  operationId: 'clinicalDiagnosesStart',
  method: 'GET',
  path: '/clinical/diagnoses/start',
  summary:
    'The picker before typing: the list’s state, the patient’s problems, favourites, recent (writes one `clinical.chart_viewed` audit row)',
  // 404 `not_found`: a chart outside «مرضاي فقط» or none.
  request: { query: DiagnosisStartQuery },
  responses: { 200: DiagnosisStart, 404: ErrorEnvelope },
});

export const clinicalDiagnosesSearch = defineContract({
  operationId: 'clinicalDiagnosesSearch',
  method: 'POST',
  path: '/clinical/diagnoses/search',
  summary: 'Search the live curated list by Arabic name (normalised), English name or code',
  // 409 `list_hidden`; 404 a `visitId` the member may not read; 403 `forbidden` another doctor's.
  request: { body: DiagnosisSearchRequest },
  responses: { 200: DiagnosisSearchResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalDiagnosisAdd = defineContract({
  operationId: 'clinicalDiagnosisAdd',
  method: 'POST',
  path: '/clinical/visits/:id/diagnoses',
  summary: 'Add a diagnosis to one’s own draft visit, from the list or as free text',
  // 409 `duplicate_diagnosis`, `diagnosis_limit`, `visit_signed`, `command_id_taken`; 400
  // `validation_failed`
  // (`not_lateral`, `unknown_diagnosis`: a code or version no clinic was ever given); 403
  // `forbidden` (another doctor's visit); 404 as for a visit's read.
  request: { params: VisitParams, body: AddDiagnosisRequest },
  responses: { 200: Diagnosis, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalDiagnosisChange = defineContract({
  operationId: 'clinicalDiagnosisChange',
  method: 'PATCH',
  path: '/clinical/visits/:id/diagnoses/:diagnosisId',
  summary: 'Change a diagnosis’ certainty, side or status while its visit is a draft',
  // 409 `stale` with who saved and when, `visit_signed`; 400 `validation_failed` (`not_lateral`).
  request: { params: VisitDiagnosisParams, body: ChangeDiagnosisRequest },
  responses: { 200: Diagnosis, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalDiagnosisRemove = defineContract({
  operationId: 'clinicalDiagnosisRemove',
  method: 'DELETE',
  path: '/clinical/visits/:id/diagnoses/:diagnosisId',
  summary: 'Remove a diagnosis from a draft visit',
  // 409 `stale`, `visit_signed`; 404 also once removed.
  request: { params: VisitDiagnosisParams, query: RemoveDiagnosisQuery },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const meDiagnosisFavouriteAdd = defineContract({
  operationId: 'meDiagnosisFavouriteAdd',
  method: 'PUT',
  path: '/me/diagnosis-favourites/:code',
  summary: 'Keep a list diagnosis among one’s favourites in this clinic',
  // 404 `not_found`: a code no clinic was ever given; 409 `favourite_limit`.
  request: { params: FavouriteCodeParams },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const meDiagnosisFavouriteAddText = defineContract({
  operationId: 'meDiagnosisFavouriteAddText',
  method: 'POST',
  path: '/me/diagnosis-favourites',
  summary: 'Keep a free-text diagnosis among one’s favourites in this clinic (the same text once)',
  // 409 `favourite_limit`.
  request: { body: AddFavouriteTextRequest },
  responses: { 200: FavouriteDiagnosis, 409: ErrorEnvelope },
});

export const meDiagnosisFavouriteRemove = defineContract({
  operationId: 'meDiagnosisFavouriteRemove',
  method: 'DELETE',
  path: '/me/diagnosis-favourites/:code',
  summary: 'Take a diagnosis off one’s favourites, by its code or a free-text one’s id',
  request: { params: FavouriteKeyParams },
  responses: { 204: null },
});

export const clinicalProblemResolve = defineContract({
  operationId: 'clinicalProblemResolve',
  method: 'POST',
  path: '/clinical/problems/:id/resolve',
  summary: 'Resolve a problem of a chart on a date',
  // 409 `stale` (also once resolved); 400 `validation_failed` (`future_date`, `before_since`);
  // 404 as for a chart.
  request: { params: ProblemParams, body: ResolveProblemRequest },
  responses: { 200: Problem, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
