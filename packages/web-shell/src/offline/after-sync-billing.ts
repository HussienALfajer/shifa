// «بعد المزامنة» for the billing changes (slice A-06-13; drawing `A06Sync` `results`; spec A-06
// criteria 28, 48; gaps 37–39; contract row "After sync"): the server's answers to the device's
// `issue_invoice`, `pay`, `deposit` and `refund`, as rows for reception to review, in the order
// the changes were made. A result can give several rows (a receipt made final that was also paid
// twice); each row stays until «تمّت المراجعة» (stored on the result, by kind, as A-05's rows).
// * `final`: a provisional number made final («الإيصال المؤقت 7 صار 2026-000193»), with the
//   server's invoice or receipt to reprint (`created`).
// * `twice`: another device paid the invoice first; the excess became the patient's credit
//   (`overpaid_to_credit`, gap 37).
// * `conflict`: the billing conflicts, the plan changed online (`allocated_oldest`, gap 38) and the
//   patient's credit spent elsewhere meanwhile (`credit_gone`, with what is still owed).
// * `info`: a rate entered during the outage (`rate_superseded`, gap 39), a service stopped.
// A billing rejection stays with A-05's refused rows (`after-sync.ts`).
import type { Schemas } from '@shifa/api-client-ts';
import type { InvoiceBrief } from './billing-store.ts';
import type { OfflineCommand, StoredResult } from './store.ts';

export const BILLING_COMMANDS: ReadonlySet<OfflineCommand['type']> = new Set([
  'issue_invoice',
  'pay',
  'deposit',
  'refund',
]);

export type BillingReviewKind = 'final' | 'twice' | 'billing_conflict' | 'info';
/** What a command made: an invoice, a payment or deposit receipt, a refund receipt. */
export type BillingWhat = 'invoice' | 'receipt' | 'refund';

interface Base {
  /** `commandId:kind`. */
  key: string;
  kind: BillingReviewKind;
  stored: StoredResult;
  what: BillingWhat;
  /** The number the device minted. */
  provisional: number | null;
  /** The invoice the device showed with the change (its patient, its number). */
  invoice: InvoiceBrief | null;
  /** The server's invoice and receipt, for the reprint and the credit refund. */
  invoiceId: string | null;
  receiptId: string | null;
  /** Other results the row stands for (one «سعر جديد أثناء الانقطاع» per sync, N1). */
  others: readonly string[];
}

export type ConflictCode =
  | Schemas['OfflineConflictCode']
  | Extract<Schemas['OfflineNoticeCode'], 'allocated_oldest' | 'credit_gone'>;

export type BillingRow =
  | (Base & { kind: 'final'; to: string })
  | (Base & { kind: 'twice'; credit: Schemas['Money'] | null })
  | (Base & {
      kind: 'billing_conflict';
      code: ConflictCode;
      detail: Schemas['OfflineConflictDetail'] | null;
      /** `credit_gone`: what the invoice still owes. */
      owed: Schemas['Money'] | null;
    })
  | (Base & { kind: 'info'; code: 'rate_superseded' | 'service_inactive' });

const whatOf = (type: OfflineCommand['type']): BillingWhat =>
  type === 'issue_invoice' ? 'invoice' : type === 'refund' ? 'refund' : 'receipt';

/** The invoice a payment or refund named: an id, or an `issue_invoice` command (then null). */
function invoiceNamed(command: OfflineCommand): string | null {
  const p = command.payload as { invoiceRefs?: string[]; invoiceRef?: string };
  return p.invoiceRef ?? p.invoiceRefs?.[0] ?? null;
}

function rowsOf(s: StoredResult): BillingRow[] {
  const r = s.result;
  const shown = shownInvoice(s);
  const base = (kind: BillingReviewKind): Base => ({
    key: `${s.commandId}:${kind}`,
    kind,
    stored: s,
    what: whatOf(s.command.type),
    provisional: Number(s.view.number) || null,
    invoice: shown,
    invoiceId: r.created?.invoiceId ?? invoiceNamed(s.command),
    receiptId: r.created?.receiptId ?? null,
    others: [],
  });
  const rows: BillingRow[] = [];
  const final = r.remaps.invoiceNumber ?? r.remaps.receiptNumber;
  if (final) rows.push({ ...base('final'), kind: 'final', provisional: final.from, to: final.to });
  const notice = r.notice;
  if (notice?.code === 'overpaid_to_credit') {
    rows.push({ ...base('twice'), kind: 'twice', credit: notice.credit ?? null });
  }
  if (r.conflict) {
    rows.push({
      ...base('billing_conflict'),
      kind: 'billing_conflict',
      code: r.conflict.code,
      detail: r.conflict.detail,
      owed: null,
    });
  }
  // A conflict and the credit gone can both be true: each is its own row.
  if (notice?.code === 'credit_gone' || (notice?.code === 'allocated_oldest' && !r.conflict)) {
    const credit = notice.code === 'credit_gone';
    rows.push({
      ...base('billing_conflict'),
      ...(credit ? { key: `${s.commandId}:credit` } : {}),
      kind: 'billing_conflict',
      code: notice.code,
      detail: null,
      owed: notice.owed ?? null,
    });
  }
  if (notice?.code === 'rate_superseded' || notice?.code === 'service_inactive') {
    rows.push({ ...base('info'), kind: 'info', code: notice.code });
  }
  return rows;
}

/**
 * Money taken or given at the desk whose change the server refused or met in conflict, not yet
 * marked reviewed: the store never drops it with the day (audit SCH-01).
 */
export const unsettledMoney = (s: StoredResult): boolean =>
  BILLING_COMMANDS.has(s.command.type) &&
  ((s.result.rejected !== null && !(s.reviewed ?? []).includes('rejected')) ||
    rowsOf(s).some(
      (row) => row.kind === 'billing_conflict' && !(s.reviewed ?? []).includes(row.kind),
    ));

/**
 * What is kept of refused money once its day or its member's session is over: the patient's name and
 * file number, the numbers and the amounts, never the invoice, the receipt or the command's text
 * (security review S6). The rates it saw go too: they were news for that day only.
 */
export function cutMoney(s: StoredResult): StoredResult {
  const shown = shownInvoice(s);
  const { invoiceRefs, invoiceRef, receiptRef, provisionalNumber, tenders, refundLines } =
    s.command.payload;
  const payload = {
    ...(invoiceRefs ? { invoiceRefs } : {}),
    ...(invoiceRef ? { invoiceRef } : {}),
    ...(receiptRef ? { receiptRef } : {}),
    ...(provisionalNumber === undefined ? {} : { provisionalNumber }),
    ...(tenders ? { tenders } : {}),
    ...(refundLines ? { refundLines } : {}),
  };
  const brief = shown && {
    number: shown.number,
    provisionalNumber: shown.provisionalNumber,
    patient: { displayName: shown.patient.displayName, fileNumber: shown.patient.fileNumber },
    totals: { total: shown.totals.total },
  };
  return {
    ...s,
    command: { ...s.command, payload },
    view: { number: s.view.number, ...(brief ? { brief } : {}) },
  };
}

/** The invoice the device showed with the change, whole on its day or what a cut row kept. */
export const shownInvoice = (s: Pick<StoredResult, 'view'>): InvoiceBrief | null =>
  s.view.billing?.invoices[0] ?? s.view.brief ?? null;

/** A command priced with a rate the branch no longer holds as current. */
function sawOlder(s: StoredResult, current: ReadonlySet<string> | null): boolean {
  if (current === null) return false;
  const seen = (s.command.payload as { ratesSeen?: { rateId: string }[] }).ratesSeen ?? [];
  return seen.some((r) => !current.has(r.rateId));
}

/**
 * The billing rows not yet reviewed, in the order the changes were made. A result carries one
 * notice (the server's order: `overpaid_to_credit`, `allocated_oldest`, `rate_superseded` for a
 * payment; `rate_superseded`, `service_inactive` for an invoice), so a newer rate is also read
 * from the rates the commands saw against `currentRates` (the rate ids the device holds now):
 * «سعر جديد أثناء الانقطاع» is one row per sync (criterion 48; A-06-08 N1), standing for every
 * result it covers.
 */
export function billingRows(
  results: readonly StoredResult[],
  currentRates: ReadonlySet<string> | null = null,
): BillingRow[] {
  const ordered = [...results]
    .filter((s) => BILLING_COMMANDS.has(s.command.type))
    .sort((a, b) => a.seq - b.seq);
  const open = (s: StoredResult, kind: BillingReviewKind) => !(s.reviewed ?? []).includes(kind);
  const rows = ordered.flatMap((s) =>
    rowsOf(s).filter(
      (row) => open(s, row.kind) && !(row.kind === 'info' && row.code === 'rate_superseded'),
    ),
  );
  const newer = ordered.filter(
    (s) =>
      open(s, 'info') && (s.result.notice?.code === 'rate_superseded' || sawOlder(s, currentRates)),
  );
  const first = newer[0];
  if (first === undefined) return rows;
  const at = rows.findIndex((r) => r.stored.seq > first.seq);
  const row: BillingRow = {
    key: `${first.commandId}:rates`,
    kind: 'info',
    code: 'rate_superseded',
    stored: first,
    what: whatOf(first.command.type),
    provisional: Number(first.view.number) || null,
    invoice: shownInvoice(first),
    invoiceId: first.result.created?.invoiceId ?? invoiceNamed(first.command),
    receiptId: first.result.created?.receiptId ?? null,
    others: newer.slice(1).map((s) => s.commandId),
  };
  return at === -1 ? [...rows, row] : [...rows.slice(0, at), row, ...rows.slice(at)];
}

export function billingGroups(rows: readonly BillingRow[]) {
  const of = <K extends BillingReviewKind>(kind: K) =>
    rows.filter((r): r is Extract<BillingRow, { kind: K }> => r.kind === kind);
  return {
    finals: of('final'),
    twice: of('twice'),
    conflicts: of('billing_conflict'),
    infos: of('info'),
  };
}

/** The final receipts to print again (their printed copy carries the provisional number). */
export const changedReceipts = (rows: readonly BillingRow[]) =>
  rows.filter(
    (r): r is Extract<BillingRow, { kind: 'final' }> =>
      r.kind === 'final' && r.what !== 'invoice' && r.receiptId !== null,
  );
