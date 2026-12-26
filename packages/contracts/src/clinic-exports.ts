// «تصدير بيانات العيادة» (spec A-12 criteria 31–42, 59, 60; screen contract «تصدير بيانات العيادة»; slice
// A-12-04): an owner takes the clinic's whole record away in a ZIP encrypted with a password they
// choose, in parts, made in the background. `clinic.export`, an owner's alone and never in a support
// session; the only routes open to the owner of a suspended clinic.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { FileContentParams, FileLink } from './files.ts';

export const CLINIC_EXPORT_RULES = {
  /**
   * Of the archive's password: long enough for a file that leaves us, and of keyboard signs (ASCII)
   * alone: 7-Zip on Windows reads any other letter as another one, and takes no more than 99.
   */
  passwordMin: 12,
  passwordMax: 99,
  /** A ready export is deleted after this. */
  hours: 72,
  /**
   * A stopped one begins again for so long after it was started: no fresh proof is asked for, and
   * who finds the owner's session open weeks later starts nothing.
   */
  restartHours: 24,
  /** No part is larger (bytes). */
  partBytes: 200_000_000,
} as const;

/** What the archive holds: its media type, whole or a range of it. */
export const ZIP_PART_TYPE = 'application/octet-stream';

export const ClinicExportStateName = z
  .enum(['waiting', 'running', 'stopped', 'ready', 'failed', 'deleted', 'expired'])
  .meta({ id: 'ClinicExportStateName' });
export type ClinicExportStateName = z.infer<typeof ClinicExportStateName>;

export const ClinicExportStepName = z
  .enum(['tables', 'books', 'files', 'seal'])
  .meta({ id: 'ClinicExportStepName' });
export type ClinicExportStepName = z.infer<typeof ClinicExportStepName>;

export const ClinicExportAction = z
  .enum(['download', 'delete', 'cancel', 'restart'])
  .meta({ id: 'ClinicExportAction' });
export type ClinicExportAction = z.infer<typeof ClinicExportAction>;

export const ClinicExportPerson = z
  .object({ memberId: z.uuid().nullable(), name: z.string() })
  .meta({ id: 'ClinicExportPerson' });
export type ClinicExportPerson = z.infer<typeof ClinicExportPerson>;

export const ClinicExportPart = z
  .object({
    n: z.int().min(1),
    /** `shifa-export-2026-12-03.zip.001`: 7-Zip and WinRAR open the first and find the others. */
    name: z.string(),
    bytes: z.int().min(1),
    sha256: z.string(),
    /** When a link to it was first asked for. */
    downloadedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'ClinicExportPart' });
export type ClinicExportPart = z.infer<typeof ClinicExportPart>;

export const ExportJob = z
  .object({
    id: z.uuid(),
    state: ClinicExportStateName,
    startedBy: ClinicExportPerson,
    startedAt: z.iso.datetime(),
    withFiles: z.boolean(),
    clinical: z.boolean(),
    /** How many exports of the platform come before it; null unless it waits. */
    place: z.int().min(0).nullable(),
    /** What is being made; null unless it runs. */
    step: ClinicExportStepName.nullable(),
    /** Of the step: tables, books or files done, and how many there are. */
    done: z.int().min(0),
    total: z.int().min(0),
    progressPct: z.int().min(0).max(100),
    /** Empty until it is ready; the lines stay when the bytes are deleted. */
    parts: z.array(ClinicExportPart),
    readyAt: z.iso.datetime().nullable(),
    /** When its parts are deleted, or were. */
    expiresAt: z.iso.datetime().nullable(),
    /** When it was deleted, expired or failed. */
    endedAt: z.iso.datetime().nullable(),
    /** The owner who deleted it. */
    endedBy: ClinicExportPerson.nullable(),
    /** The caller started it: they alone download it and begin it again. */
    mine: z.boolean(),
    allowed: z.array(ClinicExportAction),
  })
  .meta({ id: 'ExportJob' });
export type ExportJob = z.infer<typeof ExportJob>;

export const ClinicExportSize = z
  .object({ bytes: z.int().min(0), parts: z.int().min(1) })
  .meta({ id: 'ClinicExportSize' });
export type ClinicExportSize = z.infer<typeof ClinicExportSize>;

export const ClinicExportContents = z
  .object({
    /** The caller may read clinical notes, so clinical content is in what they export. */
    clinical: z.boolean(),
    /** There is a file they may take. */
    hasFiles: z.boolean(),
  })
  .meta({ id: 'ClinicExportContents' });

export const ClinicExportEstimate = z
  .object({ withFiles: ClinicExportSize, withoutFiles: ClinicExportSize })
  .meta({ id: 'ClinicExportEstimate' });
export type ClinicExportEstimate = z.infer<typeof ClinicExportEstimate>;

export const ClinicExportPage = z
  .object({
    contents: ClinicExportContents,
    /** An expectation, not a promise (criterion 60). */
    estimate: ClinicExportEstimate,
    /** When another may start; null: now, as far as the day goes. */
    nextAllowedAt: z.iso.datetime().nullable(),
    /** The one waiting, running, stopped or ready. */
    current: ExportJob.nullable(),
    /** Those that came to an end, ready ones too, newest first. */
    log: z.array(ExportJob),
  })
  .meta({ id: 'ClinicExportPage' });
export type ClinicExportPage = z.infer<typeof ClinicExportPage>;

/** What a hand runs along on a keyboard, and the words a guesser tries first. */
const RUNS =
  '01234567890 abcdefghijklmnopqrstuvwxyz qwertyuiop asdfghjkl zxcvbnm 1q2w3e4r5t6y7u8i9o0p q1w2e3r4t5y6u7i8o9p0 1qaz2wsx3edc4rfv5tgb6yhn7ujm';
const GUESSED = /password|passw0rd|admin|welcome|letmein|iloveyou|shifa/g;

/** A number people put after a name: up to four digits, a date with its year, or a keyboard run. */
function commonEnding(digits: string): boolean {
  if (/^(\d{1,4}|(19|20)\d{2}\d{0,4}|\d{0,4}(19|20)\d{2})$/.test(digits)) return true;
  return Array.from(digits.slice(1)).every((sign, i) => {
    const before = digits.charAt(i);
    return before === sign || RUNS.includes(before + sign) || RUNS.includes(sign + before);
  });
}

/**
 * A guess at the archive is cheap and nobody counts them (1,000 rounds, on the guesser's machine), so
 * length alone protects nothing: numbers alone, or fewer than six different signs once a common
 * number at the end, the repeats, the keyboard runs and the best-known words are left out, is easy.
 * The server refuses its list of common passwords too.
 */
export function easyArchivePassword(password: string): boolean {
  if (!/[a-z]/i.test(password)) return true;
  const words = password
    .toLowerCase()
    .replace(/[^a-z0-9]?(\d+)$/, (end, digits: string) => (commonEnding(digits) ? '' : end));
  const rest = Array.from(words.replace(GUESSED, ''));
  const own = rest.filter((sign, i) => {
    const before = rest[i - 1];
    if (before === undefined) return true;
    return before !== sign && !RUNS.includes(before + sign) && !RUNS.includes(sign + before);
  });
  return new Set(own).size < 6;
}

export const ArchivePassword = z
  .string()
  .max(CLINIC_EXPORT_RULES.passwordMax)
  .refine((p) => p.length >= CLINIC_EXPORT_RULES.passwordMin, {
    params: { reason: 'archive_password_short' },
  })
  .refine((p) => /^[\x20-\x7e]*$/.test(p), { params: { reason: 'archive_password_letters' } })
  // A short one, or one of other letters, is told that alone.
  .refine((p) => !/^[\x20-\x7e]{12,}$/.test(p) || !easyArchivePassword(p), {
    params: { reason: 'archive_password_easy' },
  })
  .meta({ id: 'ArchivePassword' });

export const ClinicExportStart = z
  .strictObject({
    commandId: z.uuid(),
    withFiles: z.boolean(),
    archivePassword: ArchivePassword,
    /** The owner's own password, and a code of their authenticator not used before. */
    password: z.string().min(1).max(256),
    code: z.string().min(1).max(20),
  })
  .meta({ id: 'ClinicExportStart' });
export type ClinicExportStart = z.infer<typeof ClinicExportStart>;

export const ClinicExportRestart = z
  .strictObject({ archivePassword: ArchivePassword })
  .meta({ id: 'ClinicExportRestart' });

export const ClinicExportNotice = z
  .object({ exportId: z.uuid(), startedBy: ClinicExportPerson, startedAt: z.iso.datetime() })
  .meta({ id: 'ClinicExportNotice' });
export type ClinicExportNotice = z.infer<typeof ClinicExportNotice>;

export const ClinicExportNotices = z
  .object({ items: z.array(ClinicExportNotice) })
  .meta({ id: 'ClinicExportNotices' });
export type ClinicExportNotices = z.infer<typeof ClinicExportNotices>;

export const ClinicExportParams = z.object({ id: z.uuid() }).meta({ id: 'ClinicExportParams' });
export const ClinicExportPartParams = z
  .object({ id: z.uuid(), n: z.coerce.number().int().min(1).max(999) })
  .meta({ id: 'ClinicExportPartParams' });

const REFUSED = { 403: ErrorEnvelope, 404: ErrorEnvelope } as const;

export const clinicExportPage = defineContract({
  operationId: 'clinicExportPage',
  method: 'GET',
  path: '/clinic/exports',
  summary: 'What a full export would hold, the one there is, and the list of those before',
  responses: { 200: ClinicExportPage, 403: ErrorEnvelope },
});

export const clinicExportStart = defineContract({
  operationId: 'clinicExportStart',
  method: 'POST',
  path: '/clinic/exports',
  summary: 'Starts a full export, with the owner’s password and a fresh code',
  // 401 `invalid_credentials`, `invalid_code` (`attemptsLeft`), counted by the sign-in locks: 429
  // `phone_locked`, `ip_blocked`, `mfa_locked`. 403 `mfa_required`. 409 `export_running`,
  // `export_today` (`nextAllowedAt`). 503 `storage_unavailable`: nothing was counted.
  request: { body: ClinicExportStart },
  responses: {
    202: ExportJob,
    400: ErrorEnvelope,
    401: ErrorEnvelope,
    403: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const clinicExportNotices = defineContract({
  operationId: 'clinicExportNotices',
  method: 'GET',
  path: '/clinic/exports/notices',
  summary: 'The exports another owner started that the caller has not put away',
  responses: { 200: ClinicExportNotices, 403: ErrorEnvelope },
});

export const clinicExportNoticeDismiss = defineContract({
  operationId: 'clinicExportNoticeDismiss',
  method: 'POST',
  path: '/clinic/exports/:id/notice/dismiss',
  summary: 'Puts the notice of an export away, for the caller alone',
  request: { params: ClinicExportParams },
  responses: { 204: null, ...REFUSED },
});

export const clinicExportStatus = defineContract({
  operationId: 'clinicExportStatus',
  method: 'GET',
  path: '/clinic/exports/:id',
  summary: 'One export as it is now',
  // 410 `deleted`.
  request: { params: ClinicExportParams },
  responses: { 200: ExportJob, ...REFUSED, 410: ErrorEnvelope },
});

export const clinicExportRestart = defineContract({
  operationId: 'clinicExportRestart',
  method: 'POST',
  path: '/clinic/exports/:id/restart',
  summary: 'Begins a stopped export again, from its beginning',
  // 403 `not_starter`, or `forbidden`: it holds clinical content, which the caller may read no more;
  // 409 `not_stopped`, `export_running`; 410 `expired`: a day after its start another is started,
  // with its proof; 503 `storage_unavailable`.
  request: { params: ClinicExportParams, body: ClinicExportRestart },
  responses: {
    202: ExportJob,
    400: ErrorEnvelope,
    ...REFUSED,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const clinicExportPartLink = defineContract({
  operationId: 'clinicExportPartLink',
  method: 'POST',
  path: '/clinic/exports/:id/parts/:n/link',
  summary: 'A link of five minutes to a part of the caller’s own export',
  // 403 `not_starter`, or `forbidden`: clinical content the starter may read no more; 409
  // `export_not_ready`; 410 `expired`, `deleted`.
  request: { params: ClinicExportPartParams },
  responses: { 200: FileLink, ...REFUSED, 409: ErrorEnvelope, 410: ErrorEnvelope },
});

export const clinicExportPartContent = defineContract({
  operationId: 'clinicExportPartContent',
  method: 'GET',
  path: '/clinic/exports/content/:token',
  summary: 'The bytes of a part, or of the range asked for, through its link',
  // 206 for one range (`Range: bytes=…`, with `If-Range` and the ETag); 404 whatever is wrong with
  // the link; 503 `service_unavailable`: the storage is away.
  request: { params: FileContentParams },
  produces: [ZIP_PART_TYPE],
  responses: { 200: null, 206: null, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const clinicExportDelete = defineContract({
  operationId: 'clinicExportDelete',
  method: 'DELETE',
  path: '/clinic/exports/:id',
  summary: 'Stops an export, or deletes it with its parts',
  // Any owner. One already over is answered as it is.
  request: { params: ClinicExportParams },
  responses: { 200: ExportJob, ...REFUSED },
});
