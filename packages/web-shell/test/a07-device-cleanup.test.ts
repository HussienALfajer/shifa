// Slice A-07-16 (ADR-0057): what is deleted from a device by itself, being of no use to anybody: a
// store whose key lies beside its files, and one's own old rows that no longer open.
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { describe, expect, it, vi } from 'vitest';
import { draftsName, dropOldStores, openDeviceStore } from '../src/clinical/device/store.ts';
import { PREFIX, queueName } from '../src/clinical/files/queue-store.ts';
import { must } from './a03-support.ts';
import { draft, someone, store, vitals } from './a07-device-support.ts';
import { keyOf } from './a07-queue-support.ts';

const DAY = 24 * 60 * 60_000;

describe('the clean-up', () => {
  it('deletes at once a store whose key lies beside its files (A-07-14)', async () => {
    const name = queueName(someone());
    const db = await openDB(name, 1, {
      upgrade(made) {
        made.createObjectStore('files', { keyPath: 'id' });
        made.createObjectStore('keys');
      },
    });
    await db.put('files', { id: 'a', at: Date.now() });
    db.close();
    await dropOldStores([PREFIX], []);
    await vi.waitFor(async () => {
      expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(name);
    });
  });

  it('deletes one’s own old rows that no longer open, and leaves the recent ones', async () => {
    const who = someone();
    const before = must(await openDeviceStore(who, await keyOf(someone())), 'store');
    await before.drafts.put(draft({ at: Date.now() - 31 * DAY }));
    await before.writes.put(vitals());
    before.close();
    const kept = await store(who);
    expect([...(await kept.drafts.all()), ...(await kept.writes.all())]).toEqual([]);
    kept.close();
    const db = await openDB(draftsName(who));
    expect(await db.count('drafts')).toBe(0);
    expect(await db.count('writes')).toBe(1);
    db.close();
  });
});
