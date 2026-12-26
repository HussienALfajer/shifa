// Second sweep of the audit of phase A, S-1 (spec A-05, "Data and privacy"; OD-321): a browser closed
// without «خروج» keeps the reception's day in plain text. The first read of the session finds it:
// nobody is signed in (401), or somebody else is, and what the day held goes; what was not sent
// stays, cut to it, for its own member; with nobody signed in, so does what the server refused and
// nobody has seen, until the day ends. A person still signed in keeps their day, and so does the
// clinic session behind a support tab that ended.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { dropLeftStores } from '../src/offline/lifetime.ts';
import {
  deleteStore,
  enqueue,
  markReviewed,
  openStore,
  outboxCount,
  pendingCommands,
  putSnapshot,
  readStored,
  resultsOf,
  type StoreKey,
  settle,
  storeName,
} from '../src/offline/store.ts';
import { AID } from './a04-support.ts';
import { E_BOOKED } from './a05-board-support.ts';
import { applied, commandOf, KEY, OTHER_CLINIC, snapshot } from './a05o-support.ts';
import { button, click, field, flush, renderShell, type } from './render.tsx';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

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

  it('keeps until the day ends what the server refused and nobody has seen (OD-185)', async () => {
    await left(KEY);
    let db = await openStore(KEY);
    const made = {
      conflict: commandOf('arrive', { appointmentId: E_BOOKED }),
      refused: commandOf('no_show', { appointmentId: E_BOOKED }),
      twice: commandOf('pay', {}),
      reviewed: commandOf('no_show', { appointmentId: E_BOOKED }),
      fine: commandOf('arrive', { appointmentId: E_BOOKED }),
    };
    for (const command of Object.values(made)) await enqueue(db, command, { number: null });
    const rejected = { outcome: 'rejected', rejected: { code: 'forbidden' } } as const;
    await settle(db, await pendingCommands(db), [
      applied(made.conflict.commandId, {
        outcome: 'conflict',
        conflict: {
          code: 'cancelled_online',
          detail: { byName: null, at: null, deviceLabel: null },
        },
      }),
      applied(made.refused.commandId, rejected),
      applied(made.twice.commandId, { notice: { code: 'overpaid_to_credit' } }),
      applied(made.reviewed.commandId, rejected),
      applied(made.fine.commandId),
    ]);
    await markReviewed(db, [{ commandId: made.reviewed.commandId, kind: 'rejected' }]);
    db.close();

    await open(fakeApi(null), '/sign-in');
    db = await openStore(KEY);
    const kept = [made.conflict, made.refused, made.twice].map((c) => c.commandId);
    expect((await resultsOf(db)).map((r) => r.commandId).sort()).toEqual(kept.sort());
    expect(await db.count('patients')).toBe(0);
    db.close();

    // At the first load of another day it goes.
    await dropLeftStores(null, Date.now() + 86_400_000);
    expect(await names()).toEqual([]);
  });

  it('goes when another person is signed in; their own stays', async () => {
    await left(COLLEAGUE);
    await left(KEY);
    await open(fakeApi({ ...SESSION, tenantId: KEY.tenantId, branchId: KEY.branchId }));
    expect(await names()).toEqual([storeName(KEY)]);
  });

  it('goes when somebody new sets up their account by a link, where no session is read', async () => {
    await left(COLLEAGUE, 1);
    const api = fakeApi(null);
    const session = { ...SESSION, tenantId: KEY.tenantId, branchId: KEY.branchId };
    api.answers['/api/auth/setup-link/view'] = () =>
      json(200, {
        clinicName: 'عيادة تجريبية',
        personName: 'موظف جديد',
        role: 'receptionist',
        phoneMasked: '••• 123',
        purpose: 'member_setup',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      });
    api.answers['/api/auth/setup-link/consume'] = () => {
      api.session = session;
      return json(200, session);
    };
    const shown = await renderShell('clinic', api, `/setup#${'a'.repeat(43)}`);
    ({ unmount } = shown);
    await flush(150);
    expect(await names()).toHaveLength(1);
    await type(field(shown.container, 'كلمة مرور جديدة'), 'كلمة-مرور-تجريبية-طويلة');
    await type(field(shown.container, 'أعد كتابة كلمة المرور'), 'كلمة-مرور-تجريبية-طويلة');
    await click(button(shown.container, 'حفظ والدخول'));
    await flush(150);
    // What the colleague had not sent waits for them, without the day around it.
    expect(await names()).toEqual([storeName(COLLEAGUE)]);
    const db = await openStore(COLLEAGUE);
    expect(await readStored(db)).toBeNull();
    db.close();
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
