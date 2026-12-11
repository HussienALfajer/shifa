// OD-185 (A-05-16 security review L4; backlog "Sign-out right after sync deletes unseen
// results"): a sign-out the person chooses never deletes results of «بعد المزامنة» they have not
// seen. «إرسال ثم الخروج» that brings back a conflict or a refusal does not sign out: it opens
// «بعد المزامنة» and the store stays. The warning counts the rows not yet reviewed, and asks when
// only they are left («عرض النتائج», «البقاء», «الخروج وحذفها»).
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { deviceKey } from '../src/offline/device.ts';
import {
  deleteStore,
  enqueue,
  markReviewed,
  openStore,
  outboxCount,
  pendingCommands,
  putSnapshot,
  resultsOf,
  settle,
  storeName,
} from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { NOW, Q_SAMER } from './a05-board-support.ts';
import { applied, type CommandResult, commandOf, DEVICE, KEY, snapshot } from './a05o-support.ts';
import { button, click, flush, renderShell } from './render.tsx';
import { fakeApi, json, SESSION } from './support.ts';

const HERE = { ...SESSION, tenantId: KEY.tenantId, branchId: KEY.branchId };
// Another branch of the same clinic: its «بعد المزامنة» is not on this page.
const ELSEWHERE = { ...KEY, branchId: AID(77) };
let unmount: (() => Promise<void>) | undefined;

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  await deleteStore(KEY);
  await deleteStore(ELSEWHERE);
  localStorage.clear();
});

const names = async () => (await indexedDB.databases()).map((d) => d.name);

const conflicted = (id: string): CommandResult => ({
  ...applied(id),
  outcome: 'conflict',
  conflict: {
    code: 'already_called',
    detail: { byName: 'سارة', at: NOW, deviceLabel: 'استقبال-2' },
  },
});
const refused = (id: string): CommandResult => ({
  ...applied(id),
  outcome: 'rejected',
  rejected: { code: 'command_id_taken' },
});
const remapped = (id: string): CommandResult =>
  applied(id, { remaps: { ticketNumber: { from: 17, to: 19 } } });

/** A store with `pending` changes in its outbox and `settled` results kept from an earlier send. */
async function stored(pending: number, settled: ((id: string) => CommandResult)[] = []) {
  const db = await openStore(KEY);
  await putSnapshot(db, snapshot());
  for (let i = 0; i < pending + settled.length; i += 1) {
    await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
  }
  const sent = (await pendingCommands(db)).slice(0, settled.length);
  await settle(
    db,
    sent,
    sent.map((entry, i) => must(settled[i], 'result')(entry.command.commandId)),
  );
  db.close();
  localStorage.setItem(
    deviceKey({ tenantId: KEY.tenantId, userId: KEY.userId }),
    JSON.stringify({ deviceId: DEVICE, label: 'استقبال-1' }),
  );
}

/** The server answers each sent command with `result`. */
function answering(result: (id: string) => CommandResult) {
  const api = fakeApi(HERE);
  api.answers['/api/offline/commands'] = (body) => {
    const commands = (body as { commands: { commandId: string }[] }).commands;
    return json(200, { serverTime: NOW, results: commands.map((c) => result(c.commandId)) });
  };
  return api;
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

async function kept() {
  const db = await openStore(KEY);
  const held = { pending: await outboxCount(db), results: (await resultsOf(db)).length };
  db.close();
  return held;
}

describe('«إرسال ثم الخروج» that brings back something to review (OD-185)', () => {
  it('a conflict opens «بعد المزامنة»; no sign-out, nothing deleted', async () => {
    await stored(2);
    const { api, shown } = await open(answering(conflicted));
    await answer('إرسال ثم الخروج');
    expect(signedOut(api)).toBe(false);
    expect(warning()).toBeNull();
    expect(shown.router.state.location.pathname).toBe('/queue/offline');
    expect(await names()).toContain(storeName(KEY));
    expect(await kept()).toEqual({ pending: 0, results: 2 });
  });

  it('a refusal does the same', async () => {
    await stored(1);
    const { api, shown } = await open(answering(refused));
    await answer('إرسال ثم الخروج');
    expect(signedOut(api)).toBe(false);
    expect(shown.router.state.location.pathname).toBe('/queue/offline');
    expect(await kept()).toEqual({ pending: 0, results: 1 });
  });

  it('a remap alone still signs out (the decision names conflicts and refusals)', async () => {
    await stored(1);
    const { api } = await open(answering(remapped));
    await answer('إرسال ثم الخروج');
    expect(signedOut(api)).toBe(true);
  });
});

describe('the warning counts rows not yet reviewed (OD-185)', () => {
  it('names them beside the changes not sent', async () => {
    await stored(2, [conflicted, remapped]);
    await open();
    const text = must(warning(), 'warning').textContent;
    expect(text).toContain('تغييران لم تُرسل بعد');
    expect(text).toContain('نتيجتان لم تُراجعا');
  });

  it('asks when only unreviewed rows are left; «عرض النتائج» opens them', async () => {
    await stored(0, [conflicted]);
    const { api, shown } = await open();
    expect(must(warning(), 'warning').textContent).toContain('نتيجة واحدة لم تُراجع بعد');
    await answer('عرض النتائج');
    expect(signedOut(api)).toBe(false);
    expect(shown.router.state.location.pathname).toBe('/queue/offline');
    expect(await kept()).toEqual({ pending: 0, results: 1 });
  });

  it('«الخروج وحذفها» still signs out and deletes them', async () => {
    await stored(0, [refused]);
    const { api } = await open();
    await answer('الخروج وحذفها');
    expect(signedOut(api)).toBe(true);
    expect(await names()).not.toContain(storeName(KEY));
  });

  it('asks nothing once every row is reviewed', async () => {
    await stored(0, [conflicted]);
    const db = await openStore(KEY);
    const [result] = await resultsOf(db);
    await markReviewed(db, [{ commandId: must(result, 'result').commandId, kind: 'conflict' }]);
    db.close();
    const { api } = await open();
    expect(warning()).toBeNull();
    expect(signedOut(api)).toBe(true);
  });
});

describe('another branch of the clinic (OD-185, review B1)', () => {
  async function elsewhere(pending: number) {
    const db = await openStore(ELSEWHERE);
    for (let i = 0; i < pending; i += 1) {
      await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
    }
    db.close();
  }

  it('is not counted nor sent; its changes stay for its branch', async () => {
    await stored(1);
    await elsewhere(2);
    const sent: number[] = [];
    const api = answering(conflicted);
    const answer200 = must(api.answers['/api/offline/commands'], 'answer');
    api.answers['/api/offline/commands'] = (body, url) => {
      sent.push((body as { commands: unknown[] }).commands.length);
      return answer200(body, url);
    };
    await open(api);
    expect(must(warning(), 'warning').textContent).toContain('تغيير واحد لم تُرسل بعد');
    await answer('إرسال ثم الخروج');
    expect(sent).toEqual([1]);
    const db = await openStore(ELSEWHERE);
    expect(await outboxCount(db)).toBe(2);
    db.close();
  });

  it('«الخروج وحذفها» deletes this branch’s store only', async () => {
    await stored(1);
    await elsewhere(1);
    const { api } = await open();
    await answer('الخروج وحذفها');
    expect(signedOut(api)).toBe(true);
    const all = await names();
    expect(all).not.toContain(storeName(KEY));
    expect(all).toContain(storeName(ELSEWHERE));
  });
});
