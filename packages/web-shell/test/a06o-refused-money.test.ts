// Refused money on the device (audit SCH-01 and its reviews; spec A-05 "Data and privacy"): cash the
// server did not record stays for review past its day, a sign-out, a branch change and another
// member's sign-in, but only as a cut row (the patient's name and file number, the numbers and the
// amounts), never the invoice; for the server's own keep (7 days), and never after «تمّت المراجعة»
// or «الخروج وحذفها». What was not money goes as before.
import 'fake-indexeddb/auto';
import { createI18n } from '@shifa/i18n/runtime';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { refusedBilling } from '../src/billing/offline/pending.tsx';
import type { BillingText } from '../src/billing/text.ts';
import { billingRows } from '../src/offline/after-sync-billing.ts';
import { closeForSignOut, dropOtherStores, unreviewedOf } from '../src/offline/lifetime.ts';
import {
  deleteStore,
  enqueue,
  markReviewed,
  type OfflineDb,
  openStore,
  outboxCount,
  pendingCommands,
  putSnapshot,
  resultsOf,
  type StoreKey,
  settle,
  storeName,
} from '../src/offline/store.ts';
import { invoice, paid } from './a06-invoice-support.ts';
import { receiptPrint } from './a06-print-support.ts';
import { ID, must } from './a06-support.ts';
import { applied, KEY, offlineSnapshot, SESSION_ID } from './a06o-support.ts';

const i18n = createI18n();
const text: BillingText = (key, values) => i18n.t(key, { ns: 'billing', ...values });

const DAY = 86_400_000;
const T0 = Date.parse(offlineSnapshot().now);
const COLLEAGUE: StoreKey = { ...KEY, userId: ID(91) };
const NAME = 'مراجع تجريبي';
const invoiced = invoice({ patient: { id: ID(72), displayName: NAME, fileNumber: 10288 } });

const snap = (days: number) => {
  const now = new Date(T0 + days * DAY).toISOString();
  return offlineSnapshot({ now, date: now.slice(0, 10) });
};

let db: OfflineDb;

/** A refused payment, a payment kept with a conflict and a double one, answered on the first day. */
async function answered() {
  const view = {
    number: '8',
    billing: { invoices: [invoiced], receipt: paid().receipt, print: receiptPrint() },
  };
  const pay = () => ({
    commandId: crypto.randomUUID(),
    type: 'pay' as const,
    deviceTime: new Date(T0).toISOString(),
    payload: {
      invoiceRefs: [invoiced.id],
      sessionId: SESSION_ID,
      provisionalNumber: 8,
      tenders: [{ currency: 'SYP' as const, amount: '150000' }],
      ratesSeen: [{ rateId: ID(60), receive: '130', give: '128' }],
    },
  });
  const [refused, conflict, twice] = [pay(), pay(), pay()] as const;
  for (const command of [refused, conflict, twice]) await enqueue(db, command, view, T0);
  await settle(
    db,
    await pendingCommands(db),
    [
      applied(refused.commandId, { outcome: 'rejected', rejected: { code: 'no_session' } }),
      applied(conflict.commandId, {
        outcome: 'conflict',
        conflict: {
          code: 'session_closed',
          detail: { byName: null, at: null, deviceLabel: null },
        },
        remaps: { receiptNumber: { from: 8, to: '2026-000194' } },
      }),
      applied(twice.commandId, { notice: { code: 'overpaid_to_credit' } }),
    ],
    T0,
  );
  return { refused: refused.commandId, conflict: conflict.commandId };
}

const names = async () => (await indexedDB.databases()).map((d) => d.name);

/** Only what the review shows is left of the rows, whatever the invoice held. */
async function expectCut(store: OfflineDb, ids: string[]) {
  const rows = await resultsOf(store);
  expect(rows.map((r) => r.commandId).sort()).toEqual([...ids].sort());
  for (const row of rows) {
    expect(row.view).toEqual({
      number: '8',
      brief: {
        number: invoiced.number,
        provisionalNumber: invoiced.provisionalNumber,
        patient: { displayName: NAME, fileNumber: 10288 },
        totals: { total: invoiced.totals.total },
      },
    });
    expect(row.command.payload).toEqual({
      invoiceRefs: [invoiced.id],
      provisionalNumber: 8,
      tenders: [{ currency: 'SYP', amount: '150000' }],
    });
  }
}

beforeEach(async () => {
  db = await openStore(KEY);
  await putSnapshot(db, snap(0), T0);
});

afterEach(async () => {
  db.close();
  await deleteStore(KEY);
  await deleteStore(COLLEAGUE);
});

describe('refused money', () => {
  it('is cut to a name, a file number and amounts when the day changes', async () => {
    const made = await answered();
    await putSnapshot(db, snap(1), T0 + DAY);
    await expectCut(db, [made.refused, made.conflict]);
  });

  it('still names the patient, the file and the cash once cut', async () => {
    const made = await answered();
    await putSnapshot(db, snap(1), T0 + DAY);
    const rows = await resultsOf(db);
    const shown = refusedBilling(text, must(rows.find((r) => r.commandId === made.refused)), true);
    expect(shown.name).toBe(`${NAME} · ملف 10288`);
    expect(shown.lines[0]).toContain('1,500.00');
    // No patient id is kept: the row leads to «الحسابات», not to the file.
    expect(shown.patientId).toBeNull();
    const conflict = billingRows(rows).find((r) => r.kind === 'billing_conflict');
    expect(conflict?.invoice?.patient.displayName).toBe(NAME);
  });

  it('stays, cut, at a sign-out nobody chose, for its own member to review', async () => {
    const made = await answered();
    db.close();
    expect(await closeForSignOut(KEY, false, T0 + 1_000)).toBe('kept');
    db = await openStore(KEY);
    await expectCut(db, [made.refused, made.conflict]);
    const { blocking } = await unreviewedOf(KEY.userId, KEY.tenantId, KEY.branchId);
    expect(blocking).toBeGreaterThan(0);
  });

  it('stays, cut, when another member signs in or the branch changes', async () => {
    const made = await answered();
    db.close();
    const other = await openStore(COLLEAGUE);
    await putSnapshot(other, snap(0), T0);
    await dropOtherStores(COLLEAGUE, T0 + 1_000);
    expect(await resultsOf(other)).toEqual([]);
    other.close();
    db = await openStore(KEY);
    await expectCut(db, [made.refused, made.conflict]);
    expect(await outboxCount(db)).toBe(0);
  });

  it('goes after the seven days, once reviewed, or with «الخروج وحذفها»', async () => {
    await answered();
    db.close();
    await dropOtherStores(COLLEAGUE, T0 + 8 * DAY);
    expect(await names()).not.toContain(storeName(KEY));

    db = await openStore(KEY);
    await putSnapshot(db, snap(0), T0);
    const made = await answered();
    await markReviewed(db, [
      { commandId: made.refused, kind: 'rejected' },
      { commandId: made.conflict, kind: 'billing_conflict' },
    ]);
    db.close();
    expect(await closeForSignOut(KEY, false, T0 + 1_000)).toBe('deleted');

    db = await openStore(KEY);
    await putSnapshot(db, snap(0), T0);
    await answered();
    db.close();
    expect(await closeForSignOut(KEY, true, T0 + 1_000)).toBe('deleted');
  });
});
