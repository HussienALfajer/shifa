// Second sweep of the audit of phase A, S-1 (spec A-05, "Data and privacy"; OD-321): a browser closed
// without «خروج» keeps the reception's day in plain text. The first read of the session finds it:
// nobody is signed in (401), or somebody else is, and what the day held goes; what was not sent
// stays, cut to it, for its own member. A person still signed in keeps their day, and so does the
// clinic session behind a support tab that ended.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  deleteStore,
  enqueue,
  openStore,
  outboxCount,
  putSnapshot,
  readStored,
  type StoreKey,
  storeName,
} from '../src/offline/store.ts';
import { AID } from './a04-support.ts';
import { E_BOOKED } from './a05-board-support.ts';
import { commandOf, KEY, OTHER_CLINIC, snapshot } from './a05o-support.ts';
import { flush, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, SESSION } from './support.ts';

const COLLEAGUE: StoreKey = { ...KEY, userId: AID(77) };
let unmount: (() => Promise<void>) | undefined;

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  for (const key of [KEY, OTHER_CLINIC, COLLEAGUE]) await deleteStore(key);
  localStorage.clear();
});

const names = async () => (await indexedDB.databases()).map((d) => d.name);

/** The day a closed browser left, with `pending` changes not sent. */
async function left(key: StoreKey, pending = 0) {
  const db = await openStore(key);
  await putSnapshot(db, snapshot());
  for (let i = 0; i < pending; i += 1) {
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
  }
  db.close();
}

async function open(api: FakeApi, path = '/') {
  ({ unmount } = await renderShell('clinic', api, path));
  await flush(150);
}

describe('the day a closed browser left behind', () => {
  it('goes when nobody is signed in any more, whosever it was', async () => {
    await left(KEY);
    await left(COLLEAGUE);
    await left(OTHER_CLINIC);
    await open(fakeApi(null));
    expect(await names()).toEqual([]);
  });

  it('keeps what was not sent, and nothing of the day around it', async () => {
    await left(KEY, 2);
    await open(fakeApi(null), '/sign-in');
    const db = await openStore(KEY);
    expect(await outboxCount(db)).toBe(2);
    expect(await readStored(db)).toBeNull();
    expect(await db.count('patients')).toBe(0);
    db.close();
  });

  it('goes when another person is signed in; their own stays', async () => {
    await left(COLLEAGUE);
    await left(KEY);
    await open(fakeApi({ ...SESSION, tenantId: KEY.tenantId, branchId: KEY.branchId }));
    expect(await names()).toEqual([storeName(KEY)]);
  });

  it('stays while the server does not answer: nobody said the session is over', async () => {
    await left(KEY);
    const api = fakeApi(null);
    api.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
    await open(api);
    expect(await names()).toEqual([storeName(KEY)]);
  });

  it('stays when only a support session ended: the clinic session is still there', async () => {
    await left(KEY);
    const api = fakeApi(null);
    api.endSession('session_expired', 'support_ended');
    await open(api);
    expect(await names()).toEqual([storeName(KEY)]);
  });
});
