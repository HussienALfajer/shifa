// Slice A-06-13 checkpoint 1 (spec A-06 criteria 27, 28; "Data and privacy"; screen contract rows
// "Keep today's billing on the device" and "Changes since"): the device store keeps the snapshot's
// billing block beside A-05's today, applies billing changes in commit order, mints the provisional
// invoice and receipt numbers after the server's counters and its own, and is trimmed with the rest
// at sign-out. The local billing view is the stored billing with the outbox on top: an invoice
// issued here is «فاتورة مؤقتة 12» in «بانتظار الدفع اليوم»; a payment moves its invoice and what
// the drawer holds (for the change warning only).
import 'fake-indexeddb/auto';
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, describe, expect, it } from 'vitest';
import { mintInvoice, mintReceipt, readBilling } from '../src/offline/billing-store.ts';
import { localBilling } from '../src/offline/local-billing.ts';
import {
  applyChanges,
  deleteStore,
  enqueue,
  type OfflineDb,
  openStore,
  pendingCommands,
  putSnapshot,
  trimToOutbox,
} from '../src/offline/store.ts';
import { invoice, paid } from './a06-invoice-support.ts';
import { receiptPrint } from './a06-print-support.ts';
import { at, ID, NOW, rate, ratesNow, tile } from './a06-support.ts';
import {
  DATE,
  INVOICE_ID,
  KEY,
  offlineBilling,
  offlineSnapshot,
  SESSION_ID,
} from './a06o-support.ts';

let db: OfflineDb | undefined;

afterEach(async () => {
  db?.close();
  db = undefined;
  await deleteStore(KEY);
});

async function stored() {
  db = await openStore(KEY);
  await putSnapshot(db, offlineSnapshot());
  return db;
}

const changes = (list: Schemas['OfflineChange'][]) => ({
  cursor: `${DATE}.b.12`,
  now: NOW,
  changes: list,
  more: false,
});

const command = (
  type: Schemas['OfflineCommandType'],
  payload: Schemas['OfflineCommandPayload'],
) => ({
  commandId: crypto.randomUUID(),
  type,
  payload,
  deviceTime: NOW,
});

describe('the billing block on the device', () => {
  it('keeps the snapshot’s billing: rates as synced, prices, drawer, open invoices, counters', async () => {
    const held = await readBilling(await stored());
    expect(held?.rates.syncedAt).toBe(at('10:28'));
    expect(held?.services.map((s) => s.name)).toEqual(['معاينة', 'تصوير شعاعي']);
    expect(held?.session?.id).toBe(SESSION_ID);
    expect(held?.drawerCash).toEqual(offlineBilling().drawerCash);
    expect(held?.invoices.map((i) => i.number)).toEqual(['2026-000184']);
    expect(held?.counters).toEqual({ nextInvoice: 12, nextReceipt: 7 });
  });

  it('holds no billing for a member without it (a snapshot whose block is null)', async () => {
    db = await openStore(KEY);
    await putSnapshot(db, offlineSnapshot({ billing: null }));
    expect(await readBilling(db)).toBeNull();
  });

  it('applies billing changes in commit order: invoice, rate, service, session', async () => {
    const store = await stored();
    const later = rate(5, { receive: '146.00', give: '145.20', effectiveAt: at('10:50') });
    await applyChanges(
      store,
      changes([
        {
          entity: 'invoice',
          id: INVOICE_ID,
          op: 'upsert',
          data: invoice({ state: 'paid', version: 9 }),
        },
        {
          entity: 'rate',
          id: offlineBilling().rates.branchId,
          op: 'upsert',
          data: { ...ratesNow({ rates: [tile(later)] }), syncedAt: at('10:51') },
        },
        { entity: 'service', id: ID(54), op: 'delete', data: null },
        { entity: 'session', id: SESSION_ID, op: 'delete', data: null },
      ] as Schemas['OfflineChange'][]),
    );
    const held = await readBilling(store);
    expect(held?.invoices[0]?.state).toBe('paid');
    expect(held?.rates.syncedAt).toBe(at('10:51'));
    expect(held?.rates.rates[0]?.current?.receive).toBe('146.00');
    expect(held?.services.map((s) => s.name)).toEqual(['معاينة']);
    expect(held?.session).toBeNull();
  });

  it('deletes an invoice a change removes', async () => {
    const store = await stored();
    await applyChanges(
      store,
      changes([{ entity: 'invoice', id: INVOICE_ID, op: 'delete', data: null }]),
    );
    expect((await readBilling(store))?.invoices).toEqual([]);
  });

  it('mints provisional numbers after the server’s counters and its own, kept as minted', async () => {
    const store = await stored();
    expect(await mintInvoice(store)).toBe(12);
    expect(await mintInvoice(store)).toBe(13);
    expect(await mintReceipt(store)).toBe(7);
    // A fresh snapshot of the same day with older counters never hands out a number twice.
    await putSnapshot(store, offlineSnapshot());
    expect(await mintInvoice(store)).toBe(14);
    expect(await mintReceipt(store)).toBe(8);
  });

  it('keeps nothing of the billing once trimmed for a sign-out with pending commands', async () => {
    const store = await stored();
    await enqueue(store, command('issue_invoice', {}), { number: '12' });
    await trimToOutbox(store);
    expect(await readBilling(store)).toBeNull();
    expect(await pendingCommands(store)).toHaveLength(1);
  });
});

describe('the local billing view (the stored billing with the outbox on top)', () => {
  it('shows an invoice issued on the device as a provisional one awaiting payment', async () => {
    const store = await stored();
    const issued = invoice({
      id: ID(31),
      number: null,
      provisionalNumber: 12,
      patient: { id: ID(72), displayName: 'مراجع', fileNumber: 10288 },
    });
    const cmd = { ...command('issue_invoice', {}), commandId: ID(31) };
    await enqueue(store, cmd, { number: '12', billing: { invoices: [issued], receipt: null } });
    const local = localBilling(must(await readBilling(store)), await pendingCommands(store));
    expect(local.invoices.map((i) => i.provisionalNumber)).toEqual([null, 12]);
    const row = local.unpaid.find((u) => u.id === ID(31));
    expect(row?.number).toBeNull();
    expect(row?.balance).toEqual({ currency: 'SYP', minor: '222625' });
  });

  it('a print an older app saved, without `branding`, still prints the clinic’s name', async () => {
    const store = await stored();
    const result = paid();
    const { branding, ...old } = receiptPrint();
    await enqueue(store, command('pay', {}), {
      number: '7',
      billing: { ...result, print: old as ReturnType<typeof receiptPrint> },
    });
    const local = localBilling(must(await readBilling(store)), await pendingCommands(store));
    expect(local.prints.get(result.receipt.id)?.branding).toEqual({
      printedName: branding.printedName,
      logo: null,
    });
  });

  it('moves the invoice and the drawer with a payment queued on the device', async () => {
    const store = await stored();
    const result = paid();
    const receipt = { ...result.receipt, number: null, provisionalNumber: 7, offline: true };
    await enqueue(store, command('pay', {}), {
      number: '7',
      billing: { invoices: result.invoices, receipt },
    });
    const local = localBilling(must(await readBilling(store)), await pendingCommands(store));
    expect(local.invoices.find((i) => i.id === INVOICE_ID)?.state).toBe('paid');
    expect(local.unpaid.some((u) => u.id === INVOICE_ID)).toBe(false);
    // 10 USD and 800 SYP in, 30 SYP back.
    const cash = Object.fromEntries(local.drawerCash.map((m) => [m.currency, m.minor]));
    expect(cash).toEqual({ SYP: '577000', USD: '11000', TRY: '0' });
    expect(local.receipts.map((r) => r.provisionalNumber)).toEqual([7]);
  });

  it('offers the rates as last synced and the open drawer from the store', async () => {
    const local = localBilling(must(await readBilling(await stored())), []);
    expect(local.syncedAt).toBe(at('10:28'));
    expect(local.rates.rates[0]?.current?.receive).toBe('145.25');
    expect(local.context.session).toEqual({ id: SESSION_ID, state: 'open' });
    expect(local.session?.branchDay).toBe(DATE);
  });
});

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('nothing stored');
  return value;
}
