// Slice A-05-16 (OD-183; spec A-05 criterion 23; contract row "Sync"): an upload the server refuses
// (a 400 chunk, 403 `forbidden`: anything but a network error, a 5xx, 401 or `device_mismatch`)
// stops and says so on «العمل دون اتصال», with the reason's code; it is not tried again by itself.
// «إعادة المحاولة» sends once more; «حذفها من الجهاز» asks first, then empties the outbox.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, enqueue, openStore, outboxCount } from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { buttonNamed, closeBoard } from './a05-board-bench.tsx';
import { Q_SAMER } from './a05-board-support.ts';
import { atFixtureTime, type OfflineBench, offlineApi, until } from './a05o-bench.tsx';
import { commandOf, KEY } from './a05o-support.ts';
import { flush, renderShell } from './render.tsx';
import { errorAnswer } from './support.ts';

const COMMANDS = '/api/offline/commands';
let unmount: (() => Promise<void>) | undefined;

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
});

async function refusedWith(status: number, code: string): Promise<OfflineBench> {
  const db = await openStore(KEY);
  await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
  await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
  db.close();
  const bench = offlineApi();
  bench.api.answers[COMMANDS] = () => errorAnswer(status, code);
  const shown = await renderShell('clinic', bench.api, '/queue/offline');
  unmount = shown.unmount;
  await until(() => document.querySelector('[data-testid="refused"]') !== null, 'refused');
  return bench;
}

const callout = () => must(document.querySelector<HTMLElement>('[data-testid="refused"]'), 'r');
const tries = (bench: OfflineBench) => (bench.api.bodies[COMMANDS] ?? []).length;
const pending = async () => {
  const db = await openStore(KEY);
  const n = await outboxCount(db);
  db.close();
  return n;
};

describe('an upload the server refuses', () => {
  it.each([
    [400, 'validation_failed'],
    [403, 'forbidden'],
  ])('a %i %s stops, says so and is not tried again', async (status, code) => {
    const bench = await refusedWith(status, code);
    expect(callout().textContent).toContain('رفض الخادم التغييرات غير المرسلة');
    expect(callout().textContent).toContain('لم تُرسل تغييران');
    expect(callout().textContent).toContain(code);
    const once = tries(bench);
    await flush(2_500);
    expect(tries(bench)).toBe(once);
    expect(await pending()).toBe(2);
  });

  it('«إعادة المحاولة» sends once more', async () => {
    const bench = await refusedWith(400, 'validation_failed');
    const once = tries(bench);
    buttonNamed(callout(), 'إعادة المحاولة').click();
    await until(() => tries(bench) === once + 1, 'the retry');
    await flush(500);
    expect(tries(bench)).toBe(once + 1);
  });

  it('«حذفها من الجهاز» asks first, then empties the outbox', async () => {
    await refusedWith(403, 'forbidden');
    buttonNamed(callout(), 'حذفها من الجهاز').click();
    await flush(100);
    const asked = must(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'dialog');
    expect(asked.textContent).toContain('حذف تغييران من هذا الجهاز؟');
    buttonNamed(asked, 'حذفها من الجهاز').click();
    await until(() => document.querySelector('[data-testid="refused"]') === null, 'gone');
    expect(await pending()).toBe(0);
  });
});
