// «عباراتي» and the platform's phrases (spec A-07 criteria 6, 41; slice A-07-06; the screen
// contract's «عباراتي» rows and the chips under each section of the visit). A doctor's phrases are
// the person's own in every clinic: no route reaches another person's. Platform phrases show only
// while a reviewed version of their list is live; a doctor hides one from their own suggestions.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();

export const PHRASE_RULES = {
  labelMax: 24,
  textMax: 500,
  /** Per section. */
  sectionMax: 50,
  /** How long a deleted phrase can be restored. */
  undoSeconds: 10,
} as const;

const noNul = (t: string) => !t.includes('\u0000');
const LinkId = z.string().min(1).max(64);
const Label = z.string().trim().min(1).max(PHRASE_RULES.labelMax).refine(noNul);
const Text = z.string().trim().min(1).max(PHRASE_RULES.textMax).refine(noNul);

/** One of the doctor's own; `position` in their order within the section. */
export const DoctorPhrase = z
  .object({
    id: z.uuid(),
    linkId: z.string(),
    label: z.string().nullable(),
    text: z.string(),
    position: z.int().min(0),
    useCount: z.int().min(0),
    lastUsedAt: Stamp.nullable(),
    version: z.int().min(1),
  })
  .meta({ id: 'DoctorPhrase' });
export type DoctorPhrase = z.infer<typeof DoctorPhrase>;

/** One of the platform's; `hidden` by this doctor from their suggestions. */
export const PlatformPhrase = z
  .object({ id: z.string(), text: z.string(), hidden: z.boolean() })
  .meta({ id: 'PlatformPhrase' });
export type PlatformPhrase = z.infer<typeof PlatformPhrase>;

export const PhraseSection = z
  .object({
    linkId: z.string(),
    /** Of the doctor's own. */
    count: z.int().min(0),
    limit: z.int().min(1),
    mine: z.array(DoctorPhrase),
    platform: z.array(PlatformPhrase),
  })
  .meta({ id: 'PhraseSection' });
export type PhraseSection = z.infer<typeof PhraseSection>;

/** Every section of the template, in its order. */
export const PhraseBook = z
  .object({
    sections: z.array(PhraseSection),
    /** The platform list's live version; null while none is, and then no platform phrase. */
    listVersion: z.string().nullable(),
  })
  .meta({ id: 'PhraseBook' });
export type PhraseBook = z.infer<typeof PhraseBook>;

export const PhrasesQuery = z
  .object({ template: z.string().min(1).max(200) })
  .meta({ id: 'PhrasesQuery' });
export const PhraseParams = z.object({ id: z.uuid() }).meta({ id: 'PhraseParams' });
export const PlatformPhraseParams = z
  .object({ phraseId: z.string().regex(/^[a-z0-9_:-]{1,80}$/) })
  .meta({ id: 'PlatformPhraseParams' });

export const AddPhraseRequest = z
  .strictObject({ linkId: LinkId, label: Label.nullable().optional(), text: Text })
  .meta({ id: 'AddPhraseRequest' });
export type AddPhraseRequest = z.infer<typeof AddPhraseRequest>;

/** A field left out stays; `label` null removes it; another `linkId` moves it to that section's end. */
export const ChangePhraseRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    linkId: LinkId.optional(),
    label: Label.nullable().optional(),
    text: Text.optional(),
  })
  .meta({ id: 'ChangePhraseRequest' });
export type ChangePhraseRequest = z.infer<typeof ChangePhraseRequest>;

/** Every phrase of the section, each once, in the new order. */
export const OrderPhrasesRequest = z
  .strictObject({ linkId: LinkId, ids: z.array(z.uuid()).max(PHRASE_RULES.sectionMax) })
  .meta({ id: 'OrderPhrasesRequest' });
export type OrderPhrasesRequest = z.infer<typeof OrderPhrasesRequest>;

export const UsedPhraseRequest = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'UsedPhraseRequest' });

export const mePhrases = defineContract({
  operationId: 'mePhrases',
  method: 'GET',
  path: '/me/phrases',
  summary: 'One’s own phrases and the platform’s, by section of a note template',
  // 404 `not_found`: a template there is none of.
  request: { query: PhrasesQuery },
  responses: { 200: PhraseBook, 404: ErrorEnvelope },
});

export const mePhraseAdd = defineContract({
  operationId: 'mePhraseAdd',
  method: 'POST',
  path: '/me/phrases',
  summary: 'Keep a phrase in a section, last in one’s order',
  // 409 `duplicate_phrase` (the same words in the section), `phrase_limit`; 400
  // `validation_failed` (`unknown_link_id`).
  request: { body: AddPhraseRequest },
  responses: { 200: DoctorPhrase, 409: ErrorEnvelope },
});

export const mePhraseChange = defineContract({
  operationId: 'mePhraseChange',
  method: 'PATCH',
  path: '/me/phrases/:id',
  summary: 'Change one’s phrase or move it to another section; notes written with it stay',
  // 409 `stale`, `duplicate_phrase`, `phrase_limit`; 400 `validation_failed` (`unknown_link_id`).
  request: { params: PhraseParams, body: ChangePhraseRequest },
  responses: { 200: DoctorPhrase, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const mePhrasesOrder = defineContract({
  operationId: 'mePhrasesOrder',
  method: 'PUT',
  path: '/me/phrases/order',
  summary: 'Put a section’s phrases in one’s own order',
  // 400 `validation_failed` (`ids_mismatch`: not exactly the section's phrases).
  request: { body: OrderPhrasesRequest },
  responses: { 204: null },
});

export const mePhraseRemove = defineContract({
  operationId: 'mePhraseRemove',
  method: 'DELETE',
  path: '/me/phrases/:id',
  summary: 'Delete one’s phrase; it can be restored for ten seconds',
  request: { params: PhraseParams },
  responses: { 204: null, 404: ErrorEnvelope },
});

export const mePhraseRestore = defineContract({
  operationId: 'mePhraseRestore',
  method: 'POST',
  path: '/me/phrases/:id/restore',
  summary: 'Undo a phrase’s deletion, back in its place',
  // 410 `gone` after ten seconds; 409 `duplicate_phrase`, `phrase_limit` (another took its place).
  request: { params: PhraseParams },
  responses: { 200: DoctorPhrase, 409: ErrorEnvelope, 410: ErrorEnvelope },
});

export const mePhraseUsed = defineContract({
  operationId: 'mePhraseUsed',
  method: 'POST',
  path: '/me/phrases/:id/used',
  summary: 'Count one use of one’s phrase (once per command)',
  // 409 `command_id_taken`.
  request: { params: PhraseParams, body: UsedPhraseRequest },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const mePlatformPhraseHide = defineContract({
  operationId: 'mePlatformPhraseHide',
  method: 'PUT',
  path: '/me/phrases/platform/:phraseId/hidden',
  summary: 'Hide a platform phrase from one’s own suggestions',
  // 404 `not_found`: a phrase of no version.
  request: { params: PlatformPhraseParams },
  responses: { 204: null, 404: ErrorEnvelope },
});

export const mePlatformPhraseShow = defineContract({
  operationId: 'mePlatformPhraseShow',
  method: 'DELETE',
  path: '/me/phrases/platform/:phraseId/hidden',
  summary: 'Show a platform phrase again',
  request: { params: PlatformPhraseParams },
  responses: { 204: null },
});
