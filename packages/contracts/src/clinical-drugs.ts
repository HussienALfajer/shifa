// Drugs as clinics use them (spec A-08 criteria 1–4, 42, 45, 54, 58; slice A-08-02; the screen
// contract's «الوصفة», «قوالبي وباقاتي» and «أدوية العيادة» rows).
// * The platform's drugs, Shifa's prescription templates and the reports' wording are offered only
//   while a reviewed version is live; `listState` says so. The clinic's own drugs and a doctor's
//   favourites work from the first day, hidden list or not.
// * What is searched travels in a body, never in a URL; a path carries the key of a published list
//   or a clinic drug's id.
// * The clinic's drugs are one list for the owner (`clinical.setup.manage`) and the doctors
//   (`clinical.notes.write`); a doctor changes only what they added. None is deleted.
import { z } from 'zod';
import { ClinicDrugState, Dose, Drug, DrugForm, DrugSource } from './clinical-drug-shapes.ts';
import { FoundSafety } from './clinical-prescription-shapes.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

export const DRUG_RULES = {
  nameMax: 120,
  strengthMax: 40,
  tradeNameMax: 80,
  queryMin: 2,
  queryMax: 100,
  resultsMax: 30,
  favouritesMax: 100,
  /** A clinic's own drugs, archived ones included. */
  clinicDrugsMax: 1000,
  clinicPage: 50,
  searchesPerMinute: 120,
} as const;

/** One line of text; PostgreSQL text holds no NUL character. */
const typed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !/\p{Cc}/u.test(t));
const Query = typed(DRUG_RULES.queryMax);
const GroupKey = z.string().regex(/^[a-z][a-z0-9-]{1,39}$/);

export const PlatformListVisibility = z
  .enum(['live', 'hidden'])
  .meta({ id: 'PlatformListVisibility' });

/** Whether clinics have a reviewed version of a platform list now; `version` is null while hidden. */
export const PlatformListState = z
  .object({ state: PlatformListVisibility, version: z.string().nullable() })
  .meta({ id: 'PlatformListState' });
export type PlatformListState = z.infer<typeof PlatformListState>;

/** A starred drug with the doctor's usual dose, null when none was given. */
export const FavouriteDrug = z
  .object({ drug: Drug, dose: Dose.nullable() })
  .meta({ id: 'FavouriteDrug' });
export type FavouriteDrug = z.infer<typeof FavouriteDrug>;

export const FavouriteDrugs = z
  .object({ items: z.array(FavouriteDrug) })
  .meta({ id: 'FavouriteDrugs' });
export type FavouriteDrugs = z.infer<typeof FavouriteDrugs>;

export const DrugStart = z
  .object({
    favourites: z.array(FavouriteDrug),
    /** Those of the doctor's latest prescriptions, newest first. */
    recent: z.array(Drug),
    listState: PlatformListState,
  })
  .meta({ id: 'DrugStart' });
export type DrugStart = z.infer<typeof DrugStart>;

export const DrugSearchRequest = z
  .strictObject({
    query: Query.refine((q) => q.length >= DRUG_RULES.queryMin),
    /** One's own draft: each drug found then says what the allergy check says of it. */
    prescriptionId: z.uuid().optional(),
  })
  .meta({ id: 'DrugSearchRequest' });
export type DrugSearchRequest = z.infer<typeof DrugSearchRequest>;

export const DrugFound = z
  .object({
    drug: Drug,
    favourite: z.boolean(),
    /** Null when no prescription was named (A-08-03). */
    safety: FoundSafety.nullable(),
  })
  .meta({ id: 'DrugFound' });
export type DrugFound = z.infer<typeof DrugFound>;

export const DrugSearchResult = z
  .object({
    /** Favourites first, then recent, the clinic's and the platform's. */
    items: z.array(DrugFound),
    listState: PlatformListState,
  })
  .meta({ id: 'DrugSearchResult' });
export type DrugSearchResult = z.infer<typeof DrugSearchResult>;

export const FavouriteDrugParams = z
  .object({ source: DrugSource, drugId: z.string().regex(/^[a-z0-9-]{1,100}$/) })
  .meta({ id: 'FavouriteDrugParams' });
export type FavouriteDrugParams = z.infer<typeof FavouriteDrugParams>;
export const FavouriteDrugRequest = z
  .strictObject({ dose: Dose.nullable() })
  .meta({ id: 'FavouriteDrugRequest' });

/** A line of one of Shifa's templates, a proposal to review: `drug.state` marks a withdrawn one. */
export const RxTemplateLine = z
  .object({ drug: Drug, dose: Dose, note: z.string().nullable() })
  .meta({ id: 'RxTemplateLine' });
export const PlatformRxTemplate = z
  .object({ id: z.string(), nameAr: z.string(), lines: z.array(RxTemplateLine) })
  .meta({ id: 'PlatformRxTemplate' });
export type PlatformRxTemplate = z.infer<typeof PlatformRxTemplate>;
export const PlatformRxTemplates = z
  .object({ items: z.array(PlatformRxTemplate), listState: PlatformListState })
  .meta({ id: 'PlatformRxTemplates' });
export type PlatformRxTemplates = z.infer<typeof PlatformRxTemplates>;

export const ReportKind = z
  .enum(['sick_leave', 'medical_report', 'referral'])
  .meta({ id: 'ReportKind' });
export type ReportKind = z.infer<typeof ReportKind>;
export const ReportWording = z
  .object({
    id: z.string(),
    /** The part of the report it is for, such as `reason` or `closing`. */
    field: z.string(),
    text: z.string(),
  })
  .meta({ id: 'ReportWording' });
export const ReportWordings = z
  .object({ items: z.array(ReportWording), listState: PlatformListState })
  .meta({ id: 'ReportWordings' });
export type ReportWordings = z.infer<typeof ReportWordings>;
export const ReportWordingQuery = z.object({ kind: ReportKind }).meta({ id: 'ReportWordingQuery' });

// ---- «أدوية العيادة» ----

export const ClinicDrugAction = z
  .enum(['edit_drug', 'archive_drug'])
  .meta({ id: 'ClinicDrugAction' });
export type ClinicDrugAction = z.infer<typeof ClinicDrugAction>;

export const ClinicDrug = z
  .object({
    drug: Drug,
    /** Null when not a member any more. */
    addedByName: z.string().nullable(),
    /** Issued prescriptions that hold it. */
    useCount: z.int().min(0),
    version: z.int().min(1),
    /** `archive_drug` also restores. */
    allowed: z.array(ClinicDrugAction),
  })
  .meta({ id: 'ClinicDrug' });
export type ClinicDrug = z.infer<typeof ClinicDrug>;

export const ClinicDrugCounts = z
  .object({ active: z.int().min(0), archived: z.int().min(0) })
  .meta({ id: 'ClinicDrugCounts' });

export const ClinicDrugSearchRequest = z
  .strictObject({
    query: Query.nullable(),
    state: ClinicDrugState,
    cursor: z.uuid().nullable(),
  })
  .meta({ id: 'ClinicDrugSearchRequest' });
export type ClinicDrugSearchRequest = z.infer<typeof ClinicDrugSearchRequest>;

export const ClinicDrugs = z
  .object({
    /** Newest first. */
    items: z.array(ClinicDrug),
    counts: ClinicDrugCounts,
    next: z.uuid().nullable(),
  })
  .meta({ id: 'ClinicDrugs' });
export type ClinicDrugs = z.infer<typeof ClinicDrugs>;

export const AddClinicDrugRequest = z
  .strictObject({
    commandId: z.uuid(),
    name: typed(DRUG_RULES.nameMax),
    strength: typed(DRUG_RULES.strengthMax).nullable(),
    form: DrugForm,
    tradeName: typed(DRUG_RULES.tradeNameMax).nullable(),
    /** One of the platform's groups; null: not known, so never checked against allergies. */
    group: GroupKey.nullable(),
  })
  .meta({ id: 'AddClinicDrugRequest' });
export type AddClinicDrugRequest = z.infer<typeof AddClinicDrugRequest>;

const FIELDS = ['name', 'strength', 'form', 'tradeName', 'group'] as const;
export const ChangeClinicDrugRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    name: typed(DRUG_RULES.nameMax).optional(),
    strength: typed(DRUG_RULES.strengthMax).nullable().optional(),
    form: DrugForm.optional(),
    tradeName: typed(DRUG_RULES.tradeNameMax).nullable().optional(),
    group: GroupKey.nullable().optional(),
    /** Archives or restores; alone, without the fields. */
    state: ClinicDrugState.optional(),
  })
  .refine((b) => (b.state !== undefined) !== FIELDS.some((f) => b[f] !== undefined))
  .meta({ id: 'ChangeClinicDrugRequest' });
export type ChangeClinicDrugRequest = z.infer<typeof ChangeClinicDrugRequest>;

export const ClinicDrugParams = z.object({ id: z.uuid() }).meta({ id: 'ClinicDrugParams' });

// ---- Routes ----

export const clinicalDrugsStart = defineContract({
  operationId: 'clinicalDrugsStart',
  method: 'GET',
  path: '/clinical/drugs/start',
  summary: 'What the drug search offers before typing: favourites and recent drugs',
  responses: { 200: DrugStart },
});

export const clinicalDrugsSearch = defineContract({
  operationId: 'clinicalDrugsSearch',
  method: 'POST',
  path: '/clinical/drugs/search',
  summary: 'Drugs by Arabic or Latin, generic or trade name',
  // 403 `forbidden` without `clinical.notes.write` or `clinical.setup.manage`; 404 for a
  // `prescriptionId` that is not a draft the member writes; 429 `rate_limited`.
  request: { body: DrugSearchRequest },
  responses: { 200: DrugSearchResult, 404: ErrorEnvelope, 429: ErrorEnvelope },
});

export const meFavouriteDrugs = defineContract({
  operationId: 'meFavouriteDrugs',
  method: 'GET',
  path: '/me/favourite-drugs',
  summary: 'The member’s favourite drugs in the active clinic, with their usual doses',
  responses: { 200: FavouriteDrugs },
});

export const meFavouriteDrugPut = defineContract({
  operationId: 'meFavouriteDrugPut',
  method: 'PUT',
  path: '/me/favourite-drugs/:source/:drugId',
  summary: 'Star a drug, or change the dose kept with it',
  // 404: no such drug offered to the clinic; 409 `limit_reached` (`favouritesMax`).
  request: { params: FavouriteDrugParams, body: FavouriteDrugRequest },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const meFavouriteDrugRemove = defineContract({
  operationId: 'meFavouriteDrugRemove',
  method: 'DELETE',
  path: '/me/favourite-drugs/:source/:drugId',
  summary: 'Unstar a drug',
  request: { params: FavouriteDrugParams },
  responses: { 204: null },
});

export const clinicalRxTemplates = defineContract({
  operationId: 'clinicalRxTemplates',
  method: 'GET',
  path: '/clinical/rx-templates',
  summary: '«قوالب شفاء»: the platform’s prescription templates, while the drug list is live too',
  responses: { 200: PlatformRxTemplates },
});

export const clinicalReportWording = defineContract({
  operationId: 'clinicalReportWording',
  method: 'GET',
  path: '/clinical/report-wording',
  summary: 'Suggested sentences for a kind of report',
  request: { query: ReportWordingQuery },
  responses: { 200: ReportWordings },
});

export const clinicalClinicDrugsSearch = defineContract({
  operationId: 'clinicalClinicDrugsSearch',
  method: 'POST',
  path: '/clinical/clinic-drugs/search',
  summary: '«أدوية العيادة»: the clinic’s own drugs, active or archived',
  // 403 `forbidden` without `clinical.notes.write` or `clinical.setup.manage`.
  request: { body: ClinicDrugSearchRequest },
  responses: { 200: ClinicDrugs },
});

export const clinicalClinicDrugAdd = defineContract({
  operationId: 'clinicalClinicDrugAdd',
  method: 'POST',
  path: '/clinical/clinic-drugs',
  summary: 'Add a drug of the clinic’s own; a repeated command answers what it added',
  // 409 `duplicate_drug` with `drug` (its id and state), `limit_reached` (`clinicDrugsMax`),
  // `command_id_taken`; 400 `validation_failed` (`unknown_group`).
  request: { body: AddClinicDrugRequest },
  responses: { 200: ClinicDrug, 409: ErrorEnvelope },
});

export const clinicalClinicDrugChange = defineContract({
  operationId: 'clinicalClinicDrugChange',
  method: 'PATCH',
  path: '/clinical/clinic-drugs/:id',
  summary: 'Change, archive or restore a clinic drug; issued documents keep the old text',
  // 403 `forbidden` to a doctor who did not add it; 409 `stale`, `duplicate_drug`; 400
  // `validation_failed` (`unknown_group`).
  request: { params: ClinicDrugParams, body: ChangeClinicDrugRequest },
  responses: { 200: ClinicDrug, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
