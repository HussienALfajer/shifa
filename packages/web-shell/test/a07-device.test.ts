// Slice A-07-16, what a member keeps on a device (spec A-07 criteria 27, 39, 43, 58; ADR-0057):
// closed under the member's own key, sent once with its own time and command, stopped by a conflict
// or a refusal, never sent under another session, given back to the note of its visit, and deleted
// when its member asks or nobody comes back.
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { askDeviceKey } from '../src/clinical/device/key.ts';
import {
  DRAFTS_PREFIX,
  draftsName,
  dropOldStores,
  openDeviceStore,
} from '../src/clinical/device/store.ts';
import { PREFIX, queueName } from '../src/clinical/files/queue-store.ts';
import { must } from './a03-support.ts';
import { at } from './a05-board-support.ts';
import {
  benchOf,
  closeDevices,
  deviceOf,
  diagnosis,
  draft,
  NAME,
  saverOf,
  someone,
  store,
  textOf,
  vitals,
  WORDS,
} from './a07-device-support.ts';
import { ADD_API, FREE } from './a07-diagnosis-support.ts';
import { keyOf } from './a07-queue-support.ts';
import { NOTE_API, savedNote, VISIT_ID } from './a07-visit-support.ts';
import { VITALS_API } from './a07-vitals-support.ts';
import { errorAnswer, json } from './support.ts';

const DAY = 24 * 60 * 60_000;
const lost = () => Promise.reject(new TypeError('Failed to fetch'));

afterEach(closeDevices);

describe('the store', () => {
  it('keeps no word readable on the disk, nor its key', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.drafts.put(draft());
    await kept.writes.put(diagnosis());
    kept.close();
    const raw = await openDB(draftsName(who));
    expect([...raw.objectStoreNames]).toEqual(['drafts', 'writes']);
    const latin = new TextDecoder('latin1');
    const plain = (words: string) => latin.decode(new TextEncoder().encode(words));
    for (const table of ['drafts', 'writes']) {
      const [row] = (await raw.getAll(table)) as { box: { data: ArrayBuffer } }[];
      expect(Object.keys(row ?? {}).sort()).toEqual(['at', 'box', 'id']);
      const disk = latin.decode(row?.box.data);
      for (const words of [WORDS, NAME, FREE, 'plan']) expect(disk).not.toContain(plain(words));
    }
    raw.close();
  });

  it('opens with the member’s own key only', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.drafts.put(draft());
    kept.close();
    const other = await openDeviceStore(who, await keyOf(someone()));
    expect(await other?.drafts.all()).toEqual([]);
    other?.close();
    const back = await store(who);
    expect(await back.drafts.all()).toHaveLength(1);
    back.close();
  });

  it('is deleted once nobody came back for it, but never one’s own or a fresh one', async () => {
    const [mine, old, fresh] = [someone(), someone(), someone()];
    for (const [who, at] of [
      [mine, Date.now() - 40 * DAY],
      [old, Date.now() - 31 * DAY],
      [fresh, Date.now() - 29 * DAY],
    ] as const) {
      const kept = await store(who);
      await kept.drafts.put(draft({ at }));
      kept.close();
    }
    await dropOldStores([DRAFTS_PREFIX], [draftsName(mine)]);
    await vi.waitFor(async () => {
      const names = (await indexedDB.databases()).map((d) => d.name);
      expect(names).not.toContain(draftsName(old));
      expect(names).toEqual(expect.arrayContaining([draftsName(mine), draftsName(fresh)]));
    });
  });
});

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

describe('the key', () => {
  it('is asked for again while the second factor is owed', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.api.answers['/api/me/device-key'] = () => errorAnswer(403, 'mfa_challenge_required');
    const stop = new AbortController();
    const asked = askDeviceKey(bench.client, who, stop.signal);
    await vi.waitFor(() => {
      expect(bench.api.calls).toHaveLength(1);
    });
    Reflect.deleteProperty(bench.api.answers, '/api/me/device-key');
    expect(await asked).not.toBeNull();
  });

  it('is asked for once, cannot be read out, and is refused to who keeps nothing', async () => {
    const who = someone();
    const bench = benchOf(who);
    const { signal } = new AbortController();
    const key = await askDeviceKey(bench.client, who, signal);
    expect(key?.extractable).toBe(false);
    bench.api.answers['/api/me/device-key'] = () => errorAnswer(403, 'forbidden');
    expect(await askDeviceKey(bench.client, who, signal)).toBeNull();
    expect(bench.api.calls).toHaveLength(2);
  });

  it('of another session is never used', async () => {
    const who = someone();
    const stop = new AbortController();
    const asked = askDeviceKey(benchOf(someone()).client, who, stop.signal);
    setTimeout(() => {
      stop.abort();
    }, 30);
    expect(await asked).toBeNull();
  });
});

describe('what waits', () => {
  it('goes by itself: the note over its version, the rest with its time and command', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.drafts.put(draft({}, 3));
    await kept.writes.put(vitals());
    await kept.writes.put(diagnosis());
    const bench = benchOf(who);
    const device = deviceOf(who, bench, Promise.resolve(kept));
    const sent = vi.fn();
    device.onSent(sent);
    await vi.waitFor(() => {
      expect(sent).toHaveBeenCalledTimes(3);
    });
    expect(bench.api.bodies[NOTE_API]).toMatchObject([
      { sections: [{ linkId: 'plan', text: WORDS, baseVersion: 3 }] },
    ]);
    expect(bench.api.bodies[VITALS_API]).toEqual([vitals().body]);
    expect(bench.api.bodies[ADD_API]).toEqual([diagnosis().body]);
    await vi.waitFor(() => {
      expect(device.waiting()).toBe(false);
    });
    expect(await kept.writes.all()).toEqual([]);
  });

  it('waits offline and goes once the connection is back', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.online.on = false;
    const device = deviceOf(who, bench);
    await vi.waitFor(() => {
      expect(device.view().ready).toBe(true);
    });
    await device.add(vitals());
    expect(device.view().writes).toHaveLength(1);
    expect(bench.api.calls).toEqual([]);
    bench.online.on = true;
    device.wake();
    await vi.waitFor(() => {
      expect(device.waiting()).toBe(false);
    });
  });

  it('is sent again with the same command after a lost answer', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.api.answers[VITALS_API] = lost;
    const device = deviceOf(who, bench);
    await vi.waitFor(() => {
      expect(device.view().ready).toBe(true);
    });
    await device.add(vitals());
    await vi.waitFor(() => {
      expect(bench.api.bodies[VITALS_API]).toHaveLength(1);
    });
    expect(device.view().writes[0]?.problem).toBeNull();
    bench.api.answers[VITALS_API] = () => json(200, {});
    device.wake();
    await vi.waitFor(() => {
      expect(device.waiting()).toBe(false);
    });
    const [first, second] = bench.api.bodies[VITALS_API] ?? [];
    expect(second).toEqual(first);
  });

  it('stops at a refusal until its member acts; the others go', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.writes.put(vitals({ at: 1 }));
    await kept.writes.put(diagnosis({ at: 2 }));
    const bench = benchOf(who);
    bench.api.answers[VITALS_API] = () => errorAnswer(409, 'visit_signed');
    const device = deviceOf(who, bench, Promise.resolve(kept));
    await vi.waitFor(() => {
      expect(device.view().writes).toMatchObject([{ kind: 'vitals', problem: 'visit_signed' }]);
    });
    device.wake();
    expect(await device.sendAll(500)).toBe(false);
    expect(bench.api.bodies[VITALS_API]).toHaveLength(1);
    bench.api.answers[VITALS_API] = () => json(200, {});
    await device.retry(vitals().id);
    await vi.waitFor(() => {
      expect(device.waiting()).toBe(false);
    });
  });

  it('keeps a conflicting note for its visit, where both texts are shown', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.drafts.put(draft());
    const bench = benchOf(who);
    bench.api.answers[NOTE_API] = () =>
      errorAnswer(409, 'stale_visit', {
        savedSections: [],
        conflicts: [
          {
            linkId: 'plan',
            server: { text: 'نص اللوح', version: 2, savedAt: at('10:47'), byName: 'د. سامر' },
          },
        ],
      });
    const device = deviceOf(who, bench, Promise.resolve(kept));
    await vi.waitFor(() => {
      expect(device.view().drafts[0]?.problem).toBe('conflict');
    });
    expect(device.view().drafts[0]?.note.sections[0]?.text).toBe(WORDS);
  });

  it('is never sent while another member’s session answers', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.writes.put(vitals());
    const bench = benchOf(who);
    bench.api.session = benchOf(someone()).api.session;
    const device = deviceOf(who, bench, Promise.resolve(kept));
    await vi.waitFor(() => {
      expect(bench.api.calls).toContain('GET /api/auth/session');
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(bench.api.bodies[VITALS_API]).toBeUndefined();
    expect(device.view().writes[0]?.problem).toBeNull();
  });
});

describe('the note of an open visit', () => {
  it('is kept while it is typed, and given back after the page was lost', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.online.on = false;
    bench.api.answers[NOTE_API] = lost;
    const device = deviceOf(who, bench);
    const saver = saverOf(bench);
    const note = device.open(VISIT_ID, NAME, saver);
    await vi.waitFor(() => {
      expect(note.keeps()).toBe(true);
    });
    saver.edit('plan', WORDS);
    await vi.waitFor(() => {
      expect(device.view().drafts).toHaveLength(1);
    });
    await device.close();

    const again = deviceOf(who, bench);
    const reopened = saverOf(bench);
    again.open(VISIT_ID, NAME, reopened);
    await vi.waitFor(() => {
      expect(textOf(reopened)).toBe(WORDS);
    });
    expect(reopened.unsaved).toBe(true);
  });

  it('leaves the device once the server has it', async () => {
    const who = someone();
    const bench = benchOf(who);
    const device = deviceOf(who, bench);
    const saver = saverOf(bench);
    const note = device.open(VISIT_ID, NAME, saver);
    await vi.waitFor(() => {
      expect(note.keeps()).toBe(true);
    });
    saver.edit('plan', WORDS);
    expect(await device.settle(1000)).toBe(true);
    expect(saver.unsaved).toBe(false);
    expect(device.waiting()).toBe(false);
  });

  it('sends what was taken back after a save whose answer was lost', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.api.answers[NOTE_API] = lost;
    const device = deviceOf(who, bench);
    const saver = saverOf(bench);
    const note = device.open(VISIT_ID, NAME, saver);
    await vi.waitFor(() => {
      expect(note.keeps()).toBe(true);
    });
    const before = textOf(saver) ?? '';
    saver.edit('plan', WORDS);
    await device.settle(500);
    saver.edit('plan', before);
    bench.api.answers[NOTE_API] = (body) => json(200, savedNote(body));
    await device.closeNote(note);
    await vi.waitFor(() => {
      expect(device.waiting()).toBe(false);
    });
    const sent = (bench.api.bodies[NOTE_API] ?? []) as {
      commandId: string;
      sections: { text: string }[];
    }[];
    // The same save again, then the words as they were left.
    expect(sent.at(-2)?.commandId).toBe(sent[0]?.commandId);
    expect(sent.at(-1)?.sections[0]?.text).toBe(before);
  });

  it('a late answer to a page that was left deletes nothing of the next one', async () => {
    const who = someone();
    const bench = benchOf(who);
    let answer: () => void = () => undefined;
    bench.api.answers[NOTE_API] = (body) =>
      new Promise((resolve) => {
        answer = () => {
          resolve(json(200, savedNote(body)));
        };
      });
    const device = deviceOf(who, bench);
    const saver = saverOf(bench);
    const note = device.open(VISIT_ID, NAME, saver);
    await vi.waitFor(() => {
      expect(note.keeps()).toBe(true);
    });
    saver.edit('plan', WORDS);
    await device.settle(50);
    const late = answer;
    await note.close();
    bench.online.on = false;
    const next = saverOf(bench);
    const again = device.open(VISIT_ID, NAME, next);
    await vi.waitFor(() => {
      expect(again.keeps()).toBe(true);
    });
    next.edit('plan', `${WORDS} جدًا`);
    await again.persist();
    late();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await vi.waitFor(() => {
      expect(device.view().drafts[0]?.note.sections[0]?.text).toBe(`${WORDS} جدًا`);
    });
  });

  it('is kept by one page at a time', async () => {
    const who = someone();
    const bench = benchOf(who);
    const [one, two] = [deviceOf(who, bench), deviceOf(who, bench)];
    const first = one.open(VISIT_ID, NAME, saverOf(bench));
    await vi.waitFor(() => {
      expect(first.keeps()).toBe(true);
    });
    const second = two.open(VISIT_ID, NAME, saverOf(bench));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(second.keeps()).toBe(false);
    await one.closeNote(first);
    await vi.waitFor(() => {
      expect(second.keeps()).toBe(true);
    });
  });

  it('says when nothing can be kept', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.api.answers[NOTE_API] = lost;
    const device = deviceOf(who, bench, Promise.resolve(null));
    const saver = saverOf(bench);
    device.open(VISIT_ID, NAME, saver);
    saver.edit('plan', WORDS);
    expect(await device.settle(300)).toBe(false);
    expect(device.waiting()).toBe(true);
    await expect(device.add(vitals())).rejects.toThrow('nothing is kept');
  });

  it('is deleted with the rest when its member asks, and not written again', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.online.on = false;
    const device = deviceOf(who, bench);
    const saver = saverOf(bench);
    const note = device.open(VISIT_ID, NAME, saver);
    await vi.waitFor(() => {
      expect(note.keeps()).toBe(true);
    });
    saver.edit('plan', WORDS);
    await device.add(vitals());
    await device.settle(100);
    await device.clear();
    expect(device.waiting()).toBe(false);
    saver.edit('plan', `${WORDS} جدًا`);
    await device.close();
    const back = await store(who);
    expect(await back.drafts.all()).toEqual([]);
    expect(await back.writes.all()).toEqual([]);
    back.close();
  });
});
