// The invoice drawer's writes on the reception device offline (slice A-06-13; drawing
// `A06Invoice` offline): the same interface as the server's editor (`../invoice/use-editor.ts`),
// so the drawer draws one invoice either way. Each edit reprices the draft on the device; the
// clinic's discount limit is checked as the server checks it (criterion 12; above it without the
// key, or without a reason, nothing is issued); «إصدار» mints the provisional number and queues the
// `issue_invoice` with the invoice as issued. A lab cost needs the network.

import type { Currency } from '@shifa/money';
import { useState } from 'react';
import { mintInvoice } from '../../offline/billing-store.ts';
import { queueBilling, useDeviceBilling } from '../device.ts';
import type { DraftChange, InvoiceEditor, Problem } from '../invoice/use-editor.ts';
import type { Invoice } from '../invoice-data.ts';
import { DiscountError, issuedOf, issuePayload, NoRateError, priced, shareOf } from './invoice.ts';

export function useDeviceEditor(
  initial: Invoice | null,
  opts: { aboveLimit: boolean },
): InvoiceEditor & { draft: Invoice | null } {
  const device = useDeviceBilling();
  const [draft, setDraft] = useState<Invoice | null>(initial);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const edit = (change: DraftChange & { currency?: Currency }): Promise<Invoice | null> => {
    const local = device.local;
    if (!draft || !local) return Promise.resolve(null);
    try {
      const next = priced(
        draft,
        {
          ...(change.lines === undefined ? {} : { lines: change.lines }),
          ...(change.discount === undefined ? {} : { discount: change.discount }),
          ...(change.reasonCode === undefined ? {} : { reasonCode: change.reasonCode }),
          ...(change.currency === undefined ? {} : { currency: change.currency }),
        },
        local,
      );
      setDraft(next);
      setProblem(null);
      return Promise.resolve(next);
    } catch (err) {
      if (err instanceof NoRateError) setProblem({ kind: 'noRate' });
      // Drawn as the server's own refusal of it (400 `discount_value`).
      else if (err instanceof DiscountError) {
        setProblem({ kind: 'discountTooLarge', atField: change.discount !== undefined });
      } else throw err;
      return Promise.resolve(null);
    }
  };

  const issue = async (): Promise<Invoice | null> => {
    const local = device.local;
    const db = device.offline.db;
    if (!draft || !local || !db) return null;
    if (draft.lines.length === 0) {
      setProblem({ kind: 'empty' });
      return null;
    }
    const limit = local.context.discountLimitPct;
    const above = Number(shareOf(draft, local)) > Number(limit);
    if (above && !opts.aboveLimit) {
      setProblem({ kind: 'aboveLimit', limitPct: limit });
      return null;
    }
    if (above && draft.discountReasonCode === null) {
      setProblem({ kind: 'reasonRequired' });
      return null;
    }
    setBusy('issue');
    try {
      const number = await mintInvoice(db);
      const commandId = crypto.randomUUID();
      const issued = issuedOf(draft, commandId, number, new Date().toISOString());
      await queueBilling(
        device.offline,
        { commandId, type: 'issue_invoice', payload: issuePayload(draft, number, local.ratesSeen) },
        String(number),
        { invoices: [issued], receipt: null },
      );
      setProblem(null);
      return issued;
    } finally {
      setBusy(null);
    }
  };

  return {
    draft,
    problem,
    busy,
    clearProblem: () => {
      setProblem(null);
    },
    save: (change: DraftChange) => edit(change),
    currency: (currency) => edit({ currency: currency }),
    issue,
    labCost: () => {
      setProblem({ kind: 'offline' });
      return Promise.resolve(null);
    },
  };
}
