// The reads and commands of the owner's messages pages (slice A-09-05; the screen contract's rows of
// «واتساب العيادة», «الملصق والبطاقة» and «الرسائل والتذكيرات»). The linking QR is not here: it is never
// cached (link-qr.tsx). A command's id lives until the server answered it, so a lost answer that is
// tried again is the same command.
import type { Schemas } from '@shifa/api-client-ts';
import { REALTIME_RULES } from '@shifa/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { errorFacts } from '../client.ts';
import { notTheirs } from '../clinical/files/queue-owner.ts';
import { useShell } from '../providers.tsx';
import { useQueueSignals, useRealtimeLive } from '../realtime/index.ts';
import { sessionQueryKey } from '../session.ts';

export type WhatsAppState = Schemas['WhatsAppState'];
export type WhatsAppTest = Schemas['WhatsAppTest'];
export type OptInPoster = Schemas['OptInPoster'];
export type MessagingEvents = Schemas['MessagingEvents'];
/** What the clinic switches and words; answers to online requests are always told (A-11a-04). */
export type MessageEvent = Schemas['ClinicEvent'];
export type MessageWordings = Schemas['MessageWordings'];

export const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  staleTime: 0,
  // Offline the read fails and says so; what was read stays on the page.
  networkMode: 'always',
} as const;

export const messagingKey = (tenantId: string) => ['clinic', tenantId, 'messaging'] as const;
export const whatsappKey = (tenantId: string) => [...messagingKey(tenantId), 'whatsapp'] as const;
export const eventsKey = (tenantId: string) => [...messagingKey(tenantId), 'events'] as const;
export const wordingsKey = (tenantId: string, event: MessageEvent) =>
  [...messagingKey(tenantId), 'wordings', event] as const;

/** While a scanned phone finishes linking: its signal may be lost, and it takes under a minute. */
const LINKING_MS = 3000;

/**
 * Whether what was just read is still this clinic's. A clinic switched in another window changes this
 * one's session too, unheard until it is looked at, and no answer of these pages names its clinic:
 * another one's QR or state must never stand under this one's name. The session is then read again.
 */
export function useStillThisClinic(tenantId: string): () => Promise<boolean> {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const userId = useSignedIn()?.userId ?? '';
  return async () => {
    const other = await notTheirs(shell.api, { tenantId, userId });
    if (other?.kind === 'signedOut') {
      void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    }
    return other === null;
  };
}

export function useWhatsApp(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  const stillThisClinic = useStillThisClinic(tenantId);
  return useQuery({
    queryKey: whatsappKey(tenantId),
    queryFn: async (): Promise<WhatsAppState> => {
      const { data } = await shell.api.GET('/messaging/whatsapp');
      if (!data) throw new Error('GET /messaging/whatsapp failed');
      if (!(await stillThisClinic())) throw new Error('the answer may be of another clinic');
      return data;
    },
    enabled: enabled && tenantId !== '',
    refetchInterval: (query) => (query.state.data?.state === 'linking' ? LINKING_MS : false),
    ...QUIET,
  });
}

/** A pause ends by the clock alone: read just after, whatever the two clocks say. */
const AFTER_PAUSE_MS = 2000;

/**
 * Reads again on each `messaging.whatsapp` signal (a message that left moves the figures under the same
 * version), after a failed recovery, from time to time while none can be heard, and when a pause ends.
 */
export function useWhatsAppSignal(tenantId: string, pausedUntil: string | null): void {
  const queryClient = useQueryClient();
  const live = useRealtimeLive();
  const reread = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: whatsappKey(tenantId) });
  }, [queryClient, tenantId]);
  useQueueSignals((signal) => {
    if (signal.kind === 'messaging.whatsapp') reread();
  }, reread);
  useEffect(() => {
    if (live) return undefined;
    let every: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      every = setInterval(reread, REALTIME_RULES.pollMs);
    }, REALTIME_RULES.offlineBeforePollMs);
    return () => {
      clearTimeout(start);
      clearInterval(every);
    };
  }, [live, reread]);
  useEffect(() => {
    if (pausedUntil === null) return undefined;
    const over = setTimeout(
      reread,
      Math.max(0, Date.parse(pausedUntil) - Date.now()) + AFTER_PAUSE_MS,
    );
    return () => {
      clearTimeout(over);
    };
  }, [pausedUntil, reread]);
}

const TRIAL_MS = 3000;
/** A message that left arrives in seconds or not at all: after this it stays «أُرسلت». */
const TRIAL_ARRIVES_MS = 120_000;

/** How a trial stands, asked until it arrived, failed, or left and was long enough on its way. */
export function useTrialState(tenantId: string, first: WhatsAppTest | null): WhatsAppTest | null {
  const { shell } = useShell();
  const id = first?.id;
  const leftAt = useRef<number | null>(null);
  const { data } = useQuery({
    queryKey: [...messagingKey(tenantId), 'trial', id],
    queryFn: async () => {
      const answer = await shell.api.GET('/messaging/whatsapp/test/{id}', {
        params: { path: { id: id ?? '' } },
      });
      if (!answer.data) throw new Error('GET trial failed');
      return answer.data;
    },
    enabled: id !== undefined,
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      if (state === 'delivered' || state === 'failed') return false;
      if (state !== 'sent') return TRIAL_MS;
      leftAt.current ??= Date.now();
      return Date.now() - leftAt.current < TRIAL_ARRIVES_MS ? TRIAL_MS : false;
    },
    gcTime: 0,
    ...QUIET,
  });
  return data ?? first;
}

/** What a patient writes to: the poster and the card; null while no number is linked. */
export function useOptIn(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  const stillThisClinic = useStillThisClinic(tenantId);
  return useQuery({
    queryKey: [...messagingKey(tenantId), 'opt-in'],
    queryFn: async (): Promise<OptInPoster | null> => {
      const { data, error } = await shell.api.GET('/messaging/opt-in');
      if (!(await stillThisClinic())) throw new Error('the answer may be of another clinic');
      if (data) return data;
      if (errorFacts(error).code === 'not_linked') return null;
      throw new Error('GET /messaging/opt-in failed');
    },
    enabled: enabled && tenantId !== '',
    // Never the number of before: a poster on the wall outlives a wrong moment.
    gcTime: 0,
    ...QUIET,
  });
}

export function useMessagingEvents(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: eventsKey(tenantId),
    queryFn: async (): Promise<MessagingEvents> => {
      const { data } = await shell.api.GET('/messaging/events');
      if (!data) throw new Error('GET /messaging/events failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...QUIET,
  });
}

export function useWordings(tenantId: string, event: MessageEvent) {
  const { shell } = useShell();
  return useQuery({
    queryKey: wordingsKey(tenantId, event),
    queryFn: async (): Promise<MessageWordings> => {
      const { data } = await shell.api.GET('/messaging/events/{event}/wordings', {
        params: { path: { event } },
      });
      if (!data) throw new Error('GET wordings failed');
      return data;
    },
    // Opened fresh each time: what someone else saved meanwhile is what is edited.
    gcTime: 0,
    ...QUIET,
  });
}

/** How a command ended: its answer, or the server's code (`network` when none came). */
export type Outcome<T> =
  | { kind: 'ok'; data: T }
  | {
      kind: 'refused';
      code: string;
      until?: number | undefined;
      /** With `taken` and `reply_handled`: the colleague who was first. */
      who?: string | undefined;
      /** With `request_handled`: how the online request was answered, and by whom (A-11a-05). */
      handled?: Schemas['RequestHandled'] | undefined;
    };

/** The colleague a refusal names; for the page's own sentence, never a log. */
function whoOf(error: unknown): string | undefined {
  const facts = (error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
  return facts?.taken?.name ?? facts?.replyHandled?.byName ?? undefined;
}

const handledOf = (error: unknown) =>
  (error as { error?: Schemas['ErrorBody'] } | undefined)?.error?.requestHandled ?? undefined;

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

/**
 * One command at a time; `send` keeps the id of one the server never answered. `said` is what makes
 * it another command (its body), where one hook sends several.
 */
export function useCommand() {
  const kept = useRef<{ id: string; said: string } | null>(null);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  async function send<T>(
    call: (commandId: string) => Promise<Answer<T>>,
    said = '',
  ): Promise<Outcome<T>> {
    if (inFlight.current) return { kind: 'refused', code: 'busy' };
    inFlight.current = true;
    setBusy(true);
    if (kept.current?.said !== said) kept.current = { id: crypto.randomUUID(), said };
    try {
      const { data, error, response } = await call(kept.current.id);
      // A 5xx may have happened after the work was done: the same id says so.
      if (response.status < 500) kept.current = null;
      if (data !== undefined) return { kind: 'ok', data };
      const { code, until } = errorFacts(error);
      return { kind: 'refused', code, until, who: whoOf(error), handled: handledOf(error) };
    } catch {
      return { kind: 'refused', code: 'network' };
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return { busy, send };
}
