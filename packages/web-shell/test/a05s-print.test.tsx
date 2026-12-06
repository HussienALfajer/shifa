// Slice A-05-16 part 1 (spec A-05 criteria 15, 22, 40, 41; SCH-30; drawings `A05WalkIn`
// `savedOffline` and the ticket «مؤقت»): offline, the device prints. «حفظ وطباعة» saves a walk-in
// and prints its ticket «مؤقت» with «م15»; an arrival made offline opens its ticket «مؤقت»; the
// day list («طباعة قائمة اليوم») prints one A4 sheet per doctor from the store, the numbers as the
// device shows them and the line «طُبعت دون اتصال».
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore } from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { buttonNamed, cardOf, closeBoard, openBoard } from './a05-board-bench.tsx';
import { BOOKED_NAME, DIMA, LATE_NAME, SAMER } from './a05-board-support.ts';
import { atFixtureTime, type OfflineBench, offlineApi, until } from './a05o-bench.tsx';
import { KEY } from './a05o-support.ts';
import { click, field, flush, type } from './render.tsx';

beforeEach(() => {
  atFixtureTime();
  vi.stubGlobal('print', vi.fn());
});

afterEach(async () => {
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function offlineBoard(): Promise<{ bench: OfflineBench; root: HTMLElement }> {
  const bench = offlineApi();
  const root = await openBoard(bench);
  await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the snapshot');
  await flush(150);
  bench.net.cut = true;
  window.dispatchEvent(new Event('offline'));
  await flush(100);
  return { bench, root };
}

const printed = (testid: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

describe('printing offline', () => {
  it('«حفظ وطباعة» saves the walk-in and prints its ticket «مؤقت»', async () => {
    const { root } = await offlineBoard();
    await click(buttonNamed(root, 'مراجع بدون موعد'));
    await until(() => printed('walk-in-offline') !== null, 'the offline drawer');
    const drawer = must(printed('queue-walk-in'), 'drawer');
    await type(field(drawer, 'ابحث عن المريض'), LATE_NAME.split(' ')[0] ?? '');
    await flush(100);
    await click(buttonNamed(drawer, 'اختيار'));
    await flush(60);
    await click(buttonNamed(drawer, 'حفظ وطباعة'));
    await until(() => printed('walk-in-saved-offline') !== null, 'saved offline');
    await until(
      () => (globalThis.print as unknown as { mock: { calls: unknown[] } }).mock.calls.length > 0,
      'print',
    );
    const text = document.body.textContent;
    expect(text).toContain('م15');
    expect(text).toContain('مؤقت');
  });

  it('an arrival made offline opens its ticket «مؤقت»', async () => {
    await offlineBoard();
    await click(buttonNamed(cardOf(SAMER.name), `حضر: ${BOOKED_NAME}`));
    await until(() => document.querySelector('[role="dialog"]') !== null, 'the ticket');
    const shown = must(document.querySelector<HTMLElement>('[role="dialog"]'), 'dialog');
    expect(shown.textContent).toContain('م15');
    expect(shown.textContent).toContain('مؤقت');
  });

  it('«طباعة قائمة اليوم» prints a sheet per doctor with the offline line', async () => {
    const { root } = await offlineBoard();
    await click(buttonNamed(root, 'طباعة قائمة اليوم'));
    await until(() => printed('queue-print-day') !== null, 'the day list');
    const sheet = must(printed('queue-print-day'), 'sheet');
    expect(sheet.textContent).toContain(SAMER.name);
    expect(sheet.textContent).toContain(DIMA.name);
    expect(sheet.querySelectorAll('[data-testid="print-offline-line"]')).toHaveLength(2);
    expect(sheet.textContent).toContain('طُبعت دون اتصال · 10:40');
  });
});
