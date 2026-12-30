// The reception device (slice A-05-13; spec A-05 criterion 27; OD-180; contract row "The reception
// device (first run)"). The device's id and label (no patient data) are kept in localStorage per
// clinic and member (`shifa:device:<tenantId>:<userId>`: a device belongs to one member, so a
// shared PC keeps one per member; security review L4); a kept device is bound to each new
// session silently (`POST /devices` with its id); only 403 `device_mismatch` (revoked, or not
// this member's) drops it so the dialog asks again. A member with `queue.manage` or
// `queue.offline` on «الدور اليوم» without one is asked at once; anywhere, a write refused 403
// `device_required` asks too (A-04's views bind the kept one and try again: `bindKept`).
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import type { ShellClient } from '../client.ts';
import { useShell } from '../providers.tsx';

export interface KeptDevice {
  deviceId: string;
  label: string;
}

/** Whose device: the clinic and the member (the session's user). */
export interface DeviceOwner {
  tenantId: string;
  userId: string;
}

export const deviceKey = ({ tenantId, userId }: DeviceOwner) =>
  `shifa:device:${tenantId}:${userId}`;

export function keptDevice(owner: DeviceOwner): KeptDevice | null {
  try {
    const raw = localStorage.getItem(deviceKey(owner));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KeptDevice>;
    return typeof parsed.deviceId === 'string' && typeof parsed.label === 'string'
      ? { deviceId: parsed.deviceId, label: parsed.label }
      : null;
  } catch {
    return null;
  }
}

export function keepDevice(owner: DeviceOwner, device: KeptDevice | null): void {
  try {
    if (device) localStorage.setItem(deviceKey(owner), JSON.stringify(device));
    else localStorage.removeItem(deviceKey(owner));
  } catch {
    // Storage blocked: the device is asked again next time.
  }
}

const codeOf = (error: unknown) =>
  (error as { error?: { code?: string } } | undefined)?.error?.code;

/**
 * Binds the device kept here to this session: `bound`, `none` (nothing kept), `mismatch` (the
 * kept one dropped) or `failed` (no answer, or another refusal: kept for the next try).
 */
export async function bindKept(
  api: ShellClient['api'],
  owner: DeviceOwner,
): Promise<{ kind: 'bound'; device: KeptDevice } | { kind: 'none' | 'mismatch' | 'failed' }> {
  const held = keptDevice(owner);
  if (!held) return { kind: 'none' };
  try {
    const { data, error } = await api.POST('/devices', { body: held });
    if (data) return { kind: 'bound', device: data };
    if (codeOf(error) === 'device_mismatch') {
      keepDevice(owner, null);
      return { kind: 'mismatch' };
    }
    return { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}

/** Why the dialog is open: a first run, a device of another member, or a refused write. */
export type DeviceAsk = 'first' | 'mismatch' | 'required';

export type Registered =
  | { kind: 'ok'; device: KeptDevice }
  | { kind: 'refused'; code: string }
  | { kind: 'noAnswer' };

export const deviceBindKey = (owner: DeviceOwner, sessionId: string) =>
  ['clinic', owner.tenantId, 'device', owner.userId, sessionId] as const;

/** «لاحقًا» of the board's question: not asked again while the session goes on. */
const laterKey = (owner: DeviceOwner, sessionId: string) =>
  [...deviceBindKey(owner, sessionId), 'later'] as const;

/** A write was refused for want of a device and says to open the board: the board asks again. */
export function askAtBoard(queryClient: QueryClient, owner: DeviceOwner, sessionId: string): void {
  queryClient.removeQueries({ queryKey: laterKey(owner, sessionId) });
}

export interface DeviceState {
  /** The device bound to this session, once the server said so. */
  device: KeptDevice | null;
  /**
   * The device kept on this browser, bound or not yet (offline after a restart: the store and
   * outbox stay usable; the outbox is sent once the device is bound again).
   */
  kept: KeptDevice | null;
  /** Why the dialog is open, or null. */
  asking: DeviceAsk | null;
  ask: (why: DeviceAsk) => void;
  close: () => void;
  register: (label: string) => Promise<Registered>;
}

/**
 * The session's device: binds a kept one silently once per session; opens the dialog at once on
 * a first run when `askAtOnce` (the board), never for a read-only member (`needed` false).
 */
export function useDevice(
  owner: DeviceOwner,
  sessionId: string,
  needed: boolean,
  askAtOnce: boolean,
): DeviceState {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<DeviceAsk | null>(null);
  const key = deviceBindKey(owner, sessionId);
  const { tenantId, userId } = owner;

  const [kept, setKept] = useState<KeptDevice | null>(() => keptDevice({ tenantId, userId }));
  const bound = useQuery({
    queryKey: key,
    queryFn: async (): Promise<KeptDevice | null> => {
      const answer = await bindKept(shell.api, { tenantId, userId });
      setKept(keptDevice({ tenantId, userId }));
      if (answer.kind === 'bound') return answer.device;
      if (answer.kind === 'none') return null;
      if (answer.kind === 'mismatch') {
        setAsking('mismatch');
        return null;
      }
      // No answer (offline): tried again every 15 s until the device is bound.
      throw new Error('device not bound');
    },
    enabled: needed && tenantId !== '' && userId !== '' && sessionId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    refetchInterval: (query) => (query.state.status === 'error' ? 15_000 : false),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Another page (the billing home) may have found that none is kept: the board still asks.
  const isNone = bound.data === null;
  useEffect(() => {
    if (!askAtOnce || !isNone) return;
    if (queryClient.getQueryData(laterKey({ tenantId, userId }, sessionId)) === true) return;
    setAsking((a) => a ?? 'first');
  }, [askAtOnce, isNone, queryClient, tenantId, userId, sessionId]);

  const register = useCallback(
    async (label: string): Promise<Registered> => {
      const me = { tenantId, userId };
      try {
        // The device kept here under this label is bound again rather than registered twice.
        const held = keptDevice(me);
        const body = held?.label === label ? held : { label };
        const { data, error } = await shell.api.POST('/devices', { body });
        if (data) {
          keepDevice(me, data);
          setKept(data);
          queryClient.setQueryData(deviceBindKey(me, sessionId), data);
          setAsking(null);
          return { kind: 'ok', device: data };
        }
        const code = codeOf(error) ?? 'refused';
        if (code === 'device_mismatch' && held) {
          keepDevice(me, null);
          setKept(null);
        }
        return { kind: 'refused', code };
      } catch {
        return { kind: 'noAnswer' };
      }
    },
    [shell.api, tenantId, userId, sessionId, queryClient],
  );

  return {
    device: bound.data ?? null,
    kept: needed ? kept : null,
    asking: needed ? asking : null,
    ask: (why) => {
      if (why === 'mismatch') {
        keepDevice({ tenantId, userId }, null);
        setKept(null);
      }
      setAsking(why);
    },
    close: () => {
      if (askAtOnce) queryClient.setQueryData(laterKey({ tenantId, userId }, sessionId), true);
      setAsking(null);
    },
    register,
  };
}
