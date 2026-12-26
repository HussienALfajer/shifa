// Printing issued documents, their stored PDF, «أوراق اليوم» and the blank sheet (spec A-08 criteria
// 22, 25–27, 43, 55, 56; OD-261; slice A-08-04; the screen contract's «الطباعة» and «أوراق اليوم» rows).
// * A print is asked for, never proved: the answer is the page to print, and the paper itself is
//   the member's to look at («هل خرجت الورقة؟»).
// * `images` are the pictures the page needs, small and inside the answer: no address opens a
//   signature or a stamp by itself.
// * «أوراق اليوم» says who, what kind, which number and when. It has no field of the content.
import { z } from 'zod';
import { DocumentParams, FrozenClinic, FrozenDoctor, PageData } from './clinical-documents.ts';
import { DocumentKind, DocumentNumber } from './clinical-prescription-shapes.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { PageImages, PrintImageUrl } from './page-images.ts';
import { PrintLayout } from './print-settings-shapes.ts';

const Stamp = z.iso.datetime();

export const DOCUMENT_PRINT_RULES = {
  /** A paper jam: the same member's next print is an original too, this long after the first. */
  jamMinutes: 10,
  /** Per member. */
  printsPerMinute: 60,
  downloadsPerMinute: 20,
  /** Pages on a screen (documents and previews), and lists and blank sheets: each for itself. */
  readsPerMinute: 120,
  /** A paper cancelled after it was printed is asked for this long after the cancel. */
  takeBackDays: 30,
  /** Papers of a day one answer lists. */
  todayMax: 1_000,
  todayQueryMax: 100,
} as const;

export const PrintDocumentRequest = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'PrintDocumentRequest' });

export const PrintedDocument = z
  .object({ page: PageData, images: PageImages, printedAt: Stamp })
  .meta({ id: 'PrintedDocument' });
export type PrintedDocument = z.infer<typeof PrintedDocument>;

/** `waiting`: issued and never printed; `printed`: issued and printed. */
export const TodayState = z.enum(['waiting', 'printed', 'cancelled']).meta({ id: 'TodayState' });
export type TodayState = z.infer<typeof TodayState>;

export const TodayDocumentsRequest = z
  .strictObject({
    /** Words of the patient's name, or a file number. */
    query: z.string().max(DOCUMENT_PRINT_RULES.todayQueryMax).nullable(),
    doctorId: z.uuid().nullable(),
    state: TodayState.nullable(),
  })
  .meta({ id: 'TodayDocumentsRequest' });
export type TodayDocumentsRequest = z.infer<typeof TodayDocumentsRequest>;

export const TodayPatient = z
  .object({ displayName: z.string(), fileNumber: z.int().min(1) })
  .meta({ id: 'TodayPatient' });

export const TodayDocument = z
  .object({
    id: z.uuid(),
    kind: DocumentKind,
    number: DocumentNumber,
    patient: TodayPatient,
    doctorName: z.string(),
    issuedAt: Stamp,
    printed: z.boolean(),
    cancelledAt: Stamp.nullable(),
    /** A paper is with the patient: it comes first until someone took it back. */
    cancelledAfterPrint: z.boolean(),
    recoveredAt: Stamp.nullable(),
  })
  .meta({ id: 'TodayDocument' });
export type TodayDocument = z.infer<typeof TodayDocument>;

export const TodayCounts = z
  .object({
    all: z.int().min(0),
    waiting: z.int().min(0),
    printed: z.int().min(0),
    cancelled: z.int().min(0),
  })
  .meta({ id: 'TodayCounts' });

export const TodayDoctor = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'TodayDoctor' });

export const TodayDocuments = z
  .object({
    /** Those to take back first, then newest first. */
    items: z.array(TodayDocument),
    /** Of the query and the doctor asked for, whatever the state. */
    counts: TodayCounts,
    /** Every doctor with a paper in the branch today. */
    doctors: z.array(TodayDoctor),
    timeZone: z.string(),
  })
  .meta({ id: 'TodayDocuments' });
export type TodayDocuments = z.infer<typeof TodayDocuments>;

export const RecoverDocumentRequest = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'RecoverDocumentRequest' });

/** «ورقة وصفة فارغة»: the letterhead and the doctor, to be written on by hand. */
export const BlankSheet = z
  .object({
    clinic: FrozenClinic,
    doctor: FrozenDoctor,
    layout: PrintLayout,
    logo: PrintImageUrl.nullable(),
  })
  .meta({ id: 'BlankSheet' });
export type BlankSheet = z.infer<typeof BlankSheet>;

export const clinicalDocumentPrint = defineContract({
  operationId: 'clinicalDocumentPrint',
  method: 'POST',
  path: '/clinical/documents/:id/prints',
  summary: 'The page to print now, as an original, a copy or cancelled; one record for a command',
  // 403 without `clinical.documents.print`, but for a doctor's own document; 404 for one the member
  // reaches neither through the chart nor through today's papers; 409 `command_id_taken` (also one's
  // own command ten minutes after its print: ask with a new one);
  // 429 `rate_limited`; 503 when the pictures it prints cannot be read (nothing is recorded).
  request: { params: DocumentParams, body: PrintDocumentRequest },
  responses: {
    200: PrintedDocument,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const clinicalDocumentFile = defineContract({
  operationId: 'clinicalDocumentFile',
  method: 'GET',
  path: '/clinical/documents/:id/file',
  summary: 'The stored PDF; of a cancelled document, a PDF that says so',
  // 403 without `clinical.documents.print`; 409 `copy_pending` until it is made; 429; 503 while the
  // files or, for a cancelled document, the PDF service is down.
  request: { params: DocumentParams },
  produces: ['application/pdf'],
  responses: {
    200: null,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const clinicalDocumentsToday = defineContract({
  operationId: 'clinicalDocumentsToday',
  method: 'POST',
  path: '/clinical/documents/today',
  summary: 'Papers issued today in the active branch, without their content',
  // 403 `forbidden` in a support session and without a current branch; 429 `rate_limited`.
  request: { body: TodayDocumentsRequest },
  responses: { 200: TodayDocuments, 429: ErrorEnvelope },
});

export const clinicalDocumentRecovered = defineContract({
  operationId: 'clinicalDocumentRecovered',
  method: 'POST',
  path: '/clinical/documents/:id/recovered',
  summary: 'The paper of a document cancelled after printing was taken back',
  // 409 `not_cancelled` (never printed before it was cancelled, too), `command_id_taken`.
  request: { params: DocumentParams, body: RecoverDocumentRequest },
  responses: { 200: TodayDocument, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const BlankSheetQuery = z.object({ doctorId: z.uuid() }).meta({ id: 'BlankSheetQuery' });

export const clinicalBlankSheet = defineContract({
  operationId: 'clinicalBlankSheet',
  method: 'GET',
  path: '/clinical/blank-sheet',
  summary: 'The letterhead of the active branch with a doctor’s name, for an outage',
  // 403 without `clinical.documents.print`, but for a doctor's own sheet; 404 when `doctorId` is no
  // active doctor of the branch; 429 `rate_limited`.
  request: { query: BlankSheetQuery },
  responses: { 200: BlankSheet, 404: ErrorEnvelope, 429: ErrorEnvelope },
});
