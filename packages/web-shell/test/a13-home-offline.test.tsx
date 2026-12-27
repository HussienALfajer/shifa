// Slice A-13-03: the home page without a connection (spec A-13 criterion 23; screen contract rows
// "Offline"): the last answer stays with its hour, reception's device says its own day, and where there is
// neither the page says so; what waits is never guessed.
import 'fake-indexeddb/auto';
import { onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepDevice } from '../src/offline/device.ts';
import { deleteStore, openStore, putSnapshot } from '../src/offline/store.ts';
import { snapshot } from './a05o-support.ts';
import {
  clearHome,
  home,
  homeApi,
  homeText,
  item,
  linkTo,
  memberIn,
  OWNER_ALL,
  openHome,
  part,
  QUEUE,
  tilesOf,
} from './a13-home-support.ts';
import { ID, SHAHBA, until } from './a13-support.tsx';
import { flush, type Rendered } from './render.tsx';
import { type FakeApi, SESSION } from './support.ts';

const KEY = { tenantId: ID(1), branchId: SHAHBA.id, userId: SESSION.userId };
let shown: Rendered | undefined;
afterEach(async () => {
  vi.useRealTimers();
  await shown?.unmount();
  shown = undefined;
  clearHome();
  await deleteStore(KEY);
});

/** Nobody answers `GET /home`. */
const cut = (api: FakeApi) => {
  api.answers['/api/home'] = () => Promise.reject(new TypeError('Failed to fetch'));
};

async function keptDay(pulledAt: number) {
  keepDevice(KEY, { deviceId: ID(80), label: 'الاستقبال' });
  const db = await openStore(KEY);
  await putSnapshot(db, snapshot(), pulledAt);
  db.close();
}
const today = snapshot();

describe('without a connection', () => {
  it('the last answer stays with its hour, and comes back by itself', async () => {
    const api = homeApi(
      home({ queue: QUEUE, waiting: [item('requests')] }),
      ['receptionist'],
      SHAHBA.id,
    );
    const answer = api.answers['/api/home'];
    shown = await openHome(api);
    await until(() => homeText().includes('طلبات الحجز'), 'the page');
    cut(api);
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeText().includes('كما وصلت 10:49'), 'the hour');
    expect(document.body.textContent).toContain('غير متصل منذ لحظات:');
    expect(document.body.textContent).toContain('نعيد المحاولة وحدنا.');
    expect(tilesOf(part('اليوم'))).toHaveLength(5);
    expect(homeText()).toContain('يحتاج هذا القسم إلى الإنترنت');
    expect(homeText()).not.toContain('طلبات الحجز');
    expect(homeText()).not.toContain('حُدّثت');
    if (answer) api.answers['/api/home'] = answer;
    onlineManager.setOnline(false);
    await flush();
    onlineManager.setOnline(true);
    await until(() => homeText().includes('طلبات الحجز'), 'what waits');
    expect(document.body.textContent).not.toContain('غير متصل');
    expect(homeText()).toContain('حُدّثت 10:49');
  });

  it('nothing arrived and no device: said once, and no figure is made up', async () => {
    const api = homeApi(OWNER_ALL, ['owner'], SHAHBA.id);
    cut(api);
    shown = await openHome(api);
    await until(
      () => homeText().includes('لا اتصال بالإنترنت، ولا أرقام محفوظة على هذا الجهاز.'),
      'the note',
    );
    expect(tilesOf(part('اليوم'))).toEqual([]);
    expect(homeText()).toContain('المقبوض اليوميحتاج إلى الإنترنت');
    const amount = document.querySelector<HTMLButtonElement>('[data-slot="hidden-figure"] button');
    expect(amount?.disabled).toBe(true);
    // The way to the board is there: it works from the device.
    expect(linkTo('/queue')).not.toBeNull();
  });

  it('in «كل الفروع» the lines stay without a way to switch', async () => {
    const api = homeApi(OWNER_ALL);
    shown = await openHome(api);
    await until(() => homeText().includes('بنود تنتظرك'), 'the page');
    cut(api);
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeText().includes('كما وصلت'), 'the hour');
    expect(part('الفروع')?.querySelectorAll('button')).toHaveLength(0);
    expect(linkTo('/queue')).not.toBeNull();
  });
});

describe('reception’s device', () => {
  const at = Date.parse(today.now);

  it('says the day it keeps, until when, and names no patient', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: at });
    await keptDay(at - 60_000);
    const api = homeApi(home(), ['receptionist'], SHAHBA.id);
    api.session = {
      ...memberIn(SHAHBA.id, 'receptionist'),
      idleExpiresAt: new Date(at + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(at + 12 * 3_600_000).toISOString(),
    };
    cut(api);
    shown = await openHome(api);
    await until(() => homeText().includes('من هذا الجهاز، حتى'), 'the device’s day');
    expect(document.body.textContent).toContain('الدور يعمل من هذا الجهاز');
    const tiles = tilesOf(part('اليوم'));
    expect(tiles).toHaveLength(5);
    const waiting = today.cards.reduce((n, c) => n + c.counts.waiting, 0);
    expect(tiles[0]).toBe(`في الانتظار${String(waiting)}`);
    for (const p of today.patients) expect(homeText()).not.toContain(p.displayName);
  });

  it('a day that is over is not today’s', async () => {
    const later = at + 24 * 3_600_000;
    vi.useFakeTimers({ toFake: ['Date'], now: later });
    await keptDay(at);
    const api = homeApi(home(), ['receptionist'], SHAHBA.id);
    api.session = {
      ...memberIn(SHAHBA.id, 'receptionist'),
      idleExpiresAt: new Date(later + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(later + 12 * 3_600_000).toISOString(),
    };
    cut(api);
    shown = await openHome(api);
    await until(() => homeText().includes('ولا أرقام محفوظة على هذا الجهاز'), 'the note');
    expect(document.body.textContent).toContain('نعيد المحاولة وحدنا.');
  });
});
