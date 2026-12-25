// The payment dialog on the reception device offline (slice A-06-13; spec A-06 criteria 27, 28;
// drawing `A06Pay` offline and `failed`; gap 20): the payment is worked out at the rates as last
// synced (no server preview), the drawer's shortfall from what the device holds (OD-224), and «قبض»
// queues a `pay` or a `deposit`: the invoices or their `issue_invoice` commands, the session held,
// what was due as seen, the provisional receipt number and the rates seen with their values. A
// payment made online whose answer was lost is saved here with its own command id and time
// («حفظ دون اتصال»): the server answers `replayed` when the first one landed. Cash only: a transfer
// and another rate for the payment need the network.
import type { Schemas } from '@shifa/api-client-ts';
import { type Currency, isCurrency, type PaymentResult, type RateTable } from '@shifa/money';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { mintReceipt } from '../../offline/billing-store.ts';
import type { BillingContext } from '../data.ts';
import { queueBilling, useDeviceBilling } from '../device.ts';
import type { Invoice, PaymentRequest, PaymentResult as Saved } from '../invoice-data.ts';
import { devicePrint, deviceReceipt } from './payment.ts';

export type DeviceRefusal = 'no_open_session' | 'offline_cash_only';

export interface DevicePayInput {
  request: PaymentRequest;
  mode: 'pay' | 'deposit';
  currency: Currency;
  due: bigint;
  live: PaymentResult;
  inv: Invoice | null;
  /** This branch's earlier open invoices paid with it, oldest first. */
  together: readonly string[];
  patientId: string;
  table: RateTable;
  credit: { base: bigint; inReceipt: bigint };
}

export function useDevicePay(ctx: BillingContext) {
  const device = useDeviceBilling();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);

  /** The change currencies the drawer cannot cover after the queued moves (codes only). */
  const drawerShort = (
    live: PaymentResult | null,
    tenders: readonly { currency: string; amount: string }[],
  ) => {
    const held = device.local?.drawerCash ?? [];
    if (live === null) return [];
    return live.change.flatMap((c) => {
      const inDrawer = BigInt(held.find((m) => m.currency === c.currency)?.minor ?? '0');
      const handed = tenders
        .filter((t) => t.currency === c.currency)
        .reduce((sum, t) => sum + BigInt(t.amount), 0n);
      return inDrawer + handed < c.minor ? [c.currency] : [];
    });
  };

  const save = async (
    input: DevicePayInput,
  ): Promise<{ ok: true; result: Saved } | { ok: false; code: DeviceRefusal }> => {
    const local = device.local;
    const db = device.offline.db;
    const held = local?.session ?? null;
    if (!local || !db || held?.state !== 'open') return { ok: false, code: 'no_open_session' };
    const r = input.request;
    if (r.tenders.some((t) => t.nonCash === true || t.override !== undefined)) {
      return { ok: false, code: 'offline_cash_only' };
    }
    const number = await mintReceipt(db);
    const id = r.commandId;
    const invoices = [...input.together, ...(input.inv ? [input.inv.id] : [])].flatMap((ref) => {
      const found = local.invoices.find((i) => i.id === ref);
      return found ? [found] : [];
    });
    const rateIds: Partial<Record<Currency, string>> = {};
    for (const t of local.rates.rates) if (t.current) rateIds[t.currency] = t.current.id;
    const made = deviceReceipt({
      id,
      kind: input.mode === 'deposit' ? 'deposit' : 'payment',
      number,
      currency: input.currency,
      base: local.context.base,
      live: input.live,
      invoices,
      patientId: input.patientId,
      branchId: ctx.branchId,
      sessionId: held.id,
      table: input.table,
      rateIds,
      credit: input.credit,
      at: new Date().toISOString(),
    });
    const patient = invoices[0]?.patient ?? { id: input.patientId, displayName: '', fileNumber: 0 };
    const print = devicePrint(made.receipt, invoices, patient, input.due, input.live, {
      clinicName: clinic?.name ?? '',
      branchName: clinic?.branches.find((b) => b.id === ctx.branchId)?.name ?? '',
      timeZone: ctx.timeZone,
      width: ctx.receiptWidth,
      sypDisplay: ctx.sypDisplay,
      rates: local.rates,
      optIn: device.offline.local?.patients.get(patient.id)?.optIn ?? null,
    });
    const tenders = r.tenders.map((t) => ({ currency: t.currency, amount: t.amount }));
    const refs = invoices.map((i) => i.id);
    const payload: Schemas['OfflineCommandPayload'] =
      input.mode === 'deposit'
        ? {
            invoiceRefs: refs,
            ...(refs.length === 0 ? { patientRef: input.patientId } : {}),
            sessionId: held.id,
            tenders,
            provisionalNumber: number,
            ratesSeen: local.ratesSeen,
          }
        : {
            invoiceRefs: refs,
            sessionId: held.id,
            tenders,
            changeCurrencies: r.changeCurrencies.filter(isCurrency),
            ...(r.residue === undefined ? {} : { residue: r.residue }),
            dueSeen: input.due.toString(),
            ...(r.useCredit === undefined ? {} : { useCredit: r.useCredit }),
            provisionalNumber: number,
            ratesSeen: local.ratesSeen,
          };
    await queueBilling(
      device.offline,
      {
        commandId: id,
        deviceTime: r.deviceTime,
        type: input.mode === 'deposit' ? 'deposit' : 'pay',
        payload,
      },
      String(number),
      { invoices: made.invoices, receipt: made.receipt, print },
    );
    return { ok: true, result: { receipt: made.receipt, invoices: made.invoices } };
  };

  return {
    /** The dialog works from the device now. */
    active: device.active,
    /** The device can keep a payment («حفظ دون اتصال»). */
    canKeep: device.local !== null && device.offline.db !== null,
    drawerShort,
    save,
  };
}
