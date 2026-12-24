// Files and their upload (spec A-07 criteria 23, 24, "Money, abuse and privacy"; OD-231; slice
// A-07-08; the screen contract's upload protocol). A file is sent in chunks of `chunkSize`, one at a
// time, each at the offset the server names; after a cut the client asks for the offset and goes on.
// The committed file belongs to nothing until an attachment (A-07-09) or an expense takes its
// `fileId`; one nothing takes is removed when the upload expires. A file is opened by a link made
// for one person, valid for five minutes.
// The file's name is only ever in a body: never in a URL, a log or an answer's header.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

export const FILE_RULES = {
  /** 20 MB (OD-231), after the browser resized an image. */
  maxBytes: 20 * 1024 * 1024,
  /** Of a logo, a signature or a stamp: 2 MB (A-08 criterion 28). */
  printImageMaxBytes: 2 * 1024 * 1024,
  chunkBytes: 1024 * 1024,
  /** An upload not finished, or whose file nothing took, is removed after this. */
  uploadHours: 24,
  /** Attachments per chart over 24 hours. */
  dailyLimit: 50,
  nameMax: 255,
  /** How long a link opens its file. */
  linkSeconds: 300,
} as const;

/** What a file is for: it decides who may send it, and which use may take it. */
export const FilePurpose = z
  .enum(['attachment', 'expense_photo', 'logo', 'signature', 'stamp'])
  .meta({ id: 'FilePurpose' });
export type FilePurpose = z.infer<typeof FilePurpose>;

/** What is printed (A-08-02): pictures only, and the server keeps what it decoded, never the bytes. */
export const PRINT_IMAGE_PURPOSES: readonly FilePurpose[] = ['logo', 'signature', 'stamp'];

/** What is accepted, by content (HEIC is not: the browser converts it or says how to). */
export const FileType = z
  .enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
  .meta({ id: 'FileType' });
export type FileType = z.infer<typeof FileType>;
/** An Excel file the API made (A-12-03): served, never uploaded. */
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const StartUploadRequest = z
  .strictObject({
    purpose: FilePurpose,
    /** With `attachment`, and only with it. */
    patientId: z.uuid().optional(),
    /** As the browser names it; another type than `FileType` answers `unsupported_type`. */
    declaredMime: z.string().min(1).max(100),
    /** Of the bytes to send; above `maxBytes` (`printImageMaxBytes`) answers `file_too_large`. */
    size: z.int().min(1),
    /** SHA-256 of the whole file, lower-case hex: the commit compares it. */
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    /** Kept encrypted; shown again with the file. */
    fileName: z
      .string()
      .trim()
      .min(1)
      .max(FILE_RULES.nameMax)
      .refine((t) => !t.includes('\u0000'))
      .optional(),
  })
  .refine((r) => (r.purpose === 'attachment') === (r.patientId !== undefined), {
    path: ['patientId'],
  })
  .meta({ id: 'StartUploadRequest' });
export type StartUploadRequest = z.infer<typeof StartUploadRequest>;

/** An upload on its way: send the chunk that starts at `offset`; at `size`, commit. */
export const Upload = z
  .object({
    uploadId: z.uuid(),
    size: z.int().min(1),
    /** Every chunk but the last has exactly this many bytes. */
    chunkSize: z.int().min(1),
    offset: z.int().min(0),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'Upload' });
export type Upload = z.infer<typeof Upload>;

export const UploadOffset = z.object({ offset: z.int().min(0) }).meta({ id: 'UploadOffset' });
export type UploadOffset = z.infer<typeof UploadOffset>;

/** How a signature or a stamp stands out from its paper; `faint` is warned about, not refused. */
export const ImageContrast = z.enum(['ok', 'faint']).meta({ id: 'ImageContrast' });
export type ImageContrast = z.infer<typeof ImageContrast>;

/** A signature or stamp both ways, small, as `data:` addresses: only its sender ever sees them. */
export const SigningPreviews = z
  .object({ original: z.string(), cleaned: z.string(), contrast: ImageContrast })
  .meta({ id: 'SigningPreviews' });
export type SigningPreviews = z.infer<typeof SigningPreviews>;

/** A committed file, as its content says it is. */
export const UploadedFile = z
  .object({
    fileId: z.uuid(),
    mime: FileType,
    size: z.int().min(1),
    /** Of a PDF, where the file says so plainly; null otherwise. */
    pages: z.int().min(1).nullable(),
    /** Of an image as shown (its rotation applied); null for a PDF. */
    width: z.int().min(1).nullable(),
    height: z.int().min(1).nullable(),
    /** Images have one, made by the server; a PDF is never rendered. */
    hasThumbnail: z.boolean(),
    /** Of a `signature` or a `stamp`: cropped and without the paper's colour, or as sent. */
    previews: SigningPreviews.optional(),
  })
  .meta({ id: 'UploadedFile' });
export type UploadedFile = z.infer<typeof UploadedFile>;

/** One opening of one file by the person it was made for. The use's own route makes and audits it. */
export const FileLink = z
  .object({ url: z.string(), expiresAt: z.iso.datetime() })
  .meta({ id: 'FileLink' });
export type FileLink = z.infer<typeof FileLink>;

export const UploadParams = z.object({ uploadId: z.uuid() }).meta({ id: 'UploadParams' });
export const UploadChunkParams = z
  .object({ uploadId: z.uuid(), offset: z.coerce.number().int().min(0).max(FILE_RULES.maxBytes) })
  .meta({ id: 'UploadChunkParams' });
export const FileContentParams = z
  .object({ token: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/) })
  .meta({ id: 'FileContentParams' });

export const fileUploadStart = defineContract({
  operationId: 'fileUploadStart',
  method: 'POST',
  path: '/files/uploads',
  summary: 'Start an upload: its type, size, hash and name before any byte',
  // 400 `file_too_large` (`maxBytes`), `unsupported_type`; 403 a purpose the member may not send
  // for; 404 a chart they do not see; 409 `patient_archived`, `patient_merged`; 429
  // `attachments_daily_limit` (`dailyLimit`), `upload_rate_limited` with Retry-After; 503
  // `service_unavailable` without file storage.
  request: { body: StartUploadRequest },
  responses: {
    200: Upload,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

// The uploads below: 404 another member's, one cancelled or removed; 410 `upload_expired`.
export const fileUploadChunk = defineContract({
  operationId: 'fileUploadChunk',
  method: 'PUT',
  path: '/files/uploads/:uploadId/chunks/:offset',
  summary: 'Send the chunk that starts at `offset`',
  // 400 `validation_failed` (`chunk_size`: not `chunkSize` bytes, nor what is left); 409
  // `offset_mismatch` with the `offset` to go on from (a chunk sent twice, too).
  request: { params: UploadChunkParams, binary: { maxBytes: FILE_RULES.chunkBytes } },
  responses: {
    200: UploadOffset,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const fileUploadStatus = defineContract({
  operationId: 'fileUploadStatus',
  method: 'GET',
  path: '/files/uploads/:uploadId',
  summary: 'Where to go on from after a cut',
  request: { params: UploadParams },
  responses: { 200: Upload, 404: ErrorEnvelope, 410: ErrorEnvelope },
});

export const fileUploadCommit = defineContract({
  operationId: 'fileUploadCommit',
  method: 'POST',
  path: '/files/uploads/:uploadId/commit',
  summary: 'Check the whole file and store it; again, the same answer',
  // 400 `unsupported_type` (the content is none of `FileType`, not the declared one, or a damaged
  // image) and `checksum_mismatch`: the upload is over, start another; 409 `offset_mismatch` while
  // bytes are missing. A logo, a signature or a stamp of an accepted type that does not decode
  // answers 400 `file_unreadable`.
  request: { params: UploadParams },
  responses: {
    200: UploadedFile,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const fileUploadCancel = defineContract({
  operationId: 'fileUploadCancel',
  method: 'DELETE',
  path: '/files/uploads/:uploadId',
  summary: 'Give an upload up; a file already in use stays',
  request: { params: UploadParams },
  // 503: the upload is over, but its data still stands: again, or it goes when it expires.
  responses: { 204: null, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const fileContent = defineContract({
  operationId: 'fileContent',
  method: 'GET',
  path: '/files/content/:token',
  summary: 'The bytes of the file a link was made for',
  // 404 for every reason alike: a link over, changed, made for someone else or for one who may no
  // longer open it, or a file gone. 503 also when the member has too many files open at once.
  request: { params: FileContentParams },
  // A report may also be an Excel file (A-12-03), which nobody uploads.
  produces: [...FileType.options, XLSX_MIME],
  responses: { 200: null, 404: ErrorEnvelope, 503: ErrorEnvelope },
});
