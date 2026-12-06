// Slice A-05-13 part 2 (spec A-05 criteria 22, 41; drawing `A05WalkIn` `offline` and
// `savedOffline`; contract row "«مراجع بدون موعد» Offline"): offline, «مراجع بدون موعد» works from
// the device's store: the patient found among today's charts, the doctors in a shift now from the
// cards (a doctor before their shift disabled), the walk-in saved on the device with «م15» and
// «رقم مؤقت»; a new chart is registered as `register_patient` with «م-0001» and the walk-in names
// it by that command's id. Nothing is sent until the link returns.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, openStore, pendingCommands } from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { buttonNamed, closeBoard, openBoard, radioWith } from './a05-board-bench.tsx';
import { DIMA, LATE_NAME, SAMER } from './a05-board-support.ts';
import { atFixtureTime, type OfflineBench, offlineApi, until } from './a05o-bench.tsx';
import { KEY } from './a05o-support.ts';
import { NEW_PHONE } from './a05w-support.ts';
import { click, field, flush, type } from './render.tsx';

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const drawer = () =>
  must(document.querySelector<HTMLElement>('[data-testid="queue-walk-in"]'), 'walk-in drawer');

async function openOffline(extra: string[] = []): Promise<OfflineBench> {
  const bench = offlineApi();
  const session = bench.api.session;
  if (session) session.permissions = [...session.permissions, ...extra];
  const root = await openBoard(bench);
  await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the snapshot');
  await flush(150);
  bench.net.cut = true;
  window.dispatchEvent(new Event('offline'));
  await flush(100);
  await click(buttonNamed(root, 'مراجع بدون موعد'));
  await until(
    () => document.querySelector('[data-testid="walk-in-offline"]') !== null,
    'the offline drawer',
  );
  return bench;
}

async function queued() {
  const db = await openStore(KEY);
  const list = await pendingCommands(db);
  db.close();
  return list;
}

describe('«مراجع بدون موعد» offline', () => {
  it('offers the doctors in a shift now from the store, the one before its shift disabled', async () => {
    await openOffline();
    const samer = radioWith(drawer(), SAMER.name);
    const dima = radioWith(drawer(), DIMA.name);
    expect(samer.getAttribute('aria-disabled') ?? samer.getAttribute('data-disabled')).not.toBe(
      'true',
    );
    expect(
      dima.hasAttribute('data-disabled') || dima.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    expect(drawer().textContent).toContain('دون اتصال');
  });

  it('saves a walk-in of a chart of today on the device with «م15» and «رقم مؤقت»', async () => {
    const bench = await openOffline();
    await type(field(drawer(), 'ابحث عن المريض'), LATE_NAME.split(' ')[0] ?? '');
    await flush(100);
    await click(buttonNamed(drawer(), 'اختيار'));
    await flush(60);
    await click(buttonNamed(drawer(), 'حفظ على الجهاز'));
    await until(
      () => document.querySelector('[data-testid="walk-in-saved-offline"]') !== null,
      'saved offline',
    );
    const saved = drawer().textContent;
    expect(saved).toContain('م15');
    expect(saved).toContain('رقم مؤقت');
    const [walkIn] = await queued();
    expect(walkIn?.command.type).toBe('add_walk_in');
    expect(walkIn?.command.payload).toMatchObject({
      doctorMemberId: SAMER.memberId,
      provisionalTicketNumber: 15,
    });
    expect(String(walkIn?.command.payload.provisionalToken)).toMatch(/^p20261203[\w-]{22}$/);
    expect(bench.lost['/api/queue/walk-ins']).toBeUndefined();
  });

  it('registers a new chart offline («م-0001») and names it in the walk-in', async () => {
    await openOffline(['patients.manage']);
    await click(buttonNamed(drawer(), 'تسجيل سريع'));
    await type(field(drawer(), 'الاسم الأول'), 'سامي');
    await type(field(drawer(), 'الكنية'), 'العلي');
    await type(field(drawer(), 'هاتف التواصل'), NEW_PHONE);
    await type(field(drawer(), 'العمر بالسنوات'), '41');
    await click(radioWith(drawer(), 'ذكر'));
    await flush(400);
    await click(buttonNamed(drawer(), 'حفظ على الجهاز'));
    await until(
      () => document.querySelector('[data-testid="walk-in-saved-offline"]') !== null,
      'saved offline',
    );
    expect(drawer().textContent).toContain('م-0001');
    const [chart, walkIn] = await queued();
    expect(chart?.command.type).toBe('register_patient');
    expect(chart?.command.payload).toMatchObject({ provisionalFileNumber: 1 });
    expect(walkIn?.command.type).toBe('add_walk_in');
    expect(walkIn?.command.payload.patientRef).toBe(chart?.command.commandId);
  });
});
