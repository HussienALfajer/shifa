// «حساب المريض» in the chart (spec A-11b criteria 10 to 12, 65, 66, 74; slice A-11b-04; the screen
// contract's `A11bAccount` and `A11bIdentity`). `patients.app_links.manage` sees and changes who is
// linked; a member without it learns only that somebody is, a support session only how many. Until a
// link stands, reception sees the last three digits of the phone that tried, never a name.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { PersonRelation } from './patient-account.ts';
import { ChartFile, ChartFileWhy, ConsentWay } from './patient-family.ts';
import { CalendarDate, NamePart } from './patient-input.ts';

const Stamp = z.iso.datetime();
const version = z.int().min(1);

export const AppLinkBy = z.enum(['self', 'staff']).meta({ id: 'AppLinkBy' });
export const AppLinkedBy = z
  .object({ how: AppLinkBy, name: z.string().nullable() })
  .meta({ id: 'AppLinkedBy' });
export const AppLinkConsent = z
  .object({
    at: Stamp,
    way: ConsentWay,
    /** The member who recorded it; null from the adult's own phone. */
    byName: z.string().nullable(),
  })
  .meta({ id: 'AppLinkConsent' });
export const AppLinkAct = z.enum(['record_consent', 'stop_file', 'end']).meta({ id: 'AppLinkAct' });
export type AppLinkAct = z.infer<typeof AppLinkAct>;
export const AppLink = z
  .object({
    id: z.uuid(),
    /** As the account's holder writes it; null: they never did. */
    holderName: z.string().nullable(),
    phoneTail: z.string().nullable(),
    /** What the holder calls the patient; `self`: it is the patient's own account. */
    relation: PersonRelation,
    since: Stamp,
    linkedBy: AppLinkedBy,
    file: ChartFile,
    why: ChartFileWhy.nullable(),
    consent: AppLinkConsent.nullable(),
    /** The chart's phone changed after the link: whose it is should be asked. */
    phoneChangedAt: Stamp.nullable(),
    /**
     * The patient's own account, or the account a child's chart is linked to, has a number that the chart
     * has not (ADR-0069): no consent is recorded until reception saw who asks and corrected the chart
     * (409 `other_phone`).
     */
    otherPhone: z.boolean(),
    version,
    allowed: z.array(AppLinkAct),
  })
  .meta({ id: 'AppLink' });
export type AppLink = z.infer<typeof AppLink>;

export const AppLinkMismatch = z.enum(['birth_year', 'sex']).meta({ id: 'AppLinkMismatch' });
/** Three tries to link the chart that did not agree. */
export const AppLinkAttempt = z
  .object({
    id: z.uuid(),
    at: Stamp,
    phoneTail: z.string(),
    /** The phone that tried is still one of the chart's. */
    samePhone: z.boolean(),
    mismatch: AppLinkMismatch,
  })
  .meta({ id: 'AppLinkAttempt' });

export const AppLinkCard = z
  .object({
    items: z.array(AppLink),
    attempt: AppLinkAttempt.nullable(),
    /** The number the patient's own account has now, when it is not the chart's and the file is open. */
    provenPhone: z.string().nullable(),
    /** The file number of a chart merged into this one, whose links came with it. */
    mergedFrom: z.int().min(1).nullable(),
    /** The day a file closed because the child turned 18. */
    turned18On: CalendarDate.nullable(),
    /** What a QR to install the app says; null until the app is out. */
    appQr: z.string().nullable(),
  })
  .meta({ id: 'AppLinkCard' });
export type AppLinkCard = z.infer<typeof AppLinkCard>;

export const AppLinks = z
  .object({
    linked: z.boolean(),
    /** For a support session, and with the card; else null. */
    count: z.int().min(0).nullable(),
    /** Only with `patients.app_links.manage`, never for a support session. */
    card: AppLinkCard.nullable(),
  })
  .meta({ id: 'AppLinks' });
export type AppLinks = z.infer<typeof AppLinks>;

export const ChartAppParams = z.object({ id: z.uuid() }).meta({ id: 'ChartAppParams' });
export const ChartAppLinkParams = z
  .object({ id: z.uuid(), linkId: z.uuid() })
  .meta({ id: 'ChartAppLinkParams' });

export const RecordAppConsent = z
  .strictObject({
    commandId: z.uuid(),
    /** The patient is here, and agreed. */
    present: z.literal(true),
    agreed: z.literal(true),
    expectVersion: version,
  })
  .meta({ id: 'RecordAppConsent' });
export type RecordAppConsent = z.infer<typeof RecordAppConsent>;
export const StopAppFile = z
  .strictObject({ commandId: z.uuid(), expectVersion: version })
  .meta({ id: 'StopAppFile' });
export type StopAppFile = z.infer<typeof StopAppFile>;
export const AppLinkEndReason = z
  .enum(['patient_asked', 'phone_not_theirs', 'by_mistake'])
  .meta({ id: 'AppLinkEndReason' });
export const EndAppLink = z
  .strictObject({ commandId: z.uuid(), reason: AppLinkEndReason, expectVersion: version })
  .meta({ id: 'EndAppLink' });
export type EndAppLink = z.infer<typeof EndAppLink>;
/** `idSeen`: reception saw the identity paper of the person whose chart it is. */
export const LinkAppAttempt = z
  .strictObject({
    commandId: z.uuid(),
    attemptId: z.uuid(),
    relation: PersonRelation,
    idSeen: z.literal(true),
  })
  .meta({ id: 'LinkAppAttempt' });
export type LinkAppAttempt = z.infer<typeof LinkAppAttempt>;

const changed = {
  200: AppLinks,
  403: ErrorEnvelope,
  404: ErrorEnvelope,
  409: ErrorEnvelope,
} as const;

export const patientAppLinks = defineContract({
  operationId: 'patientAppLinks',
  method: 'GET',
  path: '/patients/:id/app-links',
  summary: 'The accounts of the app linked to a chart',
  request: { params: ChartAppParams },
  responses: { 200: AppLinks, 404: ErrorEnvelope },
});

export const patientAppLinkAttempt = defineContract({
  operationId: 'patientAppLinkAttempt',
  method: 'POST',
  path: '/patients/:id/app-links',
  summary: 'Link after three failed tries, once reception saw the identity paper (audited)',
  request: { params: ChartAppParams, body: LinkAppAttempt },
  // 409 `attempt_gone`: cleared or linked since.
  responses: changed,
});

export const patientAppLinkConsent = defineContract({
  operationId: 'patientAppLinkConsent',
  method: 'POST',
  path: '/patients/:id/app-links/:linkId/consent',
  summary: 'The adult is here and agrees: the file of this clinic opens (audited)',
  request: { params: ChartAppLinkParams, body: RecordAppConsent },
  // 409 `is_minor`, `other_phone`, `stale`.
  responses: changed,
});

export const patientAppLinkStopFile = defineContract({
  operationId: 'patientAppLinkStopFile',
  method: 'POST',
  path: '/patients/:id/app-links/:linkId/stop-file',
  summary: 'Close the file to this account; the appointments stay (audited)',
  request: { params: ChartAppLinkParams, body: StopAppFile },
  // 409 `stale`.
  responses: changed,
});

export const patientAppLinkEnd = defineContract({
  operationId: 'patientAppLinkEnd',
  method: 'POST',
  path: '/patients/:id/app-links/:linkId/end',
  summary: 'End the link with a reason the other account is not told (audited)',
  request: { params: ChartAppLinkParams, body: EndAppLink },
  // 409 `stale`.
  responses: changed,
});

// Whose account it is, by an identity paper (`patients.phone.verify`).
export const ConfirmIdentity = z
  .strictObject({
    commandId: z.uuid(),
    /** As the paper writes them: given name, father's name when it has one, family name. */
    given: NamePart,
    father: NamePart.nullable(),
    family: NamePart,
    birthYear: z.int().min(1900).max(2100),
    idSeen: z.literal(true),
  })
  .meta({ id: 'ConfirmIdentity' });
export type ConfirmIdentity = z.infer<typeof ConfirmIdentity>;
export const IdentityMatch = z.object({ match: z.literal(true) }).meta({ id: 'IdentityMatch' });
export type IdentityMatch = z.infer<typeof IdentityMatch>;

export const patientIdentityConfirm = defineContract({
  operationId: 'patientIdentityConfirm',
  method: 'POST',
  path: '/patients/identity-claims/:id/confirm',
  summary: 'What the identity paper says; the answer is only whether it agrees (audited)',
  request: { params: ChartAppParams, body: ConfirmIdentity },
  // 409 `no_match` with `attemptsLeft`; 409 `claim_stopped`; 410 `code_expired`; 404 `code_unknown`.
  responses: {
    200: IdentityMatch,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
  },
});
