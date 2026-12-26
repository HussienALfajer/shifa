// «الدور اليوم»'s reads and writes (slice A-05-11; screen contract section «الدور اليوم»). As the
// A-04 screens: keyed by the clinic first (`['clinic', tenantId, 'queue', …]`, so the router drops
// them when the person, clinic or branch changes, and the realtime hooks find them by `queue`);
// ids and the branch only in keys and URLs; the search text in a POST body. Every write sends a
// fresh `commandId` (the idempotency key) and the device's time, and answers a `QueueResult`: the
// answer; a refusal with its code and what the error carries for the screen (`card` with `stale`
// and `already_called`, `call` with `already_called`, `status` with `invalid_transition`,
// validation `reasons`); or `noAnswer` when nothing came back (`network`: no response at all, the
// reception device then turns offline, A-05-13; a 500 is a server error, not offline).
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isOutage } from '../deadline.ts';
import { useShell } from '../providers.tsx';
import { QUEUE_KEY } from '../realtime/hooks.ts';

export type QueueToday = Schemas['QueueToday'];
export type QueueCard = Schemas['QueueCard'];
export type QueueEntry = Schemas['QueueEntry'];
export type QueueCall = Schemas['QueueCall'];
export type QueueTicket = Schemas['Ticket'];
export type QueueScreen = Schemas['QueueScreenStatus'];
export type QueueSearchItem = Schemas['QueueSearchItem'];
export type QueueList = Schemas['QueueList'];
export type EmergencyReason = Schemas['EmergencyReason'];
export type DelayReason = Schemas['QueueDelayReason'];
export type DelayTold = Schemas['DelayTold'];
/** `notify`: who is booked and has not arrived is told (A-09-06, `messages.send`). */
export type SetDelay =
  | { minutes: number; reason: DelayReason; notify?: boolean }
  | { started: true; reason?: DelayReason };
export type MoveTo = Schemas['QueueMoveTo'];
export type EntryStatus = Schemas['AppointmentStatus'];

/** How long the branch's screens stay silent, or `off`. */
export type MuteFor = { minutes: number } | { restOfDay: true } | { off: true };

/** The contract's limits the screens draw (`QUEUE_RULES`, `QUEUE_CALL_RULES`). */
export const QUEUE_LIMITS = {
  searchPhoneDigitsMin: 4,
  delayMin: 5,
  delayMax: 180,
  undoSeconds: 8,
  pollSeconds: 15,
} as const;

const QUIET = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

export const queueKey = (tenantId: string) => ['clinic', tenantId, QUEUE_KEY] as const;
export const todayKey = (tenantId: string, branchId: string) =>
  [...queueKey(tenantId), 'today', branchId] as const;

/** `GET /queue/today` with when it arrived (the long wait counts from the server's clock). */
export interface TodayRead {
  day: QueueToday;
  receivedAt: number;
}

/**
 * A card's versions only grow: a read that left before a press was answered keeps the card that
 * press drew (else the called patient would wait again until the next change).
 */
export function newestCards(read: QueueToday, held: QueueToday | undefined): QueueToday {
  if (!held) return read;
  const versions = new Map(held.cards.map((c) => [c.queueId, c]));
  return {
    ...read,
    cards: read.cards.map((card) => {
      const mine = versions.get(card.queueId);
      return mine && mine.version > card.version ? mine : card;
    }),
  };
}

export function useQueueToday(tenantId: string, branchId: string | null) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const key = todayKey(tenantId, branchId ?? '');
  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<TodayRead> => {
      const { data } = await shell.api.GET('/queue/today', {
        params: { query: { branchId: branchId ?? '' } },
      });
      if (!data) throw new Error('GET /queue/today failed');
      const held = queryClient.getQueryData<TodayRead>(key)?.day;
      return { day: newestCards(data, held), receivedAt: Date.now() };
    },
    enabled: branchId !== null && tenantId !== '',
    ...QUIET,
  });
}

// ---------------------------------------------------------------------------------------------
// Writes

export type QueueResult<T> =
  | { kind: 'ok'; value: T }
  | {
      kind: 'refused';
      status: number;
      code: string;
      card: QueueCard | null;
      call: QueueCall | null;
      entryStatus: EntryStatus | null;
      reasons: string[];
      /** The similar charts of a 409 `possible_duplicate` (a walk-in's new chart). */
      candidates: Schemas['DuplicateCandidate'][];
    }
  /**
   * `network`: nothing came back in time, or a 502, 503 or 504 (the server is not there: offline,
   * A-05-13, OD-242); else a server error (another 5xx), not offline.
   */
  | { kind: 'noAnswer'; network: boolean };

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

export async function queueResult<T>(send: () => Promise<Answer<T>>): Promise<QueueResult<T>> {
  let answer: Answer<T>;
  try {
    answer = await send();
  } catch {
    return { kind: 'noAnswer', network: true };
  }
  if (answer.response.ok) return { kind: 'ok', value: answer.data as T };
  const error = (answer.error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
  if (answer.response.status >= 500 || !error) {
    return { kind: 'noAnswer', network: isOutage(answer.response.status) };
  }
  return {
    kind: 'refused',
    status: answer.response.status,
    code: error.code,
    card: error.card ?? null,
    call: error.call ?? null,
    entryStatus: error.status ?? null,
    reasons: (error.details ?? []).flatMap((d) => (d.reason ? [d.reason] : [])),
    candidates: error.candidates ?? [],
  };
}

export type Api = ReturnType<typeof useShell>['shell']['api'];

/** The envelope of every queue write: its command id and the device's clock. */
export interface Envelope {
  commandId: string;
  deviceTime: string;
}

/** A fresh envelope (a write's own; a write queued offline keeps it: A-05-13). */
export const command = (): Envelope => ({
  commandId: crypto.randomUUID(),
  deviceTime: new Date().toISOString(),
});

const queuePath = (queueId: string) => ({ params: { path: { queueId } } });
const entryPath = (appointmentId: string) => ({ params: { path: { appointmentId } } });
const appointmentPath = (id: string) => ({ params: { path: { id } } });

export const queueWrites = (api: Api) => ({
  next: (queueId: string, expectVersion: number, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/queue/{queueId}/next', {
        ...queuePath(queueId),
        body: { ...env, expectVersion },
      }),
    ),
  undo: (callId: string) =>
    queueResult(() =>
      api.POST('/queue/calls/{callId}/undo', { params: { path: { callId } }, body: command() }),
    ),
  recall: (queueId: string, env: Envelope = command()) =>
    queueResult(() => api.POST('/queue/{queueId}/recall', { ...queuePath(queueId), body: env })),
  callEntry: (appointmentId: string, expectVersion: number, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/queue/entries/{appointmentId}/call', {
        ...entryPath(appointmentId),
        body: { ...env, expectVersion },
      }),
    ),
  /** «تراجع: أعِده إلى الغرفة»: a visit marked done by mistake (A-05-14, `queue.call`). */
  reopen: (appointmentId: string, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/queue/entries/{appointmentId}/reopen', {
        ...entryPath(appointmentId),
        body: env,
      }),
    ),
  backToWaiting: (appointmentId: string, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/queue/entries/{appointmentId}/back-to-waiting', {
        ...entryPath(appointmentId),
        body: env,
      }),
    ),
  emergency: (appointmentId: string, reason: EmergencyReason, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/queue/entries/{appointmentId}/emergency', {
        ...entryPath(appointmentId),
        body: { ...env, reason },
      }),
    ),
  move: (appointmentId: string, to: MoveTo, expectVersion: number, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/queue/entries/{appointmentId}/move', {
        ...entryPath(appointmentId),
        body: { ...env, to, expectVersion },
      }),
    ),
  arrive: (appointmentId: string, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/appointments/{id}/arrive', { ...appointmentPath(appointmentId), body: env }),
    ),
  /** «لم يصل»: takes back an arrival the patient recorded (A-11b-06); online only. */
  undoArrival: (appointmentId: string, expectVersion: number, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/appointments/{id}/undo-arrival', {
        ...appointmentPath(appointmentId),
        body: { ...env, expectVersion },
      }),
    ),
  noShow: (appointmentId: string, env: Envelope = command()) =>
    queueResult(() =>
      api.POST('/appointments/{id}/no-show', {
        ...appointmentPath(appointmentId),
        body: env,
      }),
    ),
  setDelay: (queueId: string, delay: SetDelay, env: Envelope = command()) =>
    queueResult(() =>
      api.PUT('/queue/{queueId}/delay', {
        ...queuePath(queueId),
        body: { ...env, ...delay },
      }),
    ),
  clearDelay: (queueId: string, notify: boolean, env: Envelope = command()) =>
    queueResult(() =>
      api.DELETE('/queue/{queueId}/delay', {
        ...queuePath(queueId),
        body: notify ? { ...env, notify } : env,
      }),
    ),
  setRoom: (queueId: string, roomId: string | null, env: Envelope = command()) =>
    queueResult(() =>
      api.PUT('/queue/{queueId}/room', { ...queuePath(queueId), body: { ...env, roomId } }),
    ),
  /** «اختبار» on the TV; with `sound` the chime and «الرقم واحد» too (A-10-04). */
  testScreen: (id: string, sound = false) =>
    queueResult(() =>
      api.POST('/queue/screens/{id}/test', {
        params: { path: { id } },
        body: sound ? { sound: true } : {},
      }),
    ),
  /** «اكتم الصوت» for a while, or `off` to give the sound back (A-10-04). */
  mute: (branchId: string, how: MuteFor) =>
    queueResult(() => api.PUT('/queue/voice/mute', { body: { branchId, ...how } })),
  ticket: (appointmentId: string) =>
    queueResult(() => api.GET('/queue/entries/{appointmentId}/ticket', entryPath(appointmentId))),
  search: (branchId: string, text: string) =>
    queueResult(() => api.POST('/queue/search', { body: { branchId, text } })),
  list: (queueId: string) =>
    queueResult(() => api.GET('/queue/{queueId}/list', queuePath(queueId))),
});

export type QueueWrites = ReturnType<typeof queueWrites>;
