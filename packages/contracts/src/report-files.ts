// «ملفاتي» (spec A-12 criteria 27–30, 42; screen contract «تصدير»; slice A-12-03): a report made into
// Excel or PDF in the background, stored encrypted, opened by its maker alone through a link of five
// minutes, and deleted a day after it is ready. `reports.export` and the report's own right.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { FileLink } from './files.ts';
import { ReportFilters, ReportKey } from './report-shapes.ts';
import { ReportQuery } from './reports.ts';

export const REPORT_FILE_LIMITS = {
  xlsxRows: 50_000,
  pdfRows: 2_000,
  /** A ready file is deleted after this; its line stays as long again. */
  hours: 24,
  /** Files of one member still being made; past them 429 `rate_limited`. */
  preparing: 5,
} as const;

export const ReportFileFormat = z.enum(['xlsx', 'pdf']).meta({ id: 'ReportFileFormat' });
export type ReportFileFormat = z.infer<typeof ReportFileFormat>;

export const ReportFileState = z
  .enum(['preparing', 'ready', 'failed', 'expired'])
  .meta({ id: 'ReportFileState' });
export type ReportFileState = z.infer<typeof ReportFileState>;

export const ReportFile = z
  .object({
    id: z.uuid(),
    reportKey: ReportKey,
    format: ReportFileFormat,
    /** As the server used them. */
    filters: ReportFilters,
    state: ReportFileState,
    rows: z.number().int(),
    /** Null until it is ready. */
    bytes: z.number().int().nullable(),
    createdAt: z.iso.datetime(),
    /** When it is deleted (or was); null until it is ready. */
    expiresAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'ReportFile' });
export type ReportFile = z.infer<typeof ReportFile>;

export const ReportFileList = z
  .object({ items: z.array(ReportFile) })
  .meta({ id: 'ReportFileList' });
export type ReportFileList = z.infer<typeof ReportFileList>;

export const ReportFileRequest = z
  .strictObject({
    commandId: z.uuid(),
    reportKey: ReportKey,
    /** What the page asked the report with. */
    filters: ReportQuery,
    format: ReportFileFormat,
  })
  .meta({ id: 'ReportFileRequest' });
export type ReportFileRequest = z.infer<typeof ReportFileRequest>;

export const ReportFileParams = z.object({ id: z.uuid() }).meta({ id: 'ReportFileParams' });

export const reportFileCreate = defineContract({
  operationId: 'reportFileCreate',
  method: 'POST',
  path: '/reports/files',
  summary: 'Asks for a report as a file; it is made in the background',
  // 409 `too_many_rows` (`limit`, `rows`); `pdf_unavailable`: the clinic's server makes no PDF, so
  // the browser prints the page. 503 `storage_unavailable`.
  request: { body: ReportFileRequest },
  responses: {
    202: ReportFile,
    400: ErrorEnvelope,
    403: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const reportFilesList = defineContract({
  operationId: 'reportFilesList',
  method: 'GET',
  path: '/reports/files',
  summary: 'The caller’s own files, newest first',
  // 503 `storage_unavailable`.
  responses: { 200: ReportFileList, 503: ErrorEnvelope },
});

export const reportFileLink = defineContract({
  operationId: 'reportFileLink',
  method: 'POST',
  path: '/reports/files/:id/link',
  summary: 'A link of five minutes to one of the caller’s own files',
  // 404 another member's, or one that failed; 409 `copy_pending` while it is made; 410 `expired`.
  request: { params: ReportFileParams },
  responses: {
    200: FileLink,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});
