// Today's billing on the reception device (slice A-06-13; spec A-06 criteria 27, 28, "Data and
// privacy"; screen contract rows "Keep today's billing on the device" and "Changes since"): the
// snapshot's billing block kept beside A-05's today in the same store (`billing`: the rates as
// last synced, today's prices, the context, the own session, `drawerCash`, the patients' credit,
// the counters; `invoices`: today's open invoices), billing changes applied in commit order, and
// the provisional invoice and receipt numbers minted after the server's counters and the device's
// own (kept in `provisional`, so a fresh snapshot of the same day never hands one out twice).
// `drawerCash` is kept for the offline change warning only, never shown or printed (OD-224). It
// all goes with the store: cleared by the next snapshot, trimmed and deleted at sign-out.
import type { Schemas } from '@shifa/api-client-ts';
import type { IDBPDatabase } from 'idb';
import type { OfflineDb, OfflineSchema } from './store.ts';

export type OfflineBilling = Schemas['OfflineBilling'];
export type StoredInvoice = Schemas['Invoice'];
export type StoredBillingBlock = Omit<OfflineBilling, 'openInvoices'>;

/** The billing block and today's open invoices as the last pull left them. */
export interface StoredBilling extends StoredBillingBlock {
  invoices: StoredInvoice[];
}

/** What the review names of an invoice: all that a cut row keeps of it (`cutMoney`). */
export interface InvoiceBrief extends Pick<StoredInvoice, 'number' | 'provisionalNumber'> {
  patient: Pick<StoredInvoice['patient'], 'displayName' | 'fileNumber'>;
  totals: Pick<StoredInvoice['totals'], 'total'>;
}

/** What a billing command's outbox entry shows: the invoices and receipt the device worked out. */
export interface BillingView {
  invoices: StoredInvoice[];
  receipt: Schemas['Receipt'] | null;
  /** The receipt's print data as built on the device (`«دون اتصال»`), when there is one. */
  print?: Schemas['ReceiptPrint'] | null;
}

/** The rows of an object store as these functions use them. */
interface Rows<T> {
  get(key: string): Promise<T | undefined>;
  getAll(): Promise<T[]>;
  put(value: T, key?: string): Promise<unknown>;
  delete(key: string): Promise<void>;
}

export interface BillingRows {
  billing: Rows<StoredBillingBlock>;
  invoices: Rows<StoredInvoice>;
}

const BLOCK = 'billing';

export const BILLING_ENTITIES: ReadonlySet<string> = new Set([
  'invoice',
  'receipt',
  'rate',
  'service',
  'session',
]);

/** Version 2 of the store: the billing block and today's invoices. */
export function createBillingStores(db: IDBPDatabase<OfflineSchema>): void {
  db.createObjectStore('billing');
  db.createObjectStore('invoices', { keyPath: 'id' });
}

/** Writes a snapshot's billing block (the rows were cleared by the snapshot first). */
export async function putBilling(rows: BillingRows, block: OfflineBilling): Promise<void> {
  const { openInvoices, ...rest } = block;
  await rows.billing.put(rest, BLOCK);
  for (const inv of openInvoices) await rows.invoices.put(inv);
}

type OwnSession = Schemas['BillingOwnSession'];

/** The context's own session from the stored session (a closed one is none). */
function ownSession(s: Schemas['OfflineSession'] | null): OwnSession | null {
  if (s === null || s.state === 'closed') return null;
  return { id: s.id, state: s.state };
}

type Change = Schemas['OfflineChange'];

/** One billing change: an invoice replaced or removed; the rates, a price, the session replaced. */
export async function applyBillingChange(rows: BillingRows, change: Change): Promise<void> {
  const gone = change.op === 'delete' || change.data === null;
  if (change.entity === 'invoice') {
    if (gone) await rows.invoices.delete(change.id);
    else await rows.invoices.put(change.data as StoredInvoice);
    return;
  }
  // A receipt's effect reaches the device through its invoices' changes.
  if (change.entity === 'receipt') return;
  const block = await rows.billing.get(BLOCK);
  if (!block) return;
  const next = { ...block };
  if (change.entity === 'rate' && !gone) {
    next.rates = change.data as Schemas['OfflineRates'];
  } else if (change.entity === 'service') {
    const others = block.services.filter((s) => s.id !== change.id);
    next.services = gone ? others : [...others, change.data as Schemas['BranchService']];
  } else if (change.entity === 'session') {
    next.session = gone ? null : (change.data as Schemas['OfflineSession']);
    next.context = { ...block.context, session: ownSession(next.session) };
  }
  await rows.billing.put(next, BLOCK);
}

/** The billing the store holds; null for a member without billing or before a snapshot. */
export async function readBilling(db: OfflineDb): Promise<StoredBilling | null> {
  const tx = db.transaction(['billing', 'invoices'], 'readonly');
  const block = await tx.objectStore('billing').get(BLOCK);
  const invoices = await tx.objectStore('invoices').getAll();
  await tx.done;
  return block ? { ...block, invoices } : null;
}

async function mint(db: OfflineDb, kind: 'invoice' | 'receipt'): Promise<number> {
  const tx = db.transaction(['billing', 'provisional'], 'readwrite');
  const block = await tx.objectStore('billing').get(BLOCK);
  const last = (await tx.objectStore('provisional').get(kind)) ?? 0;
  const counted = kind === 'invoice' ? block?.counters.nextInvoice : block?.counters.nextReceipt;
  const next = Math.max(counted ?? 1, last + 1);
  await tx.objectStore('provisional').put(next, kind);
  await tx.done;
  return next;
}

/** The next provisional invoice number («فاتورة مؤقتة 12»), kept as minted. */
export const mintInvoice = (db: OfflineDb) => mint(db, 'invoice');

/** The next provisional receipt number («إيصال مؤقت 7»), kept as minted. */
export const mintReceipt = (db: OfflineDb) => mint(db, 'receipt');
