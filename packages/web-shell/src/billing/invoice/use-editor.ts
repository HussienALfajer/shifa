// The invoice drawer's writes (slice A-06-11a; screen contract «الفاتورة»): each answer replaces
// the cached invoice; each refusal becomes one `Problem` the drawer draws. A 409 `stale` holds the
// fresh invoice, drawn at once with who changed it (improvement 7); a refused discount above the
// limit keeps what was typed so the field can say why (gap 10). The issue's `commandId` is kept
// until it is answered, so a retry after a lost answer is the same command.
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type BillingFailure, figure } from '../errors.ts';
import {
  type Command,
  type DiscountInput,
  type DiscountReasonCode,
  discountInput,
  type Invoice,
  type InvoiceLineInput,
  invoiceKey,
  invoiceWrites,
  linesInput,
  newCommand,
  type WireCurrency,
} from '../invoice-data.ts';

export type Problem =
  | { kind: 'stale'; by: string | null }
  | { kind: 'aboveLimit'; limitPct: string }
  | { kind: 'reasonRequired' }
  /**
   * More than what it is taken off, or above 100 % (400 `discount_value`): said at the invoice's
   * discount field when that is what was sent, else (a line's discount, a line removed) in the note.
   */
  | { kind: 'discountTooLarge'; atField: boolean }
  | { kind: 'empty' }
  | { kind: 'notDraft' }
  | { kind: 'currencyLocked'; reason: string }
  | { kind: 'noRate' }
  | { kind: 'ownLine' }
  /** A treatment's line keeps its count and its currency (B-02-07). */
  | { kind: 'lineOfPlan' }
  /** The visit has another draft in that currency. */
  | { kind: 'draftExists' }
  /** OD-180: reception takes money from a registered device only (403 `device_required`). */
  | { kind: 'device' }
  | { kind: 'offline' }
  | { kind: 'failed' };

/** The refusal of a draft or issue write as the drawer draws it. */
export function problemOf(f: BillingFailure, atField = false): Problem {
  if (f.kind === 'offline') return { kind: 'offline' };
  switch (f.code) {
    case 'stale':
      return { kind: 'stale', by: null };
    case 'discount_above_limit':
      return { kind: 'aboveLimit', limitPct: figure(f, 'limitPct') ?? '' };
    case 'empty_invoice':
      return { kind: 'empty' };
    case 'not_draft':
    case 'voided':
      return { kind: 'notDraft' };
    case 'currency_locked':
      return { kind: 'currencyLocked', reason: figure(f, 'lockReason') ?? 'payment' };
    case 'no_rate_today':
      return { kind: 'noRate' };
    case 'line_of_plan':
      return { kind: 'lineOfPlan' };
    case 'draft_exists':
      return { kind: 'draftExists' };
    case 'own_line':
      return { kind: 'ownLine' };
    case 'device_required':
      return { kind: 'device' };
    case 'validation_failed':
      if (f.reason === 'reason_required') return { kind: 'reasonRequired' };
      if (f.reason === 'discount_value') return { kind: 'discountTooLarge', atField };
      return { kind: 'failed' };
    default:
      return { kind: 'failed' };
  }
}

/** The fresh invoice a 409 `stale` carries. */
export function staleInvoice(f: BillingFailure): Invoice | null {
  if (f.kind !== 'refused' || f.code !== 'stale') return null;
  const inv = f.figures['invoice'];
  return typeof inv === 'object' && inv !== null ? (inv as Invoice) : null;
}

export interface DraftChange {
  lines?: InvoiceLineInput[];
  discount?: DiscountInput | null;
  reasonCode?: DiscountReasonCode | null;
}

export function useInvoiceEditor(tenantId: string, invoice: Invoice | undefined) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const writes = invoiceWrites(shell.api);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const issueCommand = useRef<Command | null>(null);

  const put = (inv: Invoice) => {
    queryClient.setQueryData(invoiceKey(tenantId, inv.id), inv);
  };

  async function run(
    what: string,
    send: () => Promise<{ ok: true; data: Invoice } | { ok: false; failure: BillingFailure }>,
    discountSent = false,
  ): Promise<Invoice | null> {
    setBusy(what);
    const outcome = await send();
    setBusy(null);
    if (outcome.ok) {
      setProblem(null);
      put(outcome.data);
      return outcome.data;
    }
    const fresh = staleInvoice(outcome.failure);
    if (fresh) {
      put(fresh);
      // The 409 names no one; when the other device issued it, its issuer is who changed it.
      setProblem({ kind: 'stale', by: fresh.state === 'draft' ? null : fresh.issuedByName });
      return null;
    }
    setProblem(problemOf(outcome.failure, discountSent));
    return null;
  }

  return {
    problem,
    busy,
    clearProblem: () => {
      setProblem(null);
    },
    /** `PUT /billing/invoices/:id` with the lines and discount changed as asked. */
    save: (change: DraftChange) => {
      if (!invoice) return Promise.resolve(null);
      return run(
        'save',
        () =>
          writes.save(invoice, {
            lines: change.lines ?? linesInput(invoice),
            discount: change.discount === undefined ? discountInput(invoice) : change.discount,
            discountReasonCode:
              change.reasonCode === undefined ? invoice.discountReasonCode : change.reasonCode,
          }),
        change.discount !== undefined,
      );
    },
    currency: (currency: WireCurrency) => {
      if (!invoice) return Promise.resolve(null);
      return run('currency', () => writes.currency(invoice, currency));
    },
    issue: async () => {
      if (!invoice) return null;
      issueCommand.current ??= newCommand();
      const command = issueCommand.current;
      const answer = { lost: false };
      const done = await run('issue', async () => {
        const outcome = await writes.issue(invoice, command);
        answer.lost = !outcome.ok && outcome.failure.kind === 'offline';
        return outcome;
      });
      // Only a lost answer keeps the command: anything answered was a decision on it.
      if (!answer.lost) issueCommand.current = null;
      return done;
    },
    labCost: (lineId: string, amount: string | null) => {
      if (!invoice) return Promise.resolve(null);
      return run('labCost', () => writes.labCost(invoice, lineId, amount));
    },
  };
}

export type InvoiceEditor = ReturnType<typeof useInvoiceEditor>;
