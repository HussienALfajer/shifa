// «عائلتي»: the people of an account, the charts linked to them and an adult's consent (spec A-11b
// criteria 7 to 11, 37 to 39, 44, 71 to 73; slice A-11b-04; the screen contract's `A11bFamily`). A link
// shows the appointments of its chart. The medical file opens only for the holder's own chart, a
// child's under 18, or with the adult's consent. A match that fails, a wrong code and a closed file
// never say what was wrong, who closed it or why.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { NewPersonName, Person, PersonRelation } from './patient-account.ts';
import { Sex } from './patient-card.ts';
import { BirthDateInput, CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const FAMILY_RULES = {
  adultYears: 18,
  /** The app says it this long before the birthday. */
  soonDays: 30,
  /** Per chart and proven phone, whatever the account. */
  matchTries: 3,
  consentCodeMinutes: 10,
  /** Wrong consent codes in an hour. */
  consentTries: 5,
} as const;

/** `closed` and `needs_consent` differ only in the text shown; neither has a cause. */
export const ChartFile = z.enum(['open', 'needs_consent', 'closed']).meta({ id: 'ChartFile' });
export type ChartFile = z.infer<typeof ChartFile>;
export const ChartFileWhy = z.enum(['holder', 'child', 'consent']).meta({ id: 'ChartFileWhy' });
export type ChartFileWhy = z.infer<typeof ChartFileWhy>;

export const LinkedClinic = z
  .object({ id: z.uuid(), name: z.string(), phone: z.string().nullable() })
  .meta({ id: 'LinkedClinic' });
export const ChartLink = z
  .object({
    id: z.uuid(),
    clinic: LinkedClinic,
    since: Stamp,
    file: ChartFile,
    /** Null while the file is not open. */
    why: ChartFileWhy.nullable(),
    consentAt: Stamp.nullable(),
  })
  .meta({ id: 'ChartLink' });
export type ChartLink = z.infer<typeof ChartLink>;

export const AccountPerson = Person.extend({
  isHolder: z.boolean(),
  /** Under 18 by the birth date of the narrowest chart, or by what the account says without one. */
  minor: z.boolean(),
  /** From 30 days before; the parent's view of the file ends that day. */
  turns18On: CalendarDate.nullable(),
  links: z.array(ChartLink),
  /** To come, in every clinic. */
  appointments: z.int().min(0),
  version: z.int().min(0),
}).meta({ id: 'AccountPerson' });
export type AccountPerson = z.infer<typeof AccountPerson>;

export const PersonList = z
  .object({
    items: z.array(AccountPerson),
    /** Family members besides the holder. */
    limit: z.int().min(1),
    /** Clinics that could not be read just now: their links and appointments are missing. */
    unavailable: z.array(z.string()),
  })
  .meta({ id: 'PersonList' });
export type PersonList = z.infer<typeof PersonList>;

const member = {
  name: NewPersonName,
  sex: Sex,
  birthDate: BirthDateInput,
  relation: PersonRelation.exclude(['self']).meta({ id: 'FamilyRelation' }),
};
export const AddAccountPerson = z
  .strictObject({ commandId: z.uuid(), ...member })
  .meta({ id: 'AddAccountPerson' });
export type AddAccountPerson = z.infer<typeof AddAccountPerson>;
export const ChangeAccountPerson = z
  .strictObject({ commandId: z.uuid(), ...member, expectVersion: z.int().min(0) })
  .meta({ id: 'ChangeAccountPerson' });
export type ChangeAccountPerson = z.infer<typeof ChangeAccountPerson>;
export const PersonParams = z.object({ id: z.uuid() }).meta({ id: 'PersonParams' });

export const patientPersons = defineContract({
  operationId: 'patientPersons',
  method: 'GET',
  path: '/patient/persons',
  summary: 'The people this account books for, with their linked charts',
  responses: { 200: PersonList },
});

export const patientPersonAdd = defineContract({
  operationId: 'patientPersonAdd',
  method: 'POST',
  path: '/patient/persons',
  summary: 'Add a family member; the same command adds nobody twice',
  request: { body: AddAccountPerson },
  // 409 `family_full`.
  responses: { 201: AccountPerson, 409: ErrorEnvelope },
});

export const patientPersonChange = defineContract({
  operationId: 'patientPersonChange',
  method: 'PATCH',
  path: '/patient/persons/:id',
  summary: 'Correct a family member; a file the new year or sex no longer agrees with closes',
  request: { params: PersonParams, body: ChangeAccountPerson },
  // 409 `is_holder`, `stale`.
  responses: { 200: AccountPerson, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const patientPersonRemove = defineContract({
  operationId: 'patientPersonRemove',
  method: 'DELETE',
  path: '/patient/persons/:id',
  summary: 'Remove a family member: links and health answers go, the clinics’ appointments stay',
  request: { params: PersonParams },
  // 204 also for somebody already gone; 409 `is_holder`.
  responses: { 204: null, 409: ErrorEnvelope },
});

// Charts on the proven number.
/** `reception_needed`: three tries were wrong; `linked`: to somebody of this account. */
export const FoundChartState = z
  .enum(['free', 'linked', 'reception_needed'])
  .meta({ id: 'FoundChartState' });
export const FoundChart = z
  .object({
    /** For this account alone; it is no id of the clinic's. */
    id: z.string(),
    givenName: z.string(),
    clinicName: z.string(),
    clinicPhone: z.string().nullable(),
    state: FoundChartState,
    triesLeft: z.int().min(0),
  })
  .meta({ id: 'FoundChart' });
export type FoundChart = z.infer<typeof FoundChart>;
export const FoundChartList = z
  .object({ items: z.array(FoundChart), unavailable: z.array(z.string()) })
  .meta({ id: 'FoundChartList' });
export type FoundChartList = z.infer<typeof FoundChartList>;
export const FoundChartParams = z
  .object({ id: z.string().regex(/^[A-Za-z0-9_-]{20,200}$/) })
  .meta({ id: 'FoundChartParams' });
export const LinkFoundChart = z
  .strictObject({
    commandId: z.uuid(),
    personId: z.uuid(),
    birthYear: z.int().min(1900).max(2100),
  })
  .meta({ id: 'LinkFoundChart' });
export type LinkFoundChart = z.infer<typeof LinkFoundChart>;

export const patientChartsFound = defineContract({
  operationId: 'patientChartsFound',
  method: 'GET',
  path: '/patient/charts/found',
  summary: 'Charts whose first or second phone is the proven one: a given name and a clinic',
  responses: { 200: FoundChartList },
});

export const patientChartLink = defineContract({
  operationId: 'patientChartLink',
  method: 'POST',
  path: '/patient/charts/found/:id/link',
  summary: 'Link a chart to a person by the birth year; the file opens only where it may',
  request: { params: FoundChartParams, body: LinkFoundChart },
  // 409 `no_match` with `attemptsLeft`; 409 `reception_needed` with `clinicPhone`.
  responses: { 200: ChartLink, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const patientLinkEnd = defineContract({
  operationId: 'patientLinkEnd',
  method: 'DELETE',
  path: '/patient/links/:id',
  summary: 'End a link; the clinic keeps its chart. 204 also for one already ended',
  request: { params: PersonParams },
  responses: { 204: null },
});

// An adult's consent.
export const TypeConsentCode = z
  .strictObject({ commandId: z.uuid(), code: z.string().min(1).max(12) })
  .meta({ id: 'TypeConsentCode' });
export type TypeConsentCode = z.infer<typeof TypeConsentCode>;
export const ConsentCodeRequest = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'ConsentCodeRequest' });
export type ConsentCodeRequest = z.infer<typeof ConsentCodeRequest>;
export const ConsentCode = z
  .object({
    /** Six digits, once. */
    code: z.string().regex(/^\d{6}$/),
    expiresAt: Stamp,
  })
  .meta({ id: 'ConsentCode' });
export type ConsentCode = z.infer<typeof ConsentCode>;

export const ConsentWay = z.enum(['in_person', 'own_phone']).meta({ id: 'ConsentWay' });
export type ConsentWay = z.infer<typeof ConsentWay>;
export const FileViewer = z
  .object({
    id: z.uuid(),
    /** The holder of the other account, by the name they gave themselves; null: none given. */
    name: z.string().nullable(),
    /** What they call the adult. */
    relation: PersonRelation,
    since: Stamp,
    clinics: z.array(z.string()),
    way: ConsentWay,
  })
  .meta({ id: 'FileViewer' });
export type FileViewer = z.infer<typeof FileViewer>;
export const FileViewerList = z
  .object({ items: z.array(FileViewer), unavailable: z.array(z.string()) })
  .meta({ id: 'FileViewerList' });
export type FileViewerList = z.infer<typeof FileViewerList>;

export const patientConsentCodeType = defineContract({
  operationId: 'patientConsentCodeType',
  method: 'POST',
  path: '/patient/persons/:id/consent',
  summary: 'Type the code an adult read out: their own charts link to this person and open',
  request: { params: PersonParams, body: TypeConsentCode },
  // 409 `code_invalid`: wrong, ended, used and another person's alike; `phone_unproven`: a clinic
  // alone confirmed this phone (ADR-0069); 429 after five in an hour.
  responses: { 200: AccountPerson, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const patientConsentCodeGive = defineContract({
  operationId: 'patientConsentCodeGive',
  method: 'POST',
  path: '/patient/consents/codes',
  summary: 'A code that lets one relative see my file; a new one ends the one before',
  request: { body: ConsentCodeRequest },
  // 409 `no_own_chart`: no open chart of one's own, or under 18; `phone_unproven` as above.
  responses: { 201: ConsentCode, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const patientConsentCodeEnd = defineContract({
  operationId: 'patientConsentCodeEnd',
  method: 'DELETE',
  path: '/patient/consents/codes/current',
  summary: 'End the code that waits, if there is one',
  responses: { 204: null },
});

export const patientFileViewers = defineContract({
  operationId: 'patientFileViewers',
  method: 'GET',
  path: '/patient/consents',
  summary: 'Who sees my file, since when and how I agreed',
  responses: { 200: FileViewerList },
});

export const patientConsentEnd = defineContract({
  operationId: 'patientConsentEnd',
  method: 'POST',
  path: '/patient/consents/:id/end',
  summary: 'End it from the other account’s next request on; that account is told nothing',
  request: { params: PersonParams, body: ConsentCodeRequest },
  responses: { 200: FileViewerList, 404: ErrorEnvelope },
});
