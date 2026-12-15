// «بعد المزامنة» (slice A-05-16; drawing `A05Sync` `results` and `clean`; spec A-05 criteria 24,
// 25, 42; I14, I16; contract row "After sync"): the server's results kept on the device, as rows
// for reception to review, in the order the changes were made. A result can give several rows (a
// chart's file remap and its probable duplicate); each row stays until «تمّت المراجعة» (stored on
// the result) or the store's next branch day.
// * `remap`: a ticket number changed («مؤقت 17 ← 19»; the reprint is the server's, by the
//   arrival's appointment or the walk-in's `created.appointmentId`), or a file number («ملف
//   م-0012 ← 10958», «فتح الملف» by `created.patientId`). Only a number remap makes a printed
//   ticket wrong: a token remap alone needs nothing (A-05-09 records the provisional token).
// * `conflict`: what happened instead, who and when; `cancelled_online` on an arrival offers
//   «مراجع بدون موعد» with that chart and doctor; `already_called` offers nothing (G9).
// * `rejected`: the change could never apply (`command_id_taken`: it may have been saved before).
// * `duplicate`: a chart registered offline that may duplicate others (flagged for the owner).
// * `notice`: an automatic no-show undone.
import { BILLING_COMMANDS } from './after-sync-billing.ts';
import { fileLabel } from './mint.ts';
import type { OfflineCommand, StoredResult } from './store.ts';

type Result = StoredResult['result'];
interface Remap {
  from: number;
  to: number;
}

export type ReviewKind = 'remap' | 'conflict' | 'rejected' | 'duplicate' | 'notice';

interface Base {
  /** `commandId:kind`. */
  key: string;
  kind: ReviewKind;
  stored: StoredResult;
  /** The appointment the change acted on, on the server (null when unknown). */
  appointmentId: string | null;
  /** The chart it named or made (null when unknown). */
  patientId: string | null;
}

export type ReviewRow =
  | (Base & { kind: 'remap'; ticket: Remap | null; file: Remap | null })
  | (Base & {
      kind: 'conflict';
      code: NonNullable<Result['conflict']>['code'];
      detail: NonNullable<Result['conflict']>['detail'];
      /** `cancelled_online` on an arrival: «مراجع بدون موعد» for this chart and doctor. */
      walkIn: boolean;
    })
  | (Base & { kind: 'rejected'; code: NonNullable<Result['rejected']>['code'] })
  | (Base & { kind: 'duplicate'; duplicateOf: string[] })
  | (Base & { kind: 'notice'; code: NonNullable<Result['notice']>['code'] });

/**
 * Said when rows are marked or results land outside the provider (the sign-out warning's send),
 * so the page and the banner read them again.
 */
export const REVIEWED = 'shifa-offline-reviewed';

const ARRIVALS: ReadonlySet<OfflineCommand['type']> = new Set(['arrive', 'undo_no_show']);

/** The server's appointment a command acted on or made. */
function appointmentOf(s: StoredResult): string | null {
  if (s.command.type === 'add_walk_in') return s.result.created?.appointmentId ?? null;
  return s.command.payload.appointmentId ?? null;
}

/** The chart a command named or made. */
function patientOf(s: StoredResult): string | null {
  if (s.result.created?.patientId) return s.result.created.patientId;
  if (s.command.type === 'register_patient') return s.command.payload.patient?.id ?? null;
  return null;
}

/** Every row of one result, before review marks. */
function rowsOf(s: StoredResult): ReviewRow[] {
  const r = s.result;
  const base = (kind: ReviewKind) => ({
    key: `${s.commandId}:${kind}`,
    stored: s,
    appointmentId: appointmentOf(s),
    patientId: patientOf(s),
  });
  const rows: ReviewRow[] = [];
  const ticket = r.remaps.ticketNumber ?? null;
  const file = r.remaps.fileNumber ?? null;
  if (ticket || file) rows.push({ ...base('remap'), kind: 'remap', ticket, file });
  // A billing change's conflicts and notices are A-06-13's rows (`after-sync-billing.ts`).
  const billing = BILLING_COMMANDS.has(s.command.type);
  if (r.conflict && !billing) {
    const walkIn = r.conflict.code === 'cancelled_online' && ARRIVALS.has(s.command.type);
    rows.push({
      ...base('conflict'),
      kind: 'conflict',
      code: r.conflict.code,
      detail: r.conflict.detail,
      walkIn,
    });
  }
  if (r.rejected) rows.push({ ...base('rejected'), kind: 'rejected', code: r.rejected.code });
  if (r.duplicateOf.length > 0) {
    rows.push({ ...base('duplicate'), kind: 'duplicate', duplicateOf: r.duplicateOf });
  }
  if (r.notice && !billing) rows.push({ ...base('notice'), kind: 'notice', code: r.notice.code });
  return rows;
}

/** The rows not yet reviewed, in the order the changes were made. */
export function reviewRows(results: readonly StoredResult[]): ReviewRow[] {
  return [...results]
    .sort((a, b) => a.seq - b.seq)
    .flatMap((s) => rowsOf(s).filter((row) => !(s.reviewed ?? []).includes(row.kind)));
}

/** The groups as drawn: numbers changed, conflicts, refused, probable duplicates, notices. */
export function groupsOf(rows: readonly ReviewRow[]) {
  const of = <K extends ReviewKind>(kind: K) =>
    rows.filter((r): r is Extract<ReviewRow, { kind: K }> => r.kind === kind);
  return {
    remaps: of('remap'),
    conflicts: of('conflict'),
    rejected: of('rejected'),
    duplicates: of('duplicate'),
    notices: of('notice'),
  };
}

/** The rows whose ticket was printed with a number the server changed (reprint them). */
export const changedTickets = (rows: readonly ReviewRow[]) =>
  rows.filter(
    (r): r is Extract<ReviewRow, { kind: 'remap' }> =>
      r.kind === 'remap' && r.ticket !== null && r.appointmentId !== null,
  );

/** «م-0012 ← 10958». */
export const fileRemapText = (file: Remap) => `${fileLabel(file.from)} ← ${String(file.to)}`;
