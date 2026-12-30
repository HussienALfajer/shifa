// «نصوص الموافقات» of a clinic (spec B-02c criteria 1–3; slice B-02-09; the B-02 screen contract's
// `texts*` row). A text is a version: saving writes a new one, archiving ends it, nothing is changed or
// deleted, and a consent keeps the words it was started with. Shifa's own are a list of the super
// admin's (clinical-lists.ts) and here only once both reviews are recorded.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { CONSENT_RULES, ConsentParts, ConsentWords, plainText } from './dental-consent-shapes.ts';
import { ConsentKind } from './dental-service-shapes.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();
const { titleMax, partMax, statementMax } = CONSENT_RULES;

export const ClinicConsentText = z
  .object({
    /** From 1 in each kind. */
    version: z.int().min(1),
    title: z.string(),
    parts: ConsentParts,
    statement: z.string(),
    at: Stamp,
    /** Null: no longer a member. */
    byName: z.string().nullable(),
    /** How many consents were signed with it, on a screen or on paper. */
    signedCount: z.int().min(0),
    /** «المستعملة الآن». */
    current: z.boolean(),
  })
  .meta({ id: 'ClinicConsentText' });
export type ClinicConsentText = z.infer<typeof ClinicConsentText>;
export const ConsentKindTexts = z
  .object({
    kind: ConsentKind,
    /** `expectVersion` of the next write; 0 before the first. An archiving counts too. */
    revision: z.int().min(0),
    /** Newest first; none is `current` once archived. */
    versions: z.array(ClinicConsentText),
    /** Null: not open for clinics. */
    shifa: ConsentWords.nullable(),
  })
  .meta({ id: 'ConsentKindTexts' });
export type ConsentKindTexts = z.infer<typeof ConsentKindTexts>;
export const ConsentTexts = z
  .object({ kinds: z.array(ConsentKindTexts), mayWrite: z.boolean() })
  .meta({ id: 'ConsentTexts' });
export type ConsentTexts = z.infer<typeof ConsentTexts>;

export const ConsentTextParams = z.object({ kind: ConsentKind }).meta({ id: 'ConsentTextParams' });
const MISSING = { params: { reason: 'missing_part' } };
const said = (max: number) => plainText(max).refine((v) => v.length > 0, MISSING);
export const ConsentPartsInput = z
  .strictObject({
    what: said(partMax),
    benefits: said(partMax),
    risks: said(partMax),
    alternatives: said(partMax),
    without: said(partMax),
  })
  .meta({ id: 'ConsentPartsInput' });
export const SaveConsentTextRequest = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.int().min(0),
    title: said(titleMax),
    parts: ConsentPartsInput,
    statement: said(statementMax),
  })
  .meta({ id: 'SaveConsentTextRequest' });
export type SaveConsentTextRequest = z.infer<typeof SaveConsentTextRequest>;
export const ArchiveConsentTextRequest = z
  .strictObject({ commandId: z.uuid(), expectVersion: z.int().min(1) })
  .meta({ id: 'ArchiveConsentTextRequest' });
export type ArchiveConsentTextRequest = z.infer<typeof ArchiveConsentTextRequest>;

export const consentTexts = defineContract({
  operationId: 'consentTexts',
  method: 'GET',
  path: '/clinical/consent-texts',
  summary: 'The texts of the six kinds of consent: the clinic’s own and Shifa’s',
  responses: { 200: ConsentTexts },
});
export const consentTextSave = defineContract({
  operationId: 'consentTextSave',
  method: 'PUT',
  path: '/clinical/consent-texts/:kind',
  summary: 'Write the clinic’s own text of a kind: its next version',
  // By the owner or a dentist. 409 `stale`, `command_id_taken`; 400 `missing_part`.
  request: { params: ConsentTextParams, body: SaveConsentTextRequest },
  responses: { 200: ConsentKindTexts, 403: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});
export const consentTextArchive = defineContract({
  operationId: 'consentTextArchive',
  method: 'POST',
  path: '/clinical/consent-texts/:kind/archive',
  summary: 'Stop offering the clinic’s own text of a kind; its versions stay',
  // 409 `stale` (also when none is in use), `command_id_taken`.
  request: { params: ConsentTextParams, body: ArchiveConsentTextRequest },
  responses: { 200: ConsentKindTexts, 403: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});
