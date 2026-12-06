// Slice A-05-16 (spec A-05 criterion 23; contract row "Sign-out with pending changes"; drawing
// `A05Sync` `signOut`): a sign-out the person chooses asks first when changes made offline are
// still on the device: «{n} لم تُرسل بعد» with «البقاء» (nothing happens), «الخروج وحذفها» (the
// store is deleted) and «إرسال ثم الخروج» (the outbox is sent with the kept device, then the
// sign-out). Nothing pending: no question. A sign-out the person did not choose (the idle or
// 12-hour limit, a 401) never asks and keeps the store (a05o-sign-out.test.ts).
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { deviceKey } from '../src/offline/device.ts';
import {
  deleteStore,
  enqueue,
  openStore,
  outboxCount,
  putSnapshot,
  storeName,
} from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { NOW, Q_SAMER } from './a05-board-support.ts';
import { applied, commandOf, DEVICE, KEY, snapshot } from './a05o-support.ts';
import { button, click, flush, renderShell } from './render.tsx';
import { fakeApi, json, SESSION } from './support.ts';

// The session in the store's clinic and branch (the warning counts this clinic's changes only).
const HERE = { ...SESSION, tenantId: KEY.tenantId, branchId: KEY.branchId };
let unmount: (() => Promise<void>) | undefined;

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  await deleteStore(KEY);
  localStorage.clear();
});

const names = async () => (await indexedDB.databases()).map((d) => d.name);

async function stored(pending: number) {
  const db = await openStore(KEY);
  await putSnapshot(db, snapshot());
  for (let i = 0; i < pending; i += 1) {
    await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
  }
  db.close();
  localStorage.setItem(
    deviceKey({ tenantId: KEY.tenantId, userId: KEY.userId }),
    JSON.stringify({ deviceId: DEVICE, label: 'استقبال-1' }),
  );
}

async function open(api = fakeApi(HERE)) {
  const shown = await renderShell('clinic', api, '/');
  unmount = shown.unmount;
  await click(button(shown.container, 'تسجيل الخروج'));
  await flush(100);
  return { shown, api };
}

const warning = () => document.querySelector<HTMLElement>('[role="alertdialog"]');
const answer = async (name: string) => {
  const found = [...must(warning(), 'warning').querySelectorAll('button')].find(
    (b) => b.textContent.trim() === name,
  );
  await click(must(found, name));
  await flush(150);
};
const signedOut = (api: ReturnType<typeof fakeApi>) => api.requested.includes('/api/auth/sign-out');

describe('a sign-out the person chooses', () => {
  it('asks nothing when no change waits', async () => {
    await stored(0);
    const { api } = await open();
    expect(warning()).toBeNull();
    expect(signedOut(api)).toBe(true);
    expect(await names()).not.toContain(storeName(KEY));
  });

  it('asks with the count; «البقاء» keeps the session and the changes', async () => {
    await stored(3);
    const { api, shown } = await open();
    expect(must(warning(), 'warning').textContent).toContain('3 تغييرات لم تُرسل بعد');
    await answer('البقاء');
    expect(warning()).toBeNull();
    expect(signedOut(api)).toBe(false);
    expect(shown.router.state.location.pathname).toBe('/');
    const db = await openStore(KEY);
    expect(await outboxCount(db)).toBe(3);
    db.close();
  });

  it('«الخروج وحذفها» signs out and deletes the store', async () => {
    await stored(2);
    const { api } = await open();
    await answer('الخروج وحذفها');
    expect(signedOut(api)).toBe(true);
    expect(await names()).not.toContain(storeName(KEY));
  });

  it('«إرسال ثم الخروج» sends the outbox with the kept device, then signs out', async () => {
    await stored(2);
    const api = fakeApi(HERE);
    const sent: unknown[] = [];
    api.answers['/api/offline/commands'] = (body) => {
      sent.push(body);
      const commands = (body as { commands: { commandId: string }[] }).commands;
      return json(200, { serverTime: NOW, results: commands.map((c) => applied(c.commandId)) });
    };
    await open(api);
    await answer('إرسال ثم الخروج');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ deviceId: DEVICE });
    expect(signedOut(api)).toBe(true);
    expect(await names()).not.toContain(storeName(KEY));
  });

  it('stays when the send fails, and says so', async () => {
    await stored(1);
    const api = fakeApi(HERE);
    api.answers['/api/offline/commands'] = () =>
      json(503, { error: { code: 'unavailable', message: 'Error' } });
    await open(api);
    await answer('إرسال ثم الخروج');
    expect(must(warning(), 'warning').textContent).toContain('لم تُرسل كلها');
    expect(signedOut(api)).toBe(false);
  });
});
