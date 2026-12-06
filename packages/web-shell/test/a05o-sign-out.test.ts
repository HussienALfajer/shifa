// Slice A-05-13 (security review M1, M2; spec A-05 "Data and privacy": today only, deleted at
// sign-out): every way a session ends on this browser goes through `signOut()` (the person's
// «خروج», the idle and 12-hour limits, the idle dialog, a refused session), which deletes the
// person's offline stores with nothing pending; a store with pending changes is kept with its
// outbox only (today's rows and results gone; the next sign-in pulls the day again).
import 'fake-indexeddb/auto';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { createShellClient } from '../src/client.ts';
import {
  deleteStore,
  enqueue,
  openStore,
  outboxCount,
  putSnapshot,
  readStored,
  storeName,
} from '../src/offline/store.ts';
import { sessionQueryKey, signOut } from '../src/session.ts';
import { E_BOOKED } from './a05-board-support.ts';
import { commandOf, KEY, snapshot } from './a05o-support.ts';
import { SESSION } from './support.ts';

const shell = createShellClient({
  origin: 'https://clinic.test',
  fetch: () => Promise.resolve(new Response(null, { status: 204 })),
});

function signedIn(): QueryClient {
  const queryClient = new QueryClient();
  queryClient.setQueryData(sessionQueryKey, {
    kind: 'signed-in',
    session: { ...SESSION, tenantId: KEY.tenantId, branchId: KEY.branchId },
  });
  return queryClient;
}

const names = async () => (await indexedDB.databases()).map((d) => d.name);

afterEach(async () => {
  await deleteStore(KEY);
});

describe('a session that ends', () => {
  it('deletes the person’s store with nothing pending, whatever the way it ended', async () => {
    const db = await openStore(KEY);
    await putSnapshot(db, snapshot());
    db.close();
    await signOut(shell, signedIn());
    expect(await names()).not.toContain(storeName(KEY));
  });

  it('keeps a store with pending changes, trimmed to its outbox', async () => {
    const db = await openStore(KEY);
    await putSnapshot(db, snapshot());
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: null });
    db.close();
    await signOut(shell, signedIn());
    const kept = await openStore(KEY);
    expect(await outboxCount(kept)).toBe(1);
    expect(await readStored(kept)).toBeNull();
    expect(await kept.count('patients')).toBe(0);
    kept.close();
  });
});
