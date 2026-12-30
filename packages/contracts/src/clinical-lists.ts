// «القوائم السريرية» (spec A-07 criteria 60, 61; slice A-07-04; the screen contract's rows), for the
// super admin. A list's versions and their content are defined in code; here they are browsed,
// compared, given their clinical review, enabled for every clinic (one live version at a time) and
// hidden (a kill switch). Every list answers with the same item shape, so one screen shows them all.
// Since A-08-02 (spec A-08 criteria 2, 57, 58) also the drugs, Shifa's prescription templates and
// the reports' wording: their review names a pharmacist or a doctor, and the templates are never
// live without the drugs. Since B-01-03 the diagnoses of the tooth card (spec B-01a criterion 17).
// Since B-02-09 the texts of consents (spec B-02c criterion 2): a version needs two reviews, a
// dentist's and a Syrian lawyer's, and the second opens it for the clinics by itself.
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import {
  Dose,
  DrugForm,
  DrugRoute,
  ReviewerProfession,
  ReviewerRole,
} from './clinical-drug-shapes.ts';
import { ToothDiagnosisKind } from './clinical-teeth-shapes.ts';
import { defineContract } from './define.ts';
import { ConsentParts } from './dental-consent-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const CLINICAL_LIST_RULES = {
  reasonMin: 10,
  reasonMax: 500,
  reviewerMax: 120,
  noteMax: 500,
  itemsPage: 50,
  queryMax: 100,
} as const;

export const ClinicalListKey = z
  .enum([
    'diagnoses',
    'allergens',
    'phrases',
    'vital_ranges',
    'drugs',
    'rx_templates',
    'report_wording',
    'dental_diagnoses',
    'consent_texts',
  ])
  .meta({ id: 'ClinicalListKey' });
export type ClinicalListKey = z.infer<typeof ClinicalListKey>;

/** The lists whose review names the reviewer's profession (criterion 57). */
export const REVIEWER_ROLE_LISTS: readonly ClinicalListKey[] = [
  'drugs',
  'rx_templates',
  'report_wording',
];

/** The list whose versions need one review of each `ReviewerProfession`. */
export const TWO_REVIEWS_LIST: ClinicalListKey = 'consent_texts';

/** `live`: the version enabled last, kept while `hidden`; null: never enabled. */
export const ClinicalList = z
  .object({ key: ClinicalListKey, live: z.string().nullable(), hidden: z.boolean() })
  .meta({ id: 'ClinicalList' });
export type ClinicalList = z.infer<typeof ClinicalList>;

export const ClinicalLists = z
  .object({ lists: z.array(ClinicalList) })
  .meta({ id: 'ClinicalLists' });
export type ClinicalLists = z.infer<typeof ClinicalLists>;

/** Where a version's content comes from (an i18n key): Shifa's wording over a code system, or common adult reference values. */
export const ClinicalListSource = z
  .enum(['shifa_names', 'common_references'])
  .meta({ id: 'ClinicalListSource' });
export type ClinicalListSource = z.infer<typeof ClinicalListSource>;

export const ClinicalListReview = z
  .object({
    reviewerName: z.string(),
    /** Null when the list does not ask for it. */
    reviewerRole: ReviewerRole.nullable(),
    /** Of `consent_texts` alone; null for every other list. */
    profession: ReviewerProfession.nullable(),
    reviewedOn: CalendarDate,
    note: z.string().nullable(),
  })
  .meta({ id: 'ClinicalListReview' });

export const ClinicalListEnabling = z
  .object({ at: Stamp, byName: z.string(), reason: z.string() })
  .meta({ id: 'ClinicalListEnabling' });

/** `previous`: enabled once, another version since. */
export const ClinicalListVersionState = z
  .enum(['pending_review', 'reviewed', 'live', 'previous'])
  .meta({ id: 'ClinicalListVersionState' });

export const ClinicalListVersion = z
  .object({
    version: z.string(),
    count: z.int().min(0),
    source: ClinicalListSource,
    /** Such as `ICD-10 2019`; null without one. */
    codeSystem: z.string().nullable(),
    state: ClinicalListVersionState,
    /** The one that completed them; null while one is missing. */
    review: ClinicalListReview.nullable(),
    /** All of them, the first first: two for `consent_texts`, one for every other list. */
    reviews: z.array(ClinicalListReview),
    /** Its last enabling. */
    enabled: ClinicalListEnabling.nullable(),
  })
  .meta({ id: 'ClinicalListVersion' });
export type ClinicalListVersion = z.infer<typeof ClinicalListVersion>;

export const ClinicalListVersions = z
  .object({ list: ClinicalList, versions: z.array(ClinicalListVersion) })
  .meta({ id: 'ClinicalListVersions' });
export type ClinicalListVersions = z.infer<typeof ClinicalListVersions>;

/** What a drug's line shows besides its names (`nameEn` holds the Latin one). */
export const ClinicalListDrug = z
  .object({
    strength: z.string(),
    form: DrugForm,
    route: DrugRoute,
    group: z.string(),
    /** The group's Arabic name in this version. */
    groupNameAr: z.string(),
    tradeNames: z.array(z.string()),
    special: z.boolean(),
  })
  .meta({ id: 'ClinicalListDrug' });

/** A line of a prescription template, whole, since it is what the reviewer answers for. */
export const ClinicalListRxLine = z
  .object({
    drugId: z.string(),
    /** Such as `Paracetamol 500 mg`. */
    drugName: z.string(),
    form: DrugForm,
    dose: Dose,
    note: z.string().nullable(),
  })
  .meta({ id: 'ClinicalListRxLine' });

/** A text of a consent, whole, since it is what both reviewers answer for; its title is `nameAr`. */
export const ClinicalListConsent = z
  .object({ parts: ConsentParts, statement: z.string() })
  .meta({ id: 'ClinicalListConsent' });

/**
 * One item of any list; the fields a list does not have are null, and `drug`, `lines`,
 * `diagnosisKind` and `consent` are there only for the drugs, the prescription templates, the teeth
 * and the consents. `code` is its stable key: an ICD-10 code,
 * `<vital>:<band>` with the range's `low` and `high`, a drug's id, `<kind>:<field>:<slug>` of a
 * report's sentence, or `<kind>:<slug>` of a tooth's diagnosis.
 */
export const ClinicalListItem = z
  .object({
    code: z.string(),
    nameAr: z.string().nullable(),
    nameEn: z.string().nullable(),
    lateral: z.boolean().nullable(),
    low: z.string().nullable(),
    high: z.string().nullable(),
    drug: ClinicalListDrug.optional(),
    lines: z.array(ClinicalListRxLine).optional(),
    diagnosisKind: ToothDiagnosisKind.optional(),
    consent: ClinicalListConsent.optional(),
  })
  .meta({ id: 'ClinicalListItem' });
export type ClinicalListItem = z.infer<typeof ClinicalListItem>;

export const ClinicalListItems = z
  .object({
    items: z.array(ClinicalListItem),
    /** The next page's number; null on the last. */
    next: z.int().min(2).nullable(),
  })
  .meta({ id: 'ClinicalListItems' });
export type ClinicalListItems = z.infer<typeof ClinicalListItems>;

export const ClinicalListRename = z
  .object({ code: z.string(), before: ClinicalListItem, after: ClinicalListItem })
  .meta({ id: 'ClinicalListRename' });

export const ClinicalListDiffCounts = z
  .object({
    added: z.int().min(0),
    renamed: z.int().min(0),
    regrouped: z.int().min(0),
    removed: z.int().min(0),
  })
  .meta({ id: 'ClinicalListDiffCounts' });

/** «ما تغيّر» from `from` (null: nothing to compare with, so every item is added). */
export const ClinicalListDiff = z
  .object({
    from: z.string().nullable(),
    to: z.string(),
    added: z.array(ClinicalListItem),
    /** The same code with another name, side, range, or anything but a drug's group. */
    renamed: z.array(ClinicalListRename),
    /** The same drug in another group: what it is checked against changes (also in `renamed`
     * when something else changed too). */
    regrouped: z.array(ClinicalListRename),
    removed: z.array(ClinicalListItem),
    counts: ClinicalListDiffCounts,
  })
  .meta({ id: 'ClinicalListDiff' });
export type ClinicalListDiff = z.infer<typeof ClinicalListDiff>;

const VersionName = z.string().regex(/^[0-9a-z.]{1,20}$/);
export const ClinicalListParams = z
  .object({ key: ClinicalListKey })
  .meta({ id: 'ClinicalListParams' });
export const ClinicalListVersionParams = z
  .object({ key: ClinicalListKey, version: VersionName })
  .meta({ id: 'ClinicalListVersionParams' });
export type ClinicalListVersionParams = z.infer<typeof ClinicalListVersionParams>;
export const ClinicalListItemsQuery = z
  .object({ page: z.coerce.number().int().min(1).max(1000).default(1) })
  .meta({ id: 'ClinicalListItemsQuery' });
export const ClinicalListDiffQuery = z
  .object({ from: VersionName.optional() })
  .meta({ id: 'ClinicalListDiffQuery' });

const typed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !t.includes('\u0000'));

export const SearchClinicalListRequest = z
  .strictObject({
    /** Words of any of an item's names; null: every item. */
    query: typed(CLINICAL_LIST_RULES.queryMax).nullable(),
    /** A drug group's key. */
    group: z
      .string()
      .regex(/^[a-z][a-z0-9-]{1,39}$/)
      .nullable(),
    /** Only the drugs that need a special prescription. */
    special: z.boolean(),
    /** The `next` of the page before. */
    cursor: z.int().min(1).nullable(),
  })
  .meta({ id: 'SearchClinicalListRequest' });
export type SearchClinicalListRequest = z.infer<typeof SearchClinicalListRequest>;

export const ClinicalListGroup = z
  .object({ key: z.string(), nameAr: z.string(), count: z.int().min(0) })
  .meta({ id: 'ClinicalListGroup' });

export const ClinicalListFound = z
  .object({
    items: z.array(ClinicalListItem),
    /** How many match in all. */
    count: z.int().min(0),
    /** The version's drug groups, for the filter; empty for a list without them. */
    groups: z.array(ClinicalListGroup),
    next: z.int().min(1).nullable(),
  })
  .meta({ id: 'ClinicalListFound' });
export type ClinicalListFound = z.infer<typeof ClinicalListFound>;

/** What a hiding took from the clinics: the list, and the one that cannot stay without it. */
export const HiddenClinicalList = ClinicalList.extend({
  alsoHidden: z.array(ClinicalListKey),
}).meta({ id: 'HiddenClinicalList' });
export type HiddenClinicalList = z.infer<typeof HiddenClinicalList>;

export const ReviewClinicalListRequest = z
  .strictObject({
    reviewerName: typed(CLINICAL_LIST_RULES.reviewerMax),
    /** Needed for `REVIEWER_ROLE_LISTS` (400 `reviewer_role_required`). */
    reviewerRole: ReviewerRole.optional(),
    /** Needed for `consent_texts` (400 `reviewer_role_required`). */
    profession: ReviewerProfession.optional(),
    reviewedOn: RealDate,
    note: typed(CLINICAL_LIST_RULES.noteMax).optional(),
  })
  .meta({ id: 'ReviewClinicalListRequest' });
export type ReviewClinicalListRequest = z.infer<typeof ReviewClinicalListRequest>;

export const ClinicalListReasonRequest = z
  .strictObject({
    reason: typed(CLINICAL_LIST_RULES.reasonMax).refine(
      // Characters, as the database counts them (an emoji is one).
      (r) => Array.from(r).length >= CLINICAL_LIST_RULES.reasonMin,
      { params: { reason: 'reason_too_short' } },
    ),
  })
  .meta({ id: 'ClinicalListReasonRequest' });
export type ClinicalListReasonRequest = z.infer<typeof ClinicalListReasonRequest>;

export const platformClinicalLists = defineContract({
  operationId: 'platformClinicalLists',
  method: 'GET',
  path: '/platform/clinical-lists',
  summary: 'The platform’s clinical lists and which version of each is live',
  responses: { 200: ClinicalLists },
});

export const platformClinicalListVersions = defineContract({
  operationId: 'platformClinicalListVersions',
  method: 'GET',
  path: '/platform/clinical-lists/:key/versions',
  summary: 'A list’s versions, newest first, with their review and last enabling',
  request: { params: ClinicalListParams },
  responses: { 200: ClinicalListVersions },
});

export const platformClinicalListItems = defineContract({
  operationId: 'platformClinicalListItems',
  method: 'GET',
  path: '/platform/clinical-lists/:key/versions/:version/items',
  summary: 'Browse a version’s items by page',
  request: { params: ClinicalListVersionParams, query: ClinicalListItemsQuery },
  responses: { 200: ClinicalListItems, 404: ErrorEnvelope },
});

export const platformClinicalListItemsSearch = defineContract({
  operationId: 'platformClinicalListItemsSearch',
  method: 'POST',
  path: '/platform/clinical-lists/:key/versions/:version/items/search',
  summary: 'Search a version’s items by name, drug group and the special-prescription mark',
  request: { params: ClinicalListVersionParams, body: SearchClinicalListRequest },
  responses: { 200: ClinicalListFound, 404: ErrorEnvelope },
});

export const platformClinicalListDiff = defineContract({
  operationId: 'platformClinicalListDiff',
  method: 'GET',
  path: '/platform/clinical-lists/:key/versions/:version/diff',
  summary: '«ما تغيّر» between a version and another (the live one by default)',
  request: { params: ClinicalListVersionParams, query: ClinicalListDiffQuery },
  responses: { 200: ClinicalListDiff, 404: ErrorEnvelope },
});

export const platformClinicalListReview = defineContract({
  operationId: 'platformClinicalListReview',
  method: 'POST',
  path: '/platform/clinical-lists/:key/versions/:version/review',
  summary:
    'Record a version’s clinical review, once; of a consent’s texts, once for each profession',
  // 400 `validation_failed` (`future_date`, `reviewer_role_required`); 409 `already_reviewed`,
  // `reviewed_by_this_profession`. The second review of `consent_texts` makes a version newer than the
  // live one live at once, unless the list was hidden: then it is enabled with a reason.
  request: { params: ClinicalListVersionParams, body: ReviewClinicalListRequest },
  responses: { 200: ClinicalListVersion, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const platformClinicalListEnable = defineContract({
  operationId: 'platformClinicalListEnable',
  method: 'POST',
  path: '/platform/clinical-lists/:key/versions/:version/enable',
  summary: 'Make a reviewed version the live one for every clinic',
  // 409 `not_reviewed`, `needs_drug_list` (the templates while the drugs are not live); 400 `validation_failed` (`reason_too_short`).
  request: { params: ClinicalListVersionParams, body: ClinicalListReasonRequest },
  responses: { 200: ClinicalList, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const platformClinicalListHide = defineContract({
  operationId: 'platformClinicalListHide',
  method: 'POST',
  path: '/platform/clinical-lists/:key/hide',
  summary: 'Hide a list from every clinic; doctors go on with free text and favourites',
  // 409 `list_hidden`: never enabled, or hidden already; 400 `validation_failed`
  // (`reason_too_short`). Hiding the drugs hides live prescription templates too (gap 19).
  request: { params: ClinicalListParams, body: ClinicalListReasonRequest },
  responses: { 200: HiddenClinicalList, 409: ErrorEnvelope },
});
