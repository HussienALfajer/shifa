// A refund on the reception device offline (slice A-06-13; spec A-06 criteria 20, 27): cash from
// the session the device holds, or to the patient's credit, queued as a `refund` naming the
// invoice (or its `issue_invoice` command). No preview offline: the lines start at what was paid
// in the invoice's currency (the cap as the device knows it); the server reads the true cap at sync
// and refuses a refund above it (`refund_exceeds_paid`, «بعد المزامنة»). The receipt is shown and
// printed from the device («إيصال مؤقت 7»).
import type { Schemas } from '@shifa/api-client-ts';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { mintReceipt } from '../../offline/billing-store.ts';
import type { RefundReasonCode, RefundResult } from '../account-data.ts';
import { queueBilling, useDeviceBilling } from '../device.ts';
import type { Invoice } from '../invoice-data.ts';
import { devicePrint } from './payment.ts';

type Money = Schemas['Money'];
type ReceiptLine = Schemas['ReceiptLine'];

const money = (currency: string, minor: bigint): Money => ({
  currency: currency as Money['currency'],
  minor: minor.toString(),
});

export interface DeviceRefundInput {
  commandId: string;
  deviceTime: string;
  inv: Invoice;
  reason: RefundReasonCode;
  to: 'cash' | 'credit';
  /** Cash lines per currency, minor units. */
  lines: readonly { currency: string; amount: string }[];
}

export function useDeviceRefund() {
  const device = useDeviceBilling();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);

  const save = async (
    input: DeviceRefundInput,
  ): Promise<{ ok: true; result: RefundResult } | { ok: false; code: string; amount?: Money }> => {
    const local = device.local;
    const db = device.offline.db;
    if (!local || !db) return { ok: false, code: 'no_open_session' };
    const held = local.session;
    if (input.to === 'cash' && held?.state !== 'open') {
      return { ok: false, code: 'no_open_session' };
    }
    const { inv } = input;
    const base = local.context.base;
    const total = input.lines.reduce((sum, l) => sum + BigInt(l.amount), 0n);
    const back = input.to === 'cash' ? total : BigInt(inv.totals.paid.minor);
    // The cap as the device knows it: never more cash out than the invoice holds (review B2).
    if (input.to === 'cash' && total > BigInt(inv.totals.paid.minor)) {
      return { ok: false, code: 'refund_exceeds_paid', amount: inv.totals.paid };
    }
    const number = await mintReceipt(db);
    const at = new Date().toISOString();
    const out: ReceiptLine[] =
      input.to === 'cash'
        ? input.lines.map((l) => ({
            direction: 'out',
            currency: l.currency as ReceiptLine['currency'],
            amount: money(l.currency, BigInt(l.amount)),
            rateId: null,
            override: null,
            rate: '1',
            rateKind: 'give',
            invoiceEquivalent: money(inv.currency, BigInt(l.amount)),
            baseEquivalent: money(base, 0n),
            how: null,
            nonCash: false,
            reference: null,
            credit: false,
          }))
        : [];
    const paid = BigInt(inv.totals.paid.minor) - back;
    const balance = BigInt(inv.totals.balance.minor) + back;
    const invoice: Invoice = {
      ...inv,
      state: paid <= 0n ? 'issued' : 'partly_paid',
      totals: {
        ...inv.totals,
        paid: money(inv.currency, paid),
        balance: money(inv.currency, balance),
      },
      payments: [
        ...inv.payments,
        {
          receiptId: input.commandId,
          number: null,
          at,
          amount: money(inv.currency, back),
          kind: 'refund',
        },
      ],
    };
    const receipt: Schemas['Receipt'] = {
      id: input.commandId,
      number: null,
      provisionalNumber: number,
      kind: 'refund',
      invoiceIds: [inv.id],
      patientId: inv.patient.id,
      branchId: inv.branchId,
      sessionId: input.to === 'cash' ? (held?.id ?? null) : null,
      cashierName: null,
      at,
      currency: inv.currency,
      lines: out,
      rounding: null,
      toCredit: input.to === 'credit' ? money(base, 0n) : null,
      allocations: [],
      offline: true,
      copy: false,
      reasonCode: input.reason,
      refundsReceiptId: null,
    };
    const print = devicePrint(receipt, [invoice], inv.patient, back, null, {
      clinicName: clinic?.name ?? '',
      branchName: clinic?.branches.find((b) => b.id === inv.branchId)?.name ?? '',
      timeZone: local.context.timeZone,
      width: local.context.receiptWidth,
      sypDisplay: local.context.sypDisplay,
      rates: local.rates,
      optIn: device.offline.local?.patients.get(inv.patient.id)?.optIn ?? null,
    });
    await queueBilling(
      device.offline,
      {
        commandId: input.commandId,
        deviceTime: input.deviceTime,
        type: 'refund',
        payload: {
          invoiceRef: inv.id,
          reasonCode: input.reason,
          refundTo: input.to,
          ...(input.to === 'cash' && held
            ? {
                sessionId: held.id,
                refundLines: input.lines.map((l) => ({
                  currency: l.currency as ReceiptLine['currency'],
                  amount: l.amount,
                })),
              }
            : {}),
          provisionalNumber: number,
          ratesSeen: local.ratesSeen,
        },
      },
      String(number),
      { invoices: [invoice], receipt, print },
    );
    return { ok: true, result: { receipt, invoice } };
  };

  return { active: device.active, save };
}
