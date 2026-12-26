// The lifetime of the device's stores (slice A-05-13; split from `store.ts` in A-05-16; spec A-05
// "Data and privacy": today and this branch only, deleted at sign-out). A store with pending
// commands, or cash the server refused and nobody reviewed, is kept, trimmed to them, until its
// member signs in again (the refused cash a week at most); a sign-out the person confirmed with «الخروج وحذفها» deletes it whatever it holds (A-05-16). The
// sign-out warning counts the rows of «بعد المزامنة» not yet reviewed (OD-185).
import { deleteDB, openDB } from 'idb';
import {
  deleteStore,
  type OfflineDb,
  openStore,
  outboxCount,
  resultsOf,
  STORE_PREFIX,
  type StoredResult,
  type StoreKey,
  storeName,
  trimToOutbox,
} from './store.ts';

/**
 * At sign-out: the store is deleted unless commands are pending or refused money waits for review;
 * a kept one is trimmed to them. With `discard` it is deleted whatever it holds.
 */
export async function closeForSignOut(
  key: StoreKey,
  discard = false,
  at = Date.now(),
): Promise<'deleted' | 'kept'> {
  const db = await openStore(key);
  const waits = !discard && (await trimToOutbox(db, at));
  db.close();
  if (waits) return 'kept';
  await deleteStore(key);
  return 'deleted';
}

/**
 * The person's stores on this browser (any clinic unless `tenantId` is given; any branch unless
 * `branchId` is given).
 */
export async function storesOf(
  userId: string,
  tenantId?: string | null,
  branchId?: string | null,
): Promise<StoreKey[]> {
  if (typeof indexedDB.databases !== 'function') return [];
  return (await indexedDB.databases()).flatMap(({ name }) => {
    if (!name?.startsWith(STORE_PREFIX) || !name.endsWith(`:${userId}`)) return [];
    const [tenant = '', branch = ''] = name.slice(STORE_PREFIX.length).split(':');
    if (tenantId !== undefined && tenant !== tenantId) return [];
    if (branchId && branch !== branchId) return [];
    return [{ tenantId: tenant, branchId: branch, userId }];
  });
}

/**
 * How many changes wait in the person's stores of this clinic (`tenantId`; every clinic when it
 * is not given) and branch (`branchId`; every branch when it is not given) on this browser (0
 * when storage is refused).
 */
export async function pendingOf(
  userId: string,
  tenantId?: string | null,
  branchId?: string | null,
): Promise<number> {
  try {
    let count = 0;
    for (const key of await storesOf(userId, tenantId, branchId)) {
      const db = await openStore(key);
      count += await outboxCount(db);
      db.close();
    }
    return count;
  } catch {
    return 0;
  }
}

/** The rows of «بعد المزامنة» not yet reviewed in the person's stores of a clinic (OD-185). */
export interface Unreviewed {
  /** Every row not yet reviewed (the warning counts them). */
  rows: number;
  /** Of them, conflicts and refusals: a send that leaves one opens «بعد المزامنة», not sign-in. */
  blocking: number;
}

/** Counts the `blocking` rows of some results. */
async function blockingRows(): Promise<(results: readonly StoredResult[]) => number> {
  const { reviewRows } = await import('./after-sync.ts');
  const { billingRows } = await import('./after-sync-billing.ts');
  return (results) =>
    reviewRows(results).filter((r) => r.kind === 'conflict' || r.kind === 'rejected').length +
    billingRows(results).filter((r) => r.kind === 'billing_conflict' || r.kind === 'twice').length;
}

/**
 * Counts them in the working branch's store (every branch's when `branchId` is null): «بعد
 * المزامنة» shows that store only, and the page drops another branch's store. Throws when
 * storage refuses: the caller decides what a failed read means.
 */
export async function unreviewedOf(
  userId: string,
  tenantId: string,
  branchId: string | null,
): Promise<Unreviewed> {
  const { reviewRows } = await import('./after-sync.ts');
  const { billingRows } = await import('./after-sync-billing.ts');
  const blocking = await blockingRows();
  const found: Unreviewed = { rows: 0, blocking: 0 };
  for (const key of await storesOf(userId, tenantId, branchId)) {
    const db = await openStore(key);
    const results = await resultsOf(db);
    db.close();
    // The billing rows count too (A-06-13, security review 4): a double payment or a refund the
    // server refused must not vanish at sign-out unseen.
    found.rows += reviewRows(results).length + billingRows(results).length;
    found.blocking += blocking(results);
  }
  return found;
}

/**
 * At sign-out: every store of the person on this browser (any clinic or branch) is deleted unless
 * commands are pending in it; with `discardIn` (a clinic, and its working branch when known) those
 * stores are deleted whatever they hold («الخروج وحذفها»), the others kept as they are (OD-185:
 * the warning names the working branch's changes only). One store that fails does not stop the
 * others. Never throws (storage blocked: nothing to delete).
 */
export async function closeStoresOf(
  userId: string,
  discardIn?: { tenantId: string; branchId: string | null } | null,
): Promise<void> {
  let keys: StoreKey[];
  try {
    keys = await storesOf(userId);
  } catch {
    return;
  }
  for (const key of keys) {
    try {
      const discard =
        !!discardIn &&
        key.tenantId === discardIn.tenantId &&
        (!discardIn.branchId || key.branchId === discardIn.branchId);
      await closeForSignOut(key, discard);
    } catch {
      // This store refused (blocked, or another version): the others still go.
    }
  }
}

/**
 * The stores of another person, clinic or branch on this browser: deleted when nothing waits in
 * them; one with pending commands or refused money is trimmed to them and waits for its own member
 * to sign in, send and review them (nobody else on this browser is shown them).
 */
export async function dropOtherStores(current: StoreKey, at = Date.now()): Promise<void> {
  const mine = storeName(current);
  await dropStores((name) => name !== mine, at);
}

/**
 * The same for what a browser closed without «خروج» left (second sweep of the audit of phase A,
 * S-1): the stores of everybody but `userId`, or every store when nobody is signed in (null). Then
 * nobody chose to leave, and their own member may sign in next: what the server refused and they
 * have not seen stays with the outbox until the day ends (OD-185).
 */
export async function dropLeftStores(userId: string | null, at = Date.now()): Promise<void> {
  if (userId !== null) {
    await dropStores((name) => !name.endsWith(`:${userId}`), at);
    return;
  }
  const blocking = await blockingRows();
  await dropStores(
    () => true,
    at,
    (row) => blocking([row]) > 0,
  );
}

async function dropStore(
  name: string,
  at: number,
  unseen?: (row: StoredResult) => boolean,
): Promise<void> {
  const db = (await openDB(name)) as unknown as OfflineDb;
  let waits: boolean;
  try {
    waits = await trimToOutbox(db, at, unseen);
  } finally {
    db.close();
  }
  if (!waits) await deleteDB(name);
}

async function dropStores(
  goes: (name: string) => boolean,
  at: number,
  unseen?: (row: StoredResult) => boolean,
): Promise<void> {
  if (typeof indexedDB.databases !== 'function') return;
  for (const { name } of await indexedDB.databases()) {
    if (!name?.startsWith(STORE_PREFIX) || !goes(name)) continue;
    // One that fails does not keep the others.
    await dropStore(name, at, unseen).catch(() => undefined);
  }
}
