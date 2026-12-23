// Shared diagnosis shapes (spec A-07 criteria 11, 13, 60; slice A-07-04; the A-07 screen contract's
// `Diagnosis` and `Problem`), apart from the routes so a visit can carry its diagnoses. A diagnosis
// is an item of the platform's curated list or free text; names are data, not labels.
import { z } from 'zod';
import { CalendarDate as Day } from './patient-input.ts';

export const DiagnosisKind = z.enum(['list', 'free_text']).meta({ id: 'DiagnosisKind' });
export type DiagnosisKind = z.infer<typeof DiagnosisKind>;

/** «يمين», «يسار», «الجهتان». */
export const Laterality = z.enum(['right', 'left', 'both']).meta({ id: 'Laterality' });
export type Laterality = z.infer<typeof Laterality>;

/** «مؤكد», «مبدئي». */
export const Certainty = z.enum(['confirmed', 'provisional']).meta({ id: 'Certainty' });
export type Certainty = z.infer<typeof Certainty>;

export const DiagnosisStatus = z.enum(['active', 'resolved']).meta({ id: 'DiagnosisStatus' });
export type DiagnosisStatus = z.infer<typeof DiagnosisStatus>;

/** An item as its list version names it; `lateral`: has a side (improvement 6). */
export const DiagnosisListItem = z
  .object({
    codeSystem: z.string(),
    codeVersion: z.string(),
    code: z.string(),
    nameAr: z.string(),
    nameEn: z.string(),
    listVersion: z.string(),
    lateral: z.boolean(),
  })
  .meta({ id: 'DiagnosisListItem' });
export type DiagnosisListItem = z.infer<typeof DiagnosisListItem>;

/** `list` with kind `list`, `text` with free text; the other null. */
export const NamedDiagnosis = z
  .object({
    kind: DiagnosisKind,
    list: DiagnosisListItem.nullable(),
    text: z.string().nullable(),
  })
  .meta({ id: 'NamedDiagnosis' });
export type NamedDiagnosis = z.infer<typeof NamedDiagnosis>;

/** One diagnosis of a visit. */
export const Diagnosis = NamedDiagnosis.extend({
  id: z.uuid(),
  laterality: Laterality.nullable(),
  certainty: Certainty,
  status: DiagnosisStatus,
  /** Sent back as `expectVersion` by a change or a removal. */
  version: z.int().min(1),
}).meta({ id: 'Diagnosis' });
export type Diagnosis = z.infer<typeof Diagnosis>;

export const ProblemDiagnosis = NamedDiagnosis.extend({
  laterality: Laterality.nullable(),
  certainty: Certainty,
}).meta({ id: 'ProblemDiagnosis' });

export const ProblemResolution = z
  .object({
    on: Day,
    note: z.string().nullable(),
    /** Null when they are no longer a member. */
    byName: z.string().nullable(),
  })
  .meta({ id: 'ProblemResolution' });

/** A line of the chart's problem list (criterion 13); `since`: the day of the signing visit. */
export const Problem = z
  .object({
    id: z.uuid(),
    diagnosis: ProblemDiagnosis,
    since: Day,
    fromVisitId: z.uuid(),
    resolved: ProblemResolution.nullable(),
    version: z.int().min(1),
  })
  .meta({ id: 'Problem' });
export type Problem = z.infer<typeof Problem>;
