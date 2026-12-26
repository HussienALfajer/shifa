// The refund dialog's state (slice A-06-11b; drawing `A06Plan` states `refundFull`, `refundPart`,
// `refundCredit`, `refundDrawer`; criteria 20, 44; gaps 22–24): the reason, cash or credit, the
// lines per currency (minor units from the field's edge, OD-216), the server's preview (the cap,
// the lines at give rates, the total, `drawerShort[]` and the SYP offer), filled into the fields
// until the cashier changes one, and the refund itself. Untouched lines are not sent: the server
// then gives back all that is left (explicit lines are a part refund, review B1). Its request is
// kept outside the dialog until the server answers (`pay/pending.ts`), so a retry after a lost
// answer, even from a reopened dialog, is the same refund with the same `commandId`; while it is
// kept the fields are locked, since the retry sends what was kept.
import { type Currency, isCurrency } from '@shifa/money';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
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
import { type Invoice, invoiceKey, newCommand } from '../invoice-data.ts';
import { useDeviceRefund } from '../offline/use-device-refund.ts';
import { wireMinor } from '../pay/amounts.ts';
import { dropRefund, keepRefund, pendingKey, pendingRefund } from '../pay/pending.ts';

export type RefundTo = 'cash' | 'credit';
type Lines = Partial<Record<Currency, bigint | null>>;

const PREVIEW_WAIT_MS = 300;

export function useRefund(
  tenantId: string,
  inv: Invoice,
  opts: {
    allowed: boolean;
    to: RefundTo;
    /**
     * «استرداد الزيادة» after sync (A-06-13, gap 37): the patient's credit given back in cash
     * (the `patientId` target), the invoice only names the patient. `excess`: what the row is
     * about, base minor units in whole cash units. The fields start with it, not with the whole
     * credit; the cashier may raise it (audit BIL-10).
     */
    fromCredit?: { excess: bigint | null } | undefined;
  },
) {
  const fromCredit = opts.fromCredit !== undefined;
  const excess = opts.fromCredit?.excess ?? null;
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const writes = accountWrites(shell.api);
  // Offline on the reception device (A-06-13): no preview; the refund is queued with the device's
  // receipt, the lines start at what was paid in the invoice's currency.
  const device = useDeviceRefund();
  const keptKey = pendingKey(
    tenantId,
    'refund',
    fromCredit ? ['credit', inv.patient.id] : [inv.id],
  );
  const [kept, setKept] = useState<RefundRequest | null>(() => pendingRefund(keptKey) ?? null);
  // An excess was paid by mistake: «خدمة لم تُقدَّم» would be untrue of it.
  const [reason, setReason] = useState<RefundReasonCode>(
    kept?.reasonCode ?? (fromCredit ? 'other' : 'not_provided'),
  );
  const [to, setTo] = useState<RefundTo>(fromCredit ? 'cash' : (kept?.to ?? opts.to));
  const [lines, setLines] = useState<Lines>({});
  const [touched, setTouched] = useState(false);
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  // A reopened dialog over a kept refund says at once that its answer was lost.
  const [problem, setProblem] = useState<AccountProblem | null>(() =>
    kept === null ? null : { kind: 'offline', amount: null },
  );
  // A refusal of the preview (no open drawer for cash, a past day): the reason, not a dead end.
  const [previewProblem, setPreviewProblem] = useState<AccountProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<RefundResult | null>(null);
  // What the untouched lines give back, in base minor units: the whole, by the server's preview.
  const [whole, setWhole] = useState<bigint | null>(null);
  // «كله بالليرة» of the whole gives it all back, but less than a cash unit may stay on the invoice.
  const [allSyp, setAllSyp] = useState(false);

  const sent = Object.entries(lines).flatMap(([currency, minor]) =>
    isCurrency(currency) && typeof minor === 'bigint' && minor > 0n
      ? [{ currency, amount: minor.toString() }]
      : [],
  );
  const body = {
    ...(fromCredit ? { patientId: inv.patient.id } : { invoiceId: inv.id }),
    to,
    ...(to === 'cash' && touched ? { lines: sent } : {}),
  };
  const bodyKey = JSON.stringify(body);

  useEffect(() => {
    if (!opts.allowed || saved !== null) return;
    if (device.active && !fromCredit) {
      setPreview(null);
      setPreviewProblem(null);
      if (!touched && to === 'cash') setLines({ [inv.currency]: wireMinor(inv.totals.paid.minor) });
      return;
    }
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
          setPreviewProblem(
            outcome.failure.kind === 'refused' ? accountProblemOf(outcome.failure) : null,
          );
          return;
        }
        setPreviewProblem(null);
        const { base } = outcome.data.cap;
        if (!touched && excess !== null && excess < wireMinor(base.minor)) {
          // The excess is a part of the credit: an explicit line, previewed again as such.
          setTouched(true);
          setLines({ [base.currency]: excess > 0n ? excess : null });
          return;
        }
        setPreview(outcome.data);
        // The cap in the tender currencies fills the fields until the cashier changes one.
        if (!touched && outcome.data.to === 'cash') {
          setWhole(wireMinor(outcome.data.total.minor));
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
  }, [bodyKey, saved, opts.allowed, device.active]);

  const refundOnDevice = async () => {
    const c = newCommand();
    setBusy(true);
    const outcome = await device.save({
      commandId: c.commandId,
      deviceTime: c.deviceTime,
      inv,
      reason,
      to,
      lines: sent,
    });
    setBusy(false);
    if (!outcome.ok) {
      setProblem({ kind: outcome.code, amount: outcome.amount ?? null });
      return null;
    }
    setProblem(null);
    settleInvoices(
      queryClient,
      tenantId,
      [outcome.result.invoice].flatMap((i) => i ?? []),
    );
    setSaved(outcome.result);
    return outcome.result;
  };

  const refund = async () => {
    if (device.active && !fromCredit && kept === null) return refundOnDevice();
    const request: RefundRequest = kept ?? { ...newCommand(), ...body, reasonCode: reason };
    setBusy(true);
    const outcome = await writes.refund(request);
    setBusy(false);
    if (outcome.ok) {
      dropRefund(keptKey);
      setKept(null);
      setProblem(null);
      settleInvoices(
        queryClient,
        tenantId,
        outcome.data.invoice === null ? [] : [outcome.data.invoice],
      );
      setSaved(outcome.data);
      return outcome.data;
    }
    // Only a lost answer keeps the request. The refund may have been recorded, so the invoice is
    // read again.
    if (outcome.failure.kind === 'offline') {
      keepRefund(keptKey, request);
      setKept(request);
      void queryClient.invalidateQueries({ queryKey: invoiceKey(tenantId, inv.id) });
    } else {
      dropRefund(keptKey);
      setKept(null);
    }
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
      setAllSyp(false);
      setLines({});
      setPreview(null);
    },
    lines,
    setLine: (currency: Currency, minor: bigint | null) => {
      setTouched(true);
      setAllSyp(false);
      setLines((all) => ({ ...all, [currency]: minor }));
    },
    /** «كله بالليرة» (gap 24): the previewed refund, whole or a part, in SYP at the give rate. */
    takeSyp: () => {
      if (preview?.sypOffer === undefined || preview.sypOffer === null) return;
      setTouched(true);
      setAllSyp(whole !== null && wireMinor(preview.total.minor) >= whole);
      setLines({ SYP: wireMinor(preview.sypOffer.minor) });
    },
    preview,
    problem: problem ?? previewProblem,
    /** A kept refund: the retry sends it as it was, so nothing may change. */
    locked: kept !== null,
    busy,
    saved,
    /**
     * All that was paid went back because the service was not given: the invoice still stands, and
     * what it asks for is owed again until it is voided.
     */
    stands:
      saved?.receipt.reasonCode === 'not_provided' &&
      saved.invoice !== null &&
      saved.invoice.state !== 'voided' &&
      (allSyp || saved.invoice.totals.paid.minor === '0'),
    lost: problem?.kind === 'offline',
    canRefund:
      opts.allowed &&
      !busy &&
      (kept !== null ||
        ((preview !== null || (device.active && !fromCredit)) &&
          (to === 'credit' || sent.length > 0))),
    refund,
  };
}

export type RefundState = ReturnType<typeof useRefund>;
