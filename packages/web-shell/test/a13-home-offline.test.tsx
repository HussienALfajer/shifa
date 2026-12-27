// Slice A-13-03: the home page without a connection (spec A-13 criterion 23; screen contract rows
// "Offline"): the last answer stays with its hour, reception's device says its own day, and where there is
// neither the page says so; what waits is never guessed.
import 'fake-indexeddb/auto';
import { onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepDevice } from '../src/offline/device.ts';
import { clearOutbox, deleteStore, enqueue, openStore, putSnapshot } from '../src/offline/store.ts';
import { SUPPORT_SESSION } from './a02c-support.ts';
import { applied, changes, commandOf, snapshot } from './a05o-support.ts';
import {
  clearHome,
  home,
  homeApi,
  homeReads,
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
import { ID, named, SHAHBA, until } from './a13-support.tsx';
import { click, flush, type Rendered } from './render.tsx';
import { type FakeApi, json, SESSION } from './support.ts';

const KEY = { tenantId: ID(1), branchId: SHAHBA.id, userId: SESSION.userId };
const SUPPORT_AS = { platformAdmin: true, support: SUPPORT_SESSION.support } as const;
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
  await putSnapshot(db, { ...snapshot(), now: new Date(pulledAt).toISOString() }, pulledAt);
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

  it('a probe under way does not blink back to loading, and the minutes go on', async () => {
    const api = homeApi(OWNER_ALL, ['owner'], SHAHBA.id);
    cut(api);
    shown = await openHome(api);
    await until(() => homeText().includes('ولا أرقام محفوظة على هذا الجهاز'), 'the note');
    let fail: () => void = () => undefined;
    api.answers['/api/home'] = () =>
      new Promise((_done, reject) => {
        fail = () => {
          reject(new TypeError('Failed to fetch'));
        };
      });
    const before = homeReads(api).length;
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeReads(api).length > before, 'the probe');
    await flush();
    for (const when of ['under way', 'failed']) {
      expect(homeText(), when).toContain('ولا أرقام محفوظة على هذا الجهاز');
      expect(document.body.textContent, when).toContain('غير متصل منذ');
      expect(document.querySelector('[data-slot="skeleton"]'), when).toBeNull();
      fail();
      await flush();
    }
  });

  it('a support session asks again only at its press', async () => {
    const api = homeApi(OWNER_ALL, ['owner']);
    const answer = api.answers['/api/home'];
    if (api.session) api.session = { ...api.session, ...SUPPORT_AS };
    cut(api);
    shown = await openHome(api);
    await until(() => document.body.textContent.includes('غير متصل منذ'), 'the strip');
    expect(document.body.textContent).not.toContain('نعيد المحاولة وحدنا');
    if (answer) api.answers['/api/home'] = answer;
    await click(named('إعادة المحاولة'));
    await until(() => homeText().includes('طلبات الحجز'), 'the page');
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

  it('older than the page’s last answer: that answer stays', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: at });
    await keptDay(at - 3 * 3_600_000);
    const api = homeApi(
      home({ queue: QUEUE, generatedAt: new Date(at - 60_000).toISOString() }),
      ['receptionist'],
      SHAHBA.id,
    );
    api.session = {
      ...memberIn(SHAHBA.id, 'receptionist'),
      idleExpiresAt: new Date(at + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(at + 12 * 3_600_000).toISOString(),
    };
    shown = await openHome(api);
    await until(() => tilesOf(part('اليوم')).length === 5, 'the day');
    cut(api);
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => document.body.textContent.includes('الدور يعمل من هذا الجهاز'), 'the device');
    expect(homeText()).toContain('كما وصلت');
    expect(homeText()).not.toContain('من هذا الجهاز، حتى');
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

describe('what reception wrote without a connection', () => {
  const at = Date.parse(today.now);
  const pending = async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: at });
    await keptDay(at - 60_000);
    const [first] = snapshot().appointments;
    if (!first) throw new Error('no appointment');
    const command = commandOf('arrive', { appointmentId: first.id });
    const db = await openStore(KEY);
    await enqueue(db, command, { number: null });
    db.close();
    const api = homeApi(home({ queue: QUEUE }), ['receptionist'], SHAHBA.id);
    api.session = {
      ...memberIn(SHAHBA.id, 'receptionist'),
      idleExpiresAt: new Date(at + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(at + 12 * 3_600_000).toISOString(),
    };
    api.answers['/api/offline/snapshot'] = () => json(200, snapshot());
    api.answers['/api/offline/changes'] = () => json(200, changes([]));
    return { api, command };
  };

  it('goes from the home page, and the day is read again after it', async () => {
    const { api, command } = await pending();
    api.answers['/api/offline/commands'] = () =>
      json(200, { serverTime: today.now, results: [applied(command.commandId)] });
    shown = await openHome(api);
    await until(() => api.calls.includes('POST /api/offline/commands'), 'the sending');
    expect(api.bodies['/api/offline/commands']).toMatchObject([
      { commands: [{ commandId: command.commandId }] },
    ]);
    await until(() => homeReads(api).length > 1, 'the day after it');
  });

  it('sent by another tab meanwhile: the page stops asking', async () => {
    const { api, command } = await pending();
    const bind: { answer?: () => void } = {};
    api.answers['/api/devices'] = (body) =>
      new Promise((done) => {
        bind.answer = () => {
          done(json(200, body));
        };
      });
    shown = await openHome(api);
    await until(() => api.calls.includes('POST /api/devices'), 'the device asked for');
    const db = await openStore(KEY);
    await clearOutbox(db);
    db.close();
    bind.answer?.();
    await until(() => homeReads(api).length > 1, 'the day after it');
    await until(() => document.querySelector('[data-testid="offline-banner"]') === null, 'the end');
    expect(api.bodies['/api/offline/commands']).toBeUndefined();
    expect(command.commandId).not.toBe('');
  });

  it('a device the server does not know: asked for, and said while the changes wait', async () => {
    const { api } = await pending();
    api.answers['/api/devices'] = () =>
      json(403, { error: { code: 'device_mismatch', message: 'x' } });
    shown = await openHome(api);
    const dialog = () => document.querySelector('[role="dialog"]');
    await until(() => dialog() !== null, 'the question');
    // A refresh of the page does not take the question away.
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeReads(api).length > 1, 'a refresh');
    await flush(50);
    expect(dialog()).not.toBeNull();
    await click(named('لاحقًا'));
    await until(() => document.body.textContent.includes('الجهاز غير مسجّل'), 'the words');
  });

  it('refused by the server: the home page says so and leads to them', async () => {
    const { api } = await pending();
    api.answers['/api/offline/commands'] = () =>
      json(403, { error: { code: 'device_revoked', message: 'x' } });
    shown = await openHome(api);
    await until(() => document.body.textContent.includes('التفاصيل'), 'the words');
    await click(named('التفاصيل'));
    await until(() => shown?.router.state.location.pathname === '/queue/offline', 'the page');
  });
});
