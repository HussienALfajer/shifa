// «توثيق حسابي» (spec A-11a criteria 1 to 6, 49, 51; slice A-11a-02; the screen contract's rows of
// `A11Verify`): the signed-in doctor sends their papers to the platform once for every clinic. A
// clinic's owner reads the state in «الصفحة العامة» and never this; a support session is refused.
// The paper's bytes travel as A-07's files do, in chunks at the server's offset; they are kept
// under the platform's own key, and no answer to the doctor gives them back.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { FILE_RULES, Upload, UploadOffset } from './files.ts';
import { MedicalSpecialty, PublicDay } from './public-shapes.ts';

export const VERIFICATION_RULES = {
  /** 10 MB (criterion 1). */
  paperMaxBytes: 10 * 1024 * 1024,
  /** Pages the platform looks at. */
  paperMaxPages: 20,
  nameMax: 120,
  licenceMax: 40,
  noteMax: 300,
  reasonMax: 500,
  /** The identity paper goes this long after a decision; the others after a stop (criterion 5). */
  identityDays: 30,
  papersMonths: 12,
  /** When a licence's end is first said (criterion 4). */
  licenceNoticeDays: 30,
} as const;

/** One line without control or hidden characters. */
const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !/[\p{C}\p{Zl}\p{Zp}]/u.test(t));

export const PaperKind = z.enum(['identity', 'degree', 'licence']).meta({ id: 'PaperKind' });
export type PaperKind = z.infer<typeof PaperKind>;
/** `ready`: uploaded and not sent yet; it may still be replaced. */
export const PaperState = z
  .enum(['missing', 'ready', 'in_review', 'accepted', 'returned'])
  .meta({ id: 'PaperState' });
export type PaperState = z.infer<typeof PaperState>;

export const VerificationPaper = z
  .object({
    kind: PaperKind,
    state: PaperState,
    /** Of a returned one: what is wrong with it. */
    note: z.string().nullable(),
    uploadedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'VerificationPaper' });
export type VerificationPaper = z.infer<typeof VerificationPaper>;

export const VerificationStateKey = z
  .enum(['not_sent', 'in_review', 'returned', 'verified', 'stopped'])
  .meta({ id: 'VerificationStateKey' });
export type VerificationStateKey = z.infer<typeof VerificationStateKey>;

/** What the doctor says of themselves, or what was approved of it. */
export const VerificationDetails = z
  .object({
    name: z.string(),
    specialty: MedicalSpecialty,
    licenceNumber: z.string(),
    licenceEndsOn: PublicDay.nullable(),
  })
  .meta({ id: 'VerificationDetails' });
export type VerificationDetails = z.infer<typeof VerificationDetails>;

/** `returned`: a change sent back; the page keeps the approved values all the while. */
export const PendingState = z.enum(['in_review', 'returned']).meta({ id: 'PendingState' });
export const PendingVerification = z
  .object({ state: PendingState, sentAt: z.iso.datetime(), details: VerificationDetails })
  .meta({ id: 'PendingVerification' });

export const VerificationAction = z.enum(['upload', 'send']).meta({ id: 'VerificationAction' });
export const VerificationState = z
  .object({
    state: VerificationStateKey,
    submittedAt: z.iso.datetime().nullable(),
    verifiedAt: z.iso.datetime().nullable(),
    approved: VerificationDetails.nullable(),
    pending: PendingVerification.nullable(),
    /** One row per kind, in `PaperKind`'s order. */
    papers: z.array(VerificationPaper),
    /** Only of `stopped`: as the platform wrote it to the doctor. */
    reason: z.string().nullable(),
    /** Days to the approved licence's end, from 30 days before; negative once it ended. */
    licenceEndsIn: z.int().nullable(),
    version: z.int().min(0),
    allowed: z.array(VerificationAction),
  })
  .meta({ id: 'VerificationState' });
export type VerificationState = z.infer<typeof VerificationState>;

export const StartPaperRequest = z
  .strictObject({
    kind: PaperKind,
    /** Another type than `FileType` answers `unsupported_type`. */
    type: z.string().min(1).max(100),
    size: z.int().min(1),
    /** SHA-256 of the whole file, lower-case hex. */
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .meta({ id: 'StartPaperRequest' });
export type StartPaperRequest = z.infer<typeof StartPaperRequest>;

export const PaperParams = z.object({ paperId: z.uuid() }).meta({ id: 'PaperParams' });
export const PaperChunkParams = z
  .object({
    paperId: z.uuid(),
    offset: z.coerce.number().int().min(0).max(VERIFICATION_RULES.paperMaxBytes),
  })
  .meta({ id: 'PaperChunkParams' });

/** Everything the form shows, changed or not. */
export const SubmitVerificationRequest = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.int().min(0),
    name: line(VERIFICATION_RULES.nameMax),
    specialty: MedicalSpecialty,
    licenceNumber: line(VERIFICATION_RULES.licenceMax),
    licenceEndsOn: PublicDay.nullable(),
  })
  .meta({ id: 'SubmitVerificationRequest' });
export type SubmitVerificationRequest = z.infer<typeof SubmitVerificationRequest>;

/** A note or a reason the platform writes to a doctor or an owner. */
export const platformNote = (max: number) => z.string().trim().min(1).max(max);

const uploads = {
  404: ErrorEnvelope,
  409: ErrorEnvelope,
  410: ErrorEnvelope,
  503: ErrorEnvelope,
} as const;

export const myVerification = defineContract({
  operationId: 'myVerification',
  method: 'GET',
  path: '/me/verification',
  summary: 'The signed-in doctor’s own verification',
  responses: { 200: VerificationState },
});

export const myVerificationPaperStart = defineContract({
  operationId: 'myVerificationPaperStart',
  method: 'POST',
  path: '/me/verification/papers',
  summary: 'Start sending one paper; it takes the place of the one of its kind not sent yet',
  // 400 `file_too_large` (`maxBytes`), `unsupported_type`; 409 `stopped`, `in_review`; 429
  // `upload_rate_limited` with Retry-After; 503 without file storage.
  request: { body: StartPaperRequest },
  responses: { 200: Upload, 409: ErrorEnvelope, 429: ErrorEnvelope, 503: ErrorEnvelope },
});

export const myVerificationPaperChunk = defineContract({
  operationId: 'myVerificationPaperChunk',
  method: 'PUT',
  path: '/me/verification/papers/:paperId/chunks/:offset',
  summary: 'Send the chunk that starts at `offset`',
  // As `fileUploadChunk`.
  request: { params: PaperChunkParams, binary: { maxBytes: FILE_RULES.chunkBytes } },
  responses: { 200: UploadOffset, ...uploads },
});

export const myVerificationPaperCommit = defineContract({
  operationId: 'myVerificationPaperCommit',
  method: 'POST',
  path: '/me/verification/papers/:paperId/commit',
  summary: 'Check the whole paper and keep it; again, the same answer',
  // 400 `unsupported_type` (by its content, a PDF that does not open or has too many pages) and
  // `checksum_mismatch`: start another; 409 `offset_mismatch` while bytes are missing.
  request: { params: PaperParams },
  responses: { 200: VerificationState, ...uploads },
});

export const myVerificationSubmit = defineContract({
  operationId: 'myVerificationSubmit',
  method: 'POST',
  path: '/me/verification/submit',
  summary: 'Send the request, one returned paper again, a new licence or a change',
  // 400 `validation_failed`: `body.papers.<kind>` with `paper_missing`, `body.licenceEndsOn` with
  // `ended`, `body` with `nothing_changed`; 409 `stopped`, `in_review`, `stale`.
  request: { body: SubmitVerificationRequest },
  responses: { 200: VerificationState, 409: ErrorEnvelope },
});
