// The refund dialog's state (slice A-06-11b; drawing `A06Plan` states `refundFull`, `refundPart`,
// `refundCredit`, `refundDrawer`; criteria 20, 44; gaps 22–24): the reason, cash or credit, the
// lines per currency (minor units from the field's edge, OD-216), the server's preview (the cap,
// the lines at give rates, the total, `drawerShort[]` and the SYP offer), filled into the fields
// until the cashier changes one, and the refund itself. Its request is kept until the server
// answers, so a retry after a lost answer is the same refund with the same `commandId`.
import { type Currency, isCurrency } from '@shifa/money';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import {
  accountWrites,
  type RefundPreview,
  type RefundReasonCode,
  type RefundRequest,
  type RefundResult,
  settleInvoices,
} from '../account-data.ts';
import { type AccountProblem, accountProblemOf } from '../account-problem.tsx';
import { type Invoice, newCommand } from '../invoice-data.ts';
import { wireMinor } from '../pay/amounts.ts';

export type RefundTo = 'cash' | 'credit';
type Lines = Partial<Record<Currency, bigint | null>>;

const PREVIEW_WAIT_MS = 300;

export function useRefund(
  tenantId: string,
  inv: Invoice,
  opts: { allowed: boolean; to: RefundTo },
) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const writes = accountWrites(shell.api);
  const [reason, setReason] = useState<RefundReasonCode>('not_provided');
  const [to, setTo] = useState<RefundTo>(opts.to);
  const [lines, setLines] = useState<Lines>({});
  const [touched, setTouched] = useState(false);
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  const [problem, setProblem] = useState<AccountProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<RefundResult | null>(null);
  const kept = useRef<RefundRequest | null>(null);

  const sent = Object.entries(lines).flatMap(([currency, minor]) =>
    isCurrency(currency) && typeof minor === 'bigint' && minor > 0n
      ? [{ currency, amount: minor.toString() }]
      : [],
  );
  const body = {
    invoiceId: inv.id,
    to,
    ...(to === 'cash' && touched ? { lines: sent } : {}),
  };
  const bodyKey = JSON.stringify(body);

  useEffect(() => {
    if (!opts.allowed || saved !== null) return;
    if (to === 'cash' && touched && sent.length === 0) {
      setPreview(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      void writes.refundPreview(body).then((outcome) => {
        if (!live) return;
        if (!outcome.ok) {
          setPreview(null);
          return;
        }
        setPreview(outcome.data);
        // The cap in the tender currencies fills the fields until the cashier changes one.
        if (!touched && outcome.data.to === 'cash') {
          setLines(
            Object.fromEntries(
              outcome.data.lines.map((l) => [l.currency, wireMinor(l.amount.minor)]),
            ),
          );
        }
      });
    }, PREVIEW_WAIT_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // The body's text is the dependency: a new object each render is not a change.
  }, [bodyKey, saved, opts.allowed]);

  const refund = async () => {
    const request: RefundRequest = kept.current ?? {
      ...newCommand(),
      ...body,
      ...(to === 'cash' && !touched && sent.length > 0 ? { lines: sent } : {}),
      reasonCode: reason,
    };
    setBusy(true);
    const outcome = await writes.refund(request);
    setBusy(false);
    if (outcome.ok) {
      kept.current = null;
      setProblem(null);
      settleInvoices(
        queryClient,
        tenantId,
        outcome.data.invoice === null ? [] : [outcome.data.invoice],
      );
      setSaved(outcome.data);
      return outcome.data;
    }
    kept.current = outcome.failure.kind === 'offline' ? request : null;
    setProblem(accountProblemOf(outcome.failure));
    return null;
  };

  return {
    reason,
    setReason,
    to,
    setTo: (next: RefundTo) => {
      setTo(next);
      setTouched(false);
      setLines({});
      setPreview(null);
    },
    lines,
    setLine: (currency: Currency, minor: bigint | null) => {
      setTouched(true);
      setLines((all) => ({ ...all, [currency]: minor }));
    },
    /** «كله بالليرة» (gap 24): the whole refund in SYP at the give rate. */
    takeSyp: () => {
      if (preview?.sypOffer === undefined || preview.sypOffer === null) return;
      setTouched(true);
      setLines({ SYP: wireMinor(preview.sypOffer.minor) });
    },
    preview,
    problem,
    busy,
    saved,
    lost: problem?.kind === 'offline',
    canRefund:
      opts.allowed && !busy && (to === 'credit' || sent.length > 0 || kept.current !== null),
    refund,
  };
}

export type RefundState = ReturnType<typeof useRefund>;
