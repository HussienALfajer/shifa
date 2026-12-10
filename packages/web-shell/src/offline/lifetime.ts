// The lifetime of the device's stores (slice A-05-13; split from `store.ts` in A-05-16; spec A-05
// "Data and privacy": today and this branch only, deleted at sign-out). A store with pending
// commands is kept, trimmed to its outbox, until its member signs in again and sends them; a
// sign-out the person confirmed with «الخروج وحذفها» deletes it whatever it holds (A-05-16).
import { deleteDB, openDB } from 'idb';
import {
  deleteStore,
  type OfflineDb,
  openStore,
  outboxCount,
  STORE_PREFIX,
  type StoreKey,
  storeName,
  trimToOutbox,
} from './store.ts';

/**
 * At sign-out: the store is deleted unless commands are pending; a kept one is trimmed to its
 * outbox. With `discard` it is deleted whatever it holds.
 */
export async function closeForSignOut(key: StoreKey, discard = false): Promise<'deleted' | 'kept'> {
  const db = await openStore(key);
  const pending = discard ? 0 : await outboxCount(db);
  if (pending > 0) await trimToOutbox(db);
  db.close();
  if (pending > 0) return 'kept';
  await deleteStore(key);
  return 'deleted';
}

/** The person's stores on this browser (any branch; any clinic unless `tenantId` is given). */
export async function storesOf(userId: string, tenantId?: string | null): Promise<StoreKey[]> {
  if (typeof indexedDB.databases !== 'function') return [];
  return (await indexedDB.databases()).flatMap(({ name }) => {
    if (!name?.startsWith(STORE_PREFIX) || !name.endsWith(`:${userId}`)) return [];
    const [tenant = '', branchId = ''] = name.slice(STORE_PREFIX.length).split(':');
    if (tenantId !== undefined && tenant !== tenantId) return [];
    return [{ tenantId: tenant, branchId, userId }];
  });
}

/**
 * How many changes wait in the person's stores of this clinic (`tenantId`; every clinic when it
 * is not given) on this browser (0 when storage is refused).
 */
export async function pendingOf(userId: string, tenantId?: string | null): Promise<number> {
  try {
    let count = 0;
    for (const key of await storesOf(userId, tenantId)) {
      const db = await openStore(key);
      count += await outboxCount(db);
      db.close();
    }
    return count;
  } catch {
    return 0;
  }
}

/**
 * At sign-out: every store of the person on this browser (any clinic or branch) is deleted unless
 * commands are pending in it; with `discardIn` (a clinic's id) that clinic's stores are deleted
 * whatever they hold («الخروج وحذفها»), another clinic's kept as they are. One store that fails
 * does not stop the others. Never throws (storage blocked: nothing to delete).
 */
export async function closeStoresOf(userId: string, discardIn?: string | null): Promise<void> {
  let keys: StoreKey[];
  try {
    keys = await storesOf(userId);
  } catch {
    return;
  }
  for (const key of keys) {
    try {
      await closeForSignOut(key, Boolean(discardIn) && key.tenantId === discardIn);
    } catch {
      // This store refused (blocked, or another version): the others still go.
    }
  }
}

/**
 * The stores of another person, clinic or branch on this browser: deleted when their outbox is
 * empty; one with pending commands is trimmed to its outbox and waits for its own member to sign
 * in and send them.
 */
export async function dropOtherStores(current: StoreKey): Promise<void> {
  if (typeof indexedDB.databases !== 'function') return;
  const mine = storeName(current);
  for (const { name } of await indexedDB.databases()) {
    if (!name?.startsWith(STORE_PREFIX) || name === mine) continue;
    const db = (await openDB(name)) as unknown as OfflineDb;
    const empty = !db.objectStoreNames.contains('outbox') || (await db.count('outbox')) === 0;
    if (!empty && db.objectStoreNames.contains('results')) await trimToOutbox(db);
    db.close();
    if (empty) await deleteDB(name);
  }
}
