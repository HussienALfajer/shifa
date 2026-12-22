// Slice A-05-16 review fixes. (B1) after a real sync the appointment cancelled online has left the
// doctor's card, and «مراجع بدون موعد» still names its doctor (by the appointment's row of the
// day). (B2) an offline walk-in reprinted from the drawer prints again from the store. (L2) «الخروج
// وحذفها» deletes this clinic's stores only; another clinic's, kept with its changes, stays.
// (L3) a result keeps a chart's names and id, never its phones. (L5) a 4xx that is not the API's
// refusal (a proxy's page, 429) is tried again, not stopped.
import 'fake-indexeddb/auto';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShellClient } from '../src/client.ts';
import { upload } from '../src/offline/outbox.ts';
import {
  deleteStore,
  enqueue,
  openStore,
  outboxCount,
  resultsOf,
  settle,
  storeName,
} from '../src/offline/store.ts';
import { sessionQueryKey, signOut } from '../src/session.ts';
import { must } from './a03-support.ts';
import { buttonNamed, closeBoard, openBoard } from './a05-board-bench.tsx';
import { BOOKED, E_LATE, LATE_NAME, NOW, Q_SAMER, SAMER, samerCard } from './a05-board-support.ts';
import { atFixtureTime, offlineApi, until } from './a05o-bench.tsx';
import {
  applied,
  clientOn,
  commandOf,
  DEVICE,
  fetchBench,
  KEY,
  OTHER_CLINIC,
  snapshot,
} from './a05o-support.ts';
import { NEW_PHONE } from './a05w-support.ts';
import { click, field, flush, renderShell, type } from './render.tsx';
import { json, SESSION } from './support.ts';

const COMMANDS = '/api/offline/commands';
const TOKEN = 'p20261203AAAAAAAAAAAAAAAAAAAAAA';
let unmount: (() => Promise<void>) | undefined;

beforeEach(() => {
  atFixtureTime();
  vi.stubGlobal('print', vi.fn());
});

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  await closeBoard();
  await deleteStore(KEY);
  await deleteStore(OTHER_CLINIC);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('(B1) an arrival on an appointment cancelled online, after the pull', () => {
  it('offers «مراجع بدون موعد» with the appointment’s doctor', async () => {
    const db = await openStore(KEY);
    await enqueue(
      db,
      commandOf('arrive', {
        appointmentId: E_LATE,
        provisionalTicketNumber: 15,
        provisionalToken: TOKEN,
      }),
      { number: null },
    );
    db.close();
    const bench = offlineApi();
    // The server's day: the appointment cancelled, off the card.
    const shot = snapshot();
    shot.cards = [samerCard({ notArrived: [BOOKED], notArrivedCount: 1 }), ...shot.cards.slice(1)];
    shot.appointments = shot.appointments.map((a) =>
      a.id === E_LATE ? { ...a, status: 'cancelled', queueId: null } : a,
    );
    bench.api.answers['/api/offline/snapshot'] = () => json(200, shot);
    bench.api.answers[COMMANDS] = (body) => {
      const sent = body as { commands: { commandId: string }[] };
      return json(200, {
        serverTime: NOW,
        results: sent.commands.map((c) => ({
          ...applied(c.commandId),
          outcome: 'conflict',
          conflict: {
            code: 'cancelled_online',
            detail: { byName: null, at: null, deviceLabel: null },
          },
        })),
      });
    };
    const shown = await renderShell('clinic', bench.api, '/queue/offline');
    unmount = shown.unmount;
    const after = () =>
      must(document.querySelector<HTMLElement>('[data-testid="after-sync"]'), 'a');
    await until(() => document.querySelector('[data-testid="after-sync"]') !== null, 'after');
    await until(() => after().textContent.includes(LATE_NAME), 'the name');
    await click(buttonNamed(after(), 'مراجع بدون موعد'));
    await until(() => 'walkIn' in shown.router.state.location.search, 'the walk-in');
    const search = shown.router.state.location.search as Record<string, unknown>;
    expect(search['walkIn']).toBe(SAMER.memberId);
    expect(typeof search['patient']).toBe('string');
  });
});

describe('(B2) a walk-in saved offline, reprinted from the drawer', () => {
  it('prints again from the store', async () => {
    const bench = offlineApi();
    const root = await openBoard(bench);
    await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the snapshot');
    await flush(150);
    bench.net.cut = true;
    window.dispatchEvent(new Event('offline'));
    await flush(100);
    await click(buttonNamed(root, 'مراجع بدون موعد'));
    await until(() => document.querySelector('[data-testid="walk-in-offline"]') !== null, 'd');
    const drawer = must(document.querySelector<HTMLElement>('[data-testid="queue-walk-in"]'), 'd');
    await type(field(drawer, 'ابحث عن المريض'), LATE_NAME.split(' ')[0] ?? '');
    await flush(100);
    await click(buttonNamed(drawer, 'اختيار'));
    await flush(60);
    await click(buttonNamed(drawer, 'حفظ وطباعة'));
    await until(() => vi.mocked(globalThis.print).mock.calls.length === 1, 'the first print');
    await click(buttonNamed(drawer, 'إعادة طباعة'));
    await until(() => vi.mocked(globalThis.print).mock.calls.length === 2, 'the reprint');
    expect(document.body.textContent).toContain('م15');
  });
});

describe('(L2) «الخروج وحذفها»', () => {
  it('deletes this clinic’s store and keeps another clinic’s with its changes', async () => {
    for (const key of [KEY, OTHER_CLINIC]) {
      const db = await openStore(key);
      await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
      db.close();
    }
    const queryClient = new QueryClient();
    queryClient.setQueryData(sessionQueryKey, {
      kind: 'signed-in',
      session: { ...SESSION, tenantId: KEY.tenantId, branchId: KEY.branchId },
    });
    const shell = createShellClient({
      origin: 'https://clinic.test',
      fetch: () => Promise.resolve(new Response(null, { status: 204 })),
    });
    await signOut(shell, queryClient, undefined, true);
    const names = (await indexedDB.databases()).map((d) => d.name);
    expect(names).not.toContain(storeName(KEY));
    expect(names).toContain(storeName(OTHER_CLINIC));
    const other = await openStore(OTHER_CLINIC);
    expect(await outboxCount(other)).toBe(1);
    other.close();
  });
});

describe('(L3) a result kept on the device', () => {
  it('keeps the chart’s names and id, not its phones', async () => {
    const db = await openStore(KEY);
    const chart = commandOf('register_patient', {
      patient: {
        id: crypto.randomUUID(),
        givenName: 'سامي',
        fatherName: null,
        familyName: 'العلي',
        contactPhone: NEW_PHONE,
        sex: 'male',
        age: { value: 41, unit: 'years' },
        acknowledgedCandidateIds: [],
      },
      provisionalFileNumber: 1,
    } as never);
    const seq = await enqueue(db, chart, { number: null });
    await settle(
      db,
      [{ seq, command: chart, view: { number: null }, queuedAt: 0 }],
      [applied(chart.commandId)],
    );
    const [kept] = await resultsOf(db);
    db.close();
    expect(kept?.command.payload.patient).toEqual({
      id: chart.payload.patient?.id,
      givenName: 'سامي',
      fatherName: null,
      familyName: 'العلي',
    });
    expect(JSON.stringify(kept)).not.toContain(NEW_PHONE);
  });
});

describe('(L5) a 4xx that is not the API’s refusal', () => {
  it.each([
    ['a proxy’s page', () => new Response('<html>blocked</html>', { status: 403 })],
    ['too many requests', () => new Response(null, { status: 429 })],
  ])('%s is tried again, not stopped', async (_, answer) => {
    const db = await openStore(KEY);
    await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
    const bench = fetchBench();
    bench.answers[COMMANDS] = answer;
    const outcome = await upload(clientOn(bench), db, { deviceId: DEVICE, lockName: 'l5' });
    expect(outcome).toEqual({ kind: 'retry' });
    expect(await outboxCount(db)).toBe(1);
    db.close();
  });
});
