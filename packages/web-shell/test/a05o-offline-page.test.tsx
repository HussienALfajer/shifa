// Slice A-05-13 part 2 (drawing `A05Sync` `offline` and `pending`; I12, I15; contract row "What
// works offline, pending, storage"): «العمل دون اتصال» lists what works on this device offline and
// what needs the network, the changes waiting to be sent in the order made (time, the change in
// words, its number; no patient name), and the storage line: persistent with the last snapshot's
// time, or not («قد يحذف المتصفح البيانات»). A role without `queue.offline` is told it is not
// offered.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, enqueue, openStore } from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { boardApi, closeBoard } from './a05-board-bench.tsx';
import { BOOKED_NAME, E_BOOKED, Q_SAMER } from './a05-board-support.ts';
import { atFixtureTime, offlineApi, until } from './a05o-bench.tsx';
import { commandOf, KEY } from './a05o-support.ts';
import { flush, renderShell } from './render.tsx';
import { json } from './support.ts';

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
  vi.unstubAllGlobals();
});

function storage(persisted: boolean) {
  vi.stubGlobal('navigator', {
    userAgent: navigator.userAgent,
    storage: {
      persisted: () => Promise.resolve(persisted),
      persist: () => Promise.resolve(persisted),
    },
  });
}

async function openPage(bench = offlineApi()) {
  const rendered = await renderShell('clinic', bench.api, '/queue/offline');
  unmount = rendered.unmount;
  await flush(150);
  return bench;
}

const page = () =>
  must(document.querySelector<HTMLElement>('[data-testid="queue-offline"]'), 'page');

describe('«العمل دون اتصال»', () => {
  it('lists what works offline and what needs the network', async () => {
    storage(true);
    await openPage();
    await until(() => document.querySelector('[data-testid="queue-offline"]') !== null, 'page');
    const text = page().textContent;
    expect(text).toContain('ما يعمل دون اتصال على هذا الجهاز');
    expect(text).toContain('إضافة مراجع بدون موعد برقم دور مؤقت');
    expect(text).toContain('يحتاج الاتصال');
    expect(text).toContain('الحجز وتغيير المواعيد');
  });

  it('lists the pending changes in order, with their numbers and no patient name', async () => {
    storage(true);
    const db = await openStore(KEY);
    await enqueue(
      db,
      commandOf('next', { queueId: Q_SAMER, appointmentId: null, doneAppointmentId: null }),
      {
        number: '13',
      },
    );
    await enqueue(db, commandOf('arrive', { appointmentId: E_BOOKED }), { number: 'م15' });
    db.close();
    const bench = offlineApi();
    // The server takes nothing yet (a 5xx): the changes stay pending.
    bench.api.answers['/api/offline/commands'] = () =>
      json(503, { error: { code: 'unavailable', message: 'Error' } });
    await openPage(bench);
    await until(
      () => document.querySelector('[data-testid="pending-list"]') !== null,
      'the pending list',
    );
    const rows = [...document.querySelectorAll('[data-testid="pending-list"] li')].map(
      (li) => li.textContent,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('التالي');
    expect(rows[0]).toContain('الرقم 13');
    expect(rows[1]).toContain('حضر');
    expect(rows[1]).toContain('الرقم م15');
    expect(page().textContent).toContain('بانتظار المزامنة · 2');
    expect(page().textContent).not.toContain(BOOKED_NAME);
  });

  it('says the storage is persistent, with the last snapshot’s time', async () => {
    storage(true);
    await openPage();
    await until(() => document.querySelector('[data-testid="storage-line"]') !== null, 'storage');
    expect(page().textContent).toContain('التخزين الدائم مفعّل · آخر تحديث 10:40');
  });

  it('says when the browser may delete the data', async () => {
    storage(false);
    await openPage();
    await until(() => document.querySelector('[data-testid="storage-line"]') !== null, 'storage');
    expect(page().textContent).toContain('قد يحذف المتصفح البيانات');
  });

  it('tells a role without queue.offline that it is not offered', async () => {
    const bench = boardApi('accountant');
    await openPage(bench as never);
    expect(document.body.textContent).toContain('العمل دون اتصال غير متاح لدورك');
  });
});
