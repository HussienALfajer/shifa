// Slice A-05-13 part 2 (spec A-05 criteria 22, 23, 26, 41; drawing `A05Board` `offline`,
// `syncing`, `synced`; I10, I11): when the internet drops, «الدور اليوم» keeps working on the
// device. A press that gets no answer is kept with the same command id and the board turns to the
// day the device holds: the banner «دون اتصال · منذ … · تغيير واحد بانتظار المزامنة», the card
// redrawn locally, a provisional «م15» with «رقم مؤقت», rows marked «بانتظار المزامنة»; what needs
// the network says so (the screens strip «غير معروف دون اتصال»; A-05-16 prints the doctor's list
// from the device);
// the search reads the device's store. When the link returns the outbox is sent in order, with the
// device named, and the banner says «متصل».
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore } from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import {
  BENCH_DEVICE,
  buttonNamed,
  cardOf,
  choose,
  closeBoard,
  openBoard,
  toasts,
} from './a05-board-bench.tsx';
import { BOOKED_NAME, E_BOOKED, LATE_NAME, NOW, Q_SAMER, SAMER } from './a05-board-support.ts';
import { atFixtureTime, banner, type OfflineBench, offlineApi, until } from './a05o-bench.tsx';
import { applied, changes, KEY } from './a05o-support.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

const COMMANDS = '/api/offline/commands';

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function openStored(): Promise<OfflineBench> {
  const bench = offlineApi();
  await openBoard(bench);
  await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the snapshot');
  await flush(150);
  return bench;
}

/** «التالي» pressed with the network cut: kept on the device. */
async function nextOffline(bench: OfflineBench) {
  bench.net.cut = true;
  await click(buttonNamed(cardOf(SAMER.name), 'التالي: 13'));
  await until(() => banner() !== null, 'the offline banner');
  await flush(100);
}

describe('the internet drops', () => {
  it('keeps «التالي» on the device and draws the day the device holds', async () => {
    const bench = await openStored();
    await nextOffline(bench);
    const shown = must(banner(), 'banner');
    expect(shown.dataset['state']).toBe('offline');
    expect(shown.textContent).toContain('دون اتصال');
    expect(shown.textContent).toContain('تغيير واحد بانتظار المزامنة');
    // 13 is in the room now; «التالي» names 14.
    expect(cardOf(SAMER.name).textContent).toContain('التالي: 14');
    expect(toasts()).toContain('نُودي الرقم 13');
  });

  it('marks an arrival made offline with «م15», «رقم مؤقت» and «بانتظار المزامنة»', async () => {
    const bench = await openStored();
    await nextOffline(bench);
    await click(buttonNamed(cardOf(SAMER.name), `حضر: ${BOOKED_NAME}`));
    await until(() => cardOf(SAMER.name).textContent.includes('م15'), 'the provisional number');
    const text = cardOf(SAMER.name).textContent;
    expect(text).toContain('رقم مؤقت');
    expect(text).toContain('بانتظار المزامنة');
    expect(must(banner(), 'banner').textContent).toContain('تغييران بانتظار المزامنة');
  });

  it('says what needs the network (the screens); the doctor’s list prints from the device', async () => {
    const bench = await openStored();
    await nextOffline(bench);
    const strip = must(document.querySelector('[data-testid="queue-screens"]'), 'strip');
    expect(strip.textContent).toContain('غير متصلة');
    expect(strip.textContent).not.toContain('متصلة الآن');
    expect(strip.textContent).not.toContain('اختبار');
    // A-05-16 (criterion 22): the list prints from the device, marked as printed offline.
    vi.stubGlobal('print', vi.fn());
    await choose(cardOf(SAMER.name), `إجراءات دور ${SAMER.name}`, 'طباعة');
    await until(
      () => document.querySelector('[data-testid="print-offline-line"]') !== null,
      'the offline list',
    );
    expect(document.querySelector('[data-testid="print-offline-line"]')?.textContent).toContain(
      'طُبعت دون اتصال',
    );
    expect(toasts()).not.toContain('يحتاج اتصالًا بالإنترنت');
  });

  it('searches today’s patients on the device: the text never leaves it', async () => {
    const bench = await openStored();
    await nextOffline(bench);
    const before = Object.keys(bench.lost).length;
    await type(field(document.body, 'ابحث في مرضى اليوم'), LATE_NAME.split(' ')[0] ?? '');
    await flush(500);
    const results = must(document.querySelector('[data-testid="queue-search"]'), 'search');
    expect(results.textContent).toContain(LATE_NAME);
    expect(Object.keys(bench.lost)).toHaveLength(before);
    expect(bench.lost['/api/queue/search']).toBeUndefined();
  });
});

describe('an outage of the server (OD-242)', () => {
  it('a write answered 503 is kept on the device with its own id, and reception goes on', async () => {
    const bench = await openStored();
    const away = () => json(503, { error: { code: 'service_unavailable', message: 'Error' } });
    const next = `/api/queue/${Q_SAMER}/next`;
    bench.api.answers[next] = away;
    bench.api.answers['/api/offline/changes'] = away;
    bench.api.answers[COMMANDS] = away;
    await click(buttonNamed(cardOf(SAMER.name), 'التالي: 13'));
    await until(() => banner()?.dataset['state'] === 'offline', 'the offline banner');
    const pressed = bench.api.bodies[next]?.[0] as { commandId: string };
    bench.api.answers['/api/offline/changes'] = () => json(200, changes([]));
    bench.api.answers[COMMANDS] = (body) => {
      const sent = body as { commands: { commandId: string }[] };
      return json(200, {
        serverTime: NOW,
        results: sent.commands.map((c) => applied(c.commandId)),
      });
    };
    window.dispatchEvent(new Event('online'));
    await until(() => banner()?.dataset['state'] === 'synced', '«متصل»');
    const sent = bench.api.bodies[COMMANDS]?.at(-1) as { commands: { commandId: string }[] };
    expect(sent.commands.map((c) => c.commandId)).toEqual([pressed.commandId]);
  });
});

describe('the link returns', () => {
  it('sends the outbox in order with the device and the press’s own id, then «متصل»', async () => {
    const bench = await openStored();
    await nextOffline(bench);
    await click(buttonNamed(cardOf(SAMER.name), `حضر: ${BOOKED_NAME}`));
    await until(() => cardOf(SAMER.name).textContent.includes('م15'), 'the arrival');
    const pressed = bench.lost[`/api/queue/${Q_SAMER}/next`]?.[0] as { commandId: string };
    bench.net.cut = false;
    window.dispatchEvent(new Event('online'));
    await until(() => (bench.api.bodies[COMMANDS] ?? []).length > 0, 'the upload');
    await until(() => banner()?.dataset['state'] === 'synced', '«متصل»');
    const sent = bench.api.bodies[COMMANDS]?.[0] as {
      deviceId: string;
      commands: { commandId: string; type: string; payload: Record<string, unknown> }[];
    };
    expect(sent.deviceId).toBe(BENCH_DEVICE.deviceId);
    expect(sent.commands.map((c) => c.type)).toEqual(['next', 'arrive']);
    expect(sent.commands[0]?.commandId).toBe(pressed.commandId);
    expect(sent.commands[1]?.payload).toMatchObject({
      appointmentId: E_BOOKED,
      provisionalTicketNumber: 15,
    });
    expect(must(banner(), 'banner').textContent).toContain('متصل');
  });
});
