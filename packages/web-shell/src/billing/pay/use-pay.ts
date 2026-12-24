// The payment dialog's state (slice A-06-11a; drawing `A06Pay`; screen contract row «الدفع»): the
// notes typed per currency (minor units from the field's edge, OD-216), a transfer, the change
// currencies and where the residue goes (gaps 15–17), the patient's credit, another rate for this
// payment (criterion 8), the live figures from `@shifa/money` (improvement 8), the server's preview
// (debounced; `drawerShort[]`) and the payment itself. Its `commandId` is kept until the server
// answers, so a retry after a lost answer is the same payment; a new rate while the dialog is open
// (409 `rates_changed`) is asked once (gap 19).
import {
  type Currency,
  convert,
  Decimal,
  dec,
  isCurrency,
  type RateTable,
  toMinor,
} from '@shifa/money';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type BillingContext, billingKey, type RatesNow, reportsKey } from '../data.ts';
import { type BillingFailure, figure } from '../errors.ts';
import { rateTable } from '../format.ts';
import {
  type Invoice,
  invoiceKey,
  invoiceWrites,
  newCommand,
  type PaymentPreview,
  type PaymentRequest,
  type PaymentResult,
  type PaymentTender,
} from '../invoice-data.ts';
import { type DeviceRefusal, useDevicePay } from '../offline/use-device-pay.ts';
import { cashUnits, creditIn, livePayment, wireMinor } from './amounts.ts';
import { dropPayment, keepPayment, pendingKey, pendingPayment } from './pending.ts';

export type ChangeChoice = Currency | 'mix';
export type OverrideReason = 'market_moved' | 'agreed' | 'other';
export interface Override {
  rate: string | null;
  reason: OverrideReason | null;
}

export type PayProblem =
  | { kind: 'ratesChanged' }
  | { kind: 'offline' }
  | { kind: 'overrideBound'; maxPct: string }
  | { kind: 'notPayable' }
  | { kind: 'refused'; code: string }
  /** The device could not keep it (A-06-13): no open drawer held, or not cash. */
  | { kind: 'device'; code: DeviceRefusal };

export function payProblemOf(f: BillingFailure): PayProblem {
  if (f.kind === 'offline') return { kind: 'offline' };
  if (f.code === 'rates_changed') return { kind: 'ratesChanged' };
  if (f.code === 'invoice_not_payable') return { kind: 'notPayable' };
  if (f.reason === 'override_out_of_bound') {
    return { kind: 'overrideBound', maxPct: figure(f, 'maxPct') ?? '' };
  }
  return { kind: 'refused', code: f.reason ?? f.code };
}

/** The change currencies in the cashier's order: «مختلط» gives whole units first, the base last. */
export function changeOrder(choice: ChangeChoice, enabled: readonly Currency[], base: Currency) {
  if (choice !== 'mix') return [choice];
  return [...enabled.filter((c) => c !== base), base];
}

export interface PayTarget {
  /** Null for a deposit with no invoice: the patient's credit (gap 27, A-06-11b). */
  inv: Invoice | null;
  /** With no invoice: whose credit the deposit becomes. */
  patientId?: string;
  /** This branch's earlier open invoices, oldest first, paid together (gap 28; OD-218). */
  together: readonly { id: string; balance: { currency: string; minor: string } }[];
  mode: 'pay' | 'deposit';
}

export function usePay(tenantId: string, ctx: BillingContext, now: RatesNow, target: PayTarget) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const writes = invoiceWrites(shell.api);
  const device = useDevicePay(ctx);
  const { inv, together, mode } = target;
  const invIds = inv === null ? [] : [inv.id];
  const enabled = ctx.enabled.filter(isCurrency);
  const base = ctx.base;
  const [amounts, setAmounts] = useState<Partial<Record<Currency, bigint>>>({});
  const [transfer, setTransfer] = useState<{ minor: bigint | null; reference: string }>({
    minor: null,
    reference: '',
  });
  // Change in the invoice's own currency first, as the spec's worked example gives it.
  const [change, setChange] = useState<ChangeChoice>(
    inv !== null && isCurrency(inv.currency) && enabled.includes(inv.currency)
      ? inv.currency
      : base,
  );
  const [residue, setResidue] = useState<'rounding' | 'credit'>('rounding');
  const [useCredit, setUseCredit] = useState(false);
  const [overrides, setOverrides] = useState<Partial<Record<Currency, Override>>>({});
  const [preview, setPreview] = useState<PaymentPreview | null>(null);
  const keptKey = pendingKey(tenantId, mode, [
    ...together.map((o) => o.id),
    ...(inv === null ? [`patient:${target.patientId ?? ''}`] : invIds),
  ]);
  // A dialog reopened over a payment whose answer was lost says so at once.
  const [problem, setProblem] = useState<PayProblem | null>(() =>
    pendingPayment(keptKey) === undefined ? null : { kind: 'offline' },
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<PaymentResult | null>(null);

  const table: RateTable = useMemo(() => {
    const t = rateTable(now);
    const rates = { ...t.rates };
    for (const [c, o] of Object.entries(overrides)) {
      const pair = rates[c as Currency];
      if (o.rate !== null && pair !== undefined)
        rates[c as Currency] = { ...pair, receive: o.rate };
    }
    return { base: t.base, rates };
  }, [now, overrides]);

  // The receipt is worked out in the oldest invoice's currency (OD-201).
  const ids = [...together.map((o) => o.id), ...invIds];
  const first = together[0]?.balance.currency;
  const currency = first !== undefined && isCurrency(first) ? first : (inv?.currency ?? base);
  const own = mode === 'deposit' || inv === null ? 0n : wireMinor(inv.totals.balance.minor);
  const earlier = together.reduce((sum, o) => {
    const c = o.balance.currency;
    if (!isCurrency(c)) return sum;
    try {
      return sum + toMinor(convert(table, c, currency, dec(wireMinor(o.balance.minor)), SIDES));
    } catch {
      return sum;
    }
  }, 0n);
  let due = earlier;
  try {
    if (own > 0n && inv !== null) {
      due += toMinor(convert(table, inv.currency, currency, dec(own), SIDES));
    }
  } catch {
    due += own;
  }

  const creditBase = wireMinor(inv?.patientCredit?.minor ?? '0');
  const creditAll = creditIn(table, currency, creditBase) ?? 0n;
  // The credit is sent in base minor units. Part of it is taken down to a whole base minor unit,
  // so the server's conversion back never comes above what is due (`credit_over_due`; review B1);
  // what that leaves owed shows in the remainder, as the server will count it.
  const spend = useCredit && mode === 'pay' && creditBase > 0n;
  const creditSent = !spend
    ? 0n
    : creditAll <= due
      ? creditBase
      : BigInt(
          convert(table, currency, base, dec(due), SIDES)
            .toDecimalPlaces(0, Decimal.ROUND_FLOOR)
            .toFixed(0),
        );
  const creditUsed =
    creditSent === 0n
      ? 0n
      : creditSent === creditBase
        ? creditAll
        : (creditIn(table, currency, creditSent) ?? 0n);

  const tenders: PaymentTender[] = [];
  for (const c of enabled) {
    const minor = amounts[c];
    if (minor === undefined || minor <= 0n) continue;
    const o = overrides[c];
    tenders.push({
      currency: c,
      amount: minor.toString(),
      ...(typeof o?.rate === 'string' && o.reason !== null
        ? { override: { rate: o.rate, reasonCode: o.reason } }
        : {}),
    });
  }
  if (transfer.minor !== null && transfer.minor > 0n) {
    tenders.push({
      currency: 'SYP',
      amount: transfer.minor.toString(),
      nonCash: true,
      ...(transfer.reference.trim() === '' ? {} : { reference: transfer.reference.trim() }),
    });
  }
  const changeCurrencies = mode === 'deposit' ? [] : changeOrder(change, enabled, base);

  const live = livePayment({
    invoiceCurrency: currency,
    due,
    credit: creditUsed,
    tenders: tenders.map((t) => ({ currency: t.currency, minor: BigInt(t.amount) })),
    table,
    enabled,
    units: cashUnits(ctx),
    change: changeCurrencies,
    residue: mode === 'deposit' ? 'credit' : residue,
  });

  const body = {
    kind: mode === 'deposit' ? ('deposit' as const) : ('payment' as const),
    invoiceIds: ids,
    tenders,
    changeCurrencies,
    residue: mode === 'deposit' ? ('credit' as const) : residue,
    ...(creditSent > 0n ? { useCredit: creditSent.toString() } : {}),
    ...(inv === null && target.patientId !== undefined ? { patientId: target.patientId } : {}),
  };
  const bodyKey = JSON.stringify(body);

  // The server's figures, a moment after the cashier stops typing.
  useEffect(() => {
    // Offline on the device there is no preview: the device's own figures stand (A-06-13).
    if (device.active || saved !== null || (tenders.length === 0 && creditSent === 0n)) {
      setPreview(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      void writes.preview(body).then((outcome) => {
        if (live) setPreview(outcome.ok ? outcome.data : null);
      });
    }, PREVIEW_WAIT_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // The body's text is the dependency: a new object each render is not a change.
  }, [bodyKey, saved, device.active]);

  const ratesSeen = now.rates.flatMap((r) => (r.current === null ? [] : [r.current.id]));

  /**
   * The device's figures for a request: a kept one is worked out from what it sent, never from
   * the fields as they are now (security review 3), so the receipt, the print and the local
   * invoice say what the server will record.
   */
  const figuresOf = (request: PaymentRequest) => {
    const rates = { ...rateTable(now).rates };
    for (const tender of request.tenders) {
      const pair = isCurrency(tender.currency) ? rates[tender.currency] : undefined;
      if (tender.override !== undefined && pair !== undefined && isCurrency(tender.currency)) {
        rates[tender.currency] = { ...pair, receive: tender.override.rate };
      }
    }
    const t: RateTable = { base: table.base, rates };
    const sentCredit = request.useCredit === undefined ? 0n : BigInt(request.useCredit);
    const inReceipt =
      sentCredit === 0n
        ? 0n
        : sentCredit === creditBase
          ? creditAll
          : (creditIn(t, currency, sentCredit) ?? 0n);
    const figures = livePayment({
      invoiceCurrency: currency,
      due,
      credit: inReceipt,
      tenders: request.tenders.flatMap((x) =>
        isCurrency(x.currency) ? [{ currency: x.currency, minor: BigInt(x.amount) }] : [],
      ),
      table: t,
      enabled,
      units: cashUnits(ctx),
      change: request.changeCurrencies.filter(isCurrency),
      residue: request.residue ?? 'rounding',
    });
    return { figures, table: t, credit: { base: sentCredit, inReceipt } };
  };

  /** Kept on the device: a new payment offline, or one whose online answer was lost. */
  const keep = async (request: PaymentRequest) => {
    const { figures, table: rates, credit } = figuresOf(request);
    if (figures === null) return;
    setBusy(true);
    const outcome = await device.save({
      request,
      mode,
      currency,
      due,
      live: figures,
      inv,
      together: together.map((o) => o.id),
      patientId: inv?.patient.id ?? target.patientId ?? '',
      table: rates,
      credit,
    });
    setBusy(false);
    if (!outcome.ok) {
      setProblem({ kind: 'device', code: outcome.code });
      return;
    }
    dropPayment(keptKey);
    setProblem(null);
    setSaved(outcome.result);
  };

  const pay = async () => {
    if (device.active) {
      // A payment whose online answer was lost is kept as it was sent, with the same command,
      // never as a second one (review B1).
      await keep(pendingPayment(keptKey) ?? { ...newCommand(), ...body, ratesSeen });
      return;
    }
    // A payment whose answer was lost goes again as it was sent, whatever the fields say now,
    // with the same command: the server finds it or records it once (security review B1, N1).
    const request: PaymentRequest = pendingPayment(keptKey) ?? {
      ...newCommand(),
      ...body,
      ratesSeen,
    };
    setBusy(true);
    const outcome = await writes.pay(request);
    setBusy(false);
    if (outcome.ok) {
      dropPayment(keptKey);
      setProblem(null);
      for (const fresh of outcome.data.invoices) {
        queryClient.setQueryData(invoiceKey(tenantId, fresh.id), fresh);
      }
      void queryClient.invalidateQueries({ queryKey: billingKey(tenantId) });
      void queryClient.invalidateQueries({ queryKey: reportsKey(tenantId) });
      setSaved(outcome.data);
      return;
    }
    // Only a lost answer keeps the request: the retry is the same payment. The payment may have
    // been recorded, so the invoice is read again for when the dialog is reopened.
    if (outcome.failure.kind === 'offline') {
      keepPayment(keptKey, request);
      for (const id of ids)
        void queryClient.invalidateQueries({ queryKey: invoiceKey(tenantId, id) });
    } else dropPayment(keptKey);
    const next = payProblemOf(outcome.failure);
    if (next.kind === 'ratesChanged') {
      await queryClient.invalidateQueries({ queryKey: [...billingKey(tenantId), 'rates'] });
    }
    setProblem(next);
  };

  const nothing = tenders.length === 0 && creditSent === 0n;
  const transferNoRef = transfer.minor !== null && transfer.reference.trim() === '';
  const overrideNoReason = Object.values(overrides).some(
    (o) => o.rate !== null && o.reason === null,
  );
  return {
    currency,
    due,
    enabled,
    base,
    table,
    amounts,
    setAmount: (c: Currency, minor: bigint | null) => {
      setAmounts((a) => ({ ...a, [c]: minor ?? undefined }));
    },
    transfer,
    setTransfer,
    change,
    setChange,
    residue,
    setResidue,
    useCredit,
    setUseCredit,
    creditAll,
    creditUsed,
    overrides,
    setOverride: (c: Currency, o: Override | null) => {
      setOverrides((all) => {
        const next = Object.fromEntries(
          Object.entries(all).filter(([key]) => key !== c),
        ) as Partial<Record<Currency, Override>>;
        if (o !== null) next[c] = o;
        return next;
      });
    },
    live,
    preview,
    /** Change currencies the drawer cannot cover: the server's, or the device's offline. */
    drawerShort: device.active ? device.drawerShort(live, tenders) : (preview?.drawerShort ?? []),
    /** Offline on the device: the rates as last synced, no preview. */
    onDevice: device.active,
    /** A lost answer can be kept on the device with the same command (gap 20). */
    canKeep: device.canKeep && pendingPayment(keptKey) !== undefined,
    keepOnDevice: () => {
      const kept = pendingPayment(keptKey);
      return kept === undefined ? Promise.resolve() : keep(kept);
    },
    problem,
    busy,
    saved,
    canPay: !nothing && !busy && !transferNoRef && !overrideNoReason,
    transferNoRef,
    pay,
  };
}

const SIDES = { from: 'receive', to: 'receive' } as const;
const PREVIEW_WAIT_MS = 400;

export type PayState = ReturnType<typeof usePay>;
