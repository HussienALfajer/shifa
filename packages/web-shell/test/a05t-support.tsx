// Slice A-05-12: what the public-page tests share. A fake `fetch` answering by method and path
// (the pages call the global `fetch` on their own origin's `/api`), fixtures typed from the
// contracts (a contract change breaks them), and `mount()` rendering into the document under
// React's act(). Synthetic names only (`@shifa/testing` lists, as the drawings).
import type {
  PublicQueueStatus,
  QueueCard,
  QueueEntry,
  QueueToday,
  ScreenState,
  Ticket,
} from '@shifa/contracts';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export const TOKEN = 'Qm7xK2pV9cR4sLw8Zt1bNa';
export const DEVICE_TOKEN = `v1.6f1c1a52-2b8e-4b51-9a0e-6c2d1f0a7e11.0b9d3f6e-8a4c-4f2d-b1e7-3c5a9d8e2f40.${'a'.repeat(43)}.${'b'.repeat(43)}`;
export const POLL_TOKEN = 'p'.repeat(43);
export const BRANCH = '7a1d2c3b-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

export interface Call {
  method: string;
  url: string;
  headers: Headers;
  body: unknown;
  credentials: RequestCredentials | undefined;
}

export type Answer = (call: Call) => Response | Promise<Response>;

/** JSON response. */
export const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

export const error = (status: number, code: string): Response =>
  json(status, { error: { code, message: code } });

/**
 * Stubs the global fetch: `answers['GET /api/screen/state']` answers; a missing route answers 599
 * (the test fails on it). Every call is recorded with its headers and parsed body.
 */
export function fakeFetch(answers: Record<string, Answer>) {
  const calls: Call[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? 'GET').toUpperCase();
    const raw = init?.body;
    const call: Call = {
      method,
      url,
      headers: new Headers(init?.headers),
      body: typeof raw === 'string' ? (JSON.parse(raw) as unknown) : undefined,
      credentials: init?.credentials,
    };
    calls.push(call);
    const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0] ?? '';
    const answer = answers[`${method} ${path}`];
    if (!answer) return new Response('no fake answer', { status: 599 });
    return answer(call);
  });
  vi.stubGlobal('fetch', fn);
  return { calls, answers, fn };
}

export interface Mounted {
  container: HTMLElement;
  unmount: () => Promise<void>;
}

export async function mount(node: ReactNode): Promise<Mounted> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(node);
    await Promise.resolve();
  });
  return {
    container,
    unmount: async () => {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      container.remove();
    },
  };
}

/** Advances the timers by `ms` (fake ones, or real time) and lets React and promises settle. */
export async function advance(ms: number): Promise<void> {
  await act(async () => {
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(ms);
    else
      await new Promise((resolve) => {
        setTimeout(resolve, ms);
      });
  });
}

/** Lets pending promises settle without moving the clock. */
export const settle = () => advance(0);

export const text = (el: Element | null | undefined) => el?.textContent.replace(/\s+/g, ' ') ?? '';

// ---------------------------------------------------------------------------------------------
// Fixtures (Wednesday 2 December 2026, Aleppo, UTC+3: 07:40Z is 10:40 there).

export const NOW = '2026-12-02T07:40:00.000Z';

export const status = (over: Partial<PublicQueueStatus> = {}): PublicQueueStatus => ({
  clinicName: 'مجمع النجار الطبي',
  branchName: 'فرع الشهباء',
  label: 'د. سامر حداد · العيادة 3',
  state: 'waiting',
  ticketNumber: 14,
  nowNumber: 12,
  ahead: 2,
  expectedAt: '2026-12-02T08:00:00.000Z',
  delayMinutes: null,
  clinicPhone: '+963212223344',
  refreshSeconds: 20,
  provisionalOrigin: false,
  ...over,
});

const column = (over: Partial<ScreenState['columns'][number]>) => ({
  label: 'العيادة 1',
  doctorName: 'د. لينا العلي',
  state: 'live' as const,
  startsAt: null,
  nowNumber: 8,
  next: [9, 10, 11],
  delayMinutes: null,
  waitingCount: 3,
  ...over,
});

export const CALL_A = '1c0e7f3a-0000-4000-8000-00000000000a';
export const CALL_B = '1c0e7f3a-0000-4000-8000-00000000000b';
export const CALL_C = '1c0e7f3a-0000-4000-8000-00000000000c';

export const screenState = (over: Partial<ScreenState> = {}): ScreenState => ({
  clinicName: 'مجمع النجار الطبي',
  branchName: 'فرع الشهباء',
  timeZone: 'Asia/Damascus',
  now: NOW,
  columns: [
    column({}),
    column({
      label: 'العيادة 2',
      doctorName: 'د. باسل الخطيب',
      nowNumber: 3,
      next: [6, 4, 5],
      delayMinutes: 15,
    }),
    column({
      label: 'العيادة 3',
      doctorName: 'د. سامر حداد',
      nowNumber: 12,
      next: [13, 15, 14],
      waitingCount: 4,
    }),
    column({
      label: 'العيادة 4',
      doctorName: 'د. ديما الأحمد',
      state: 'before',
      startsAt: '2026-12-02T08:00:00.000Z',
      nowNumber: null,
      next: [1],
      waitingCount: 1,
    }),
  ],
  lastCalls: [
    // Two minutes old: shown in the strip, never flashed.
    {
      callId: CALL_A,
      ticketNumber: 12,
      label: 'العيادة 3',
      at: '2026-12-02T07:38:00.000Z',
      recall: false,
      phraseKey: null,
      undone: false,
      reported: false,
    },
  ],
  nextShift: null,
  voice: null,
  checkIn: null,
  ...over,
});

export const ticket = (over: Partial<Ticket> = {}): Ticket => ({
  clinicName: 'مجمع النجار الطبي',
  branchName: 'فرع الشهباء',
  label: 'د. سامر حداد · العيادة 3',
  ticketNumber: 14,
  ahead: 2,
  expectedAt: '2026-12-02T07:40:00.000Z',
  printedAt: '2026-12-02T07:22:00.000Z',
  width: '80',
  url: `https://clinic.example.test/q/${TOKEN}`,
  provisional: false,
  copy: false,
  optIn: null,
  ...over,
});

const patient = (n: number) => ({
  id: `5e0c9a1b-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`,
  displayName: `ريم أحمد ${String(n)}`,
  fileNumber: `F-${String(10_950 + n)}`,
  ageYears: 30,
  noShowCount: 0,
});

const entry = (n: number, status: QueueEntry['status']): QueueEntry =>
  ({
    appointmentId: `9a8b7c6d-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`,
    ticketNumber: n,
    status,
    source: 'phone',
    patient: patient(n),
    type: { id: '3d2c1b0a-0000-4000-8000-000000000001', name: 'كشف' },
    slotStart: null,
    arrivedAt: '2026-12-02T07:00:00.000Z',
    calledAt: null,
    inRoomSince: status === 'in_room' ? '2026-12-02T07:35:00.000Z' : null,
    expectedAt: null,
    ahead: null,
    marks: [],
    recallCount: 0,
    noShowBy: null,
    noShowAt: null,
  }) as unknown as QueueEntry;

const CALL_REST = { deviceLabel: 'استقبال-1', phraseKey: null, confirm: null };

/** One doctor's card: `now` in the room and `waiting` numbers, a room unless `room` is null. */
export function card(
  over: {
    queueId?: string;
    doctor?: string;
    room?: string | null;
    state?: QueueCard['state'];
    now?: number | null;
    waiting?: number[];
    delay?: number | null;
    lastCall?: { number: number; at: string } | null;
    start?: string;
  } = {},
): QueueCard {
  const waiting = over.waiting ?? [13, 15, 14, 16];
  const room = over.room === undefined ? 'العيادة 3' : over.room;
  return {
    queueId: over.queueId ?? '0b9d3f6e-8a4c-4f2d-b1e7-3c5a9d8e2f40',
    doctor: {
      memberId: '2f3e4d5c-0000-4000-8000-000000000001',
      name: over.doctor ?? 'د. سامر حداد',
    },
    occurrence: {
      start: over.start ?? '2026-12-02T06:00:00.000Z',
      end: '2026-12-02T10:00:00.000Z',
      mode: 'queue',
      capacity: 30,
      taken: 16,
    },
    room:
      room === null
        ? null
        : { id: '4c3b2a19-0000-4000-8000-000000000003', name: room, source: 'default' },
    state: over.state ?? 'live',
    delay:
      over.delay === undefined || over.delay === null
        ? null
        : {
            minutes: over.delay,
            started: false,
            reason: 'late_start',
            recordedByName: 'سمر قدور',
            recordedAt: '2026-12-02T07:00:00.000Z',
          },
    inRoom: over.now === null ? null : entry(over.now ?? 12, 'in_room'),
    waiting: waiting.map((n) => entry(n, 'waiting')),
    notArrived: [],
    notArrivedCount: 0,
    exits: [],
    counts: { waiting: waiting.length, done: 9, noShow: 1 },
    lastCall:
      over.lastCall === undefined
        ? {
            ...CALL_REST,
            callId: `${over.queueId ?? 'q'}:${String(over.now ?? 12)}`,
            number: over.now ?? 12,
            at: '2026-12-02T07:35:00.000Z',
          }
        : over.lastCall === null
          ? null
          : {
              ...CALL_REST,
              callId: `${over.queueId ?? 'q'}:${String(over.lastCall.number)}`,
              ...over.lastCall,
            },
    nextOccurrence: null,
    autoNoShowAt: '2026-12-02T11:00:00.000Z',
    version: 7,
  } as unknown as QueueCard;
}

export const today = (cards: QueueCard[]): QueueToday =>
  ({
    timeZone: 'Asia/Damascus',
    date: '2026-12-02',
    now: NOW,
    hasShiftsToday: cards.length > 0,
    cards,
    summary: { waiting: 0, inRooms: 0, done: 0, noShow: 0, averageWaitMinutes: null },
    screens: [],
  }) as unknown as QueueToday;
