// The reception device (slice A-05-13; spec A-05 criterion 27; OD-180; contract row "The reception
// device (first run)"). The device's id and label (no patient data) are kept in localStorage per
// clinic (`shifa:device:<tenantId>`); a kept device is bound to each new session silently
// (`POST /devices` with its id); 403 `device_mismatch` (another member's, or revoked) drops it so
// the dialog asks again. A member with `queue.manage` or `queue.offline` on «الدور اليوم» without
// one is asked at once; anywhere, a write refused 403 `device_required` asks too.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useShell } from '../providers.tsx';

export interface KeptDevice {
  deviceId: string;
  label: string;
}

export const deviceKey = (tenantId: string) => `shifa:device:${tenantId}`;

export function keptDevice(tenantId: string): KeptDevice | null {
  try {
    const raw = localStorage.getItem(deviceKey(tenantId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KeptDevice>;
    return typeof parsed.deviceId === 'string' && typeof parsed.label === 'string'
      ? { deviceId: parsed.deviceId, label: parsed.label }
      : null;
  } catch {
    return null;
  }
}

export function keepDevice(tenantId: string, device: KeptDevice | null): void {
  try {
    if (device) localStorage.setItem(deviceKey(tenantId), JSON.stringify(device));
    else localStorage.removeItem(deviceKey(tenantId));
  } catch {
    // Storage blocked: the device is asked again next time.
  }
}

/** Why the dialog is open: a first run, a device of another member, or a refused write. */
export type DeviceAsk = 'first' | 'mismatch' | 'required';

export type Registered =
  | { kind: 'ok'; device: KeptDevice }
  | { kind: 'refused'; code: string }
  | { kind: 'noAnswer' };

export const deviceBindKey = (tenantId: string, sessionId: string) =>
  ['clinic', tenantId, 'device', sessionId] as const;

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
  tenantId: string,
  sessionId: string,
  needed: boolean,
  askAtOnce: boolean,
): DeviceState {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<DeviceAsk | null>(null);
  const key = deviceBindKey(tenantId, sessionId);

  const [kept, setKept] = useState<KeptDevice | null>(() => keptDevice(tenantId));
  const bound = useQuery({
    queryKey: key,
    queryFn: async (): Promise<KeptDevice | null> => {
      const held = keptDevice(tenantId);
      setKept(held);
      if (!held) {
        if (askAtOnce) setAsking((a) => a ?? 'first');
        return null;
      }
      // No answer (offline): thrown, tried again every 15 s until the device is bound.
      const { data, response } = await shell.api.POST('/devices', { body: held });
      if (data) return data;
      if (response.status === 403) {
        keepDevice(tenantId, null);
        setKept(null);
        setAsking('mismatch');
        return null;
      }
      throw new Error('device not bound');
    },
    enabled: needed && tenantId !== '' && sessionId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    refetchInterval: (query) => (query.state.status === 'error' ? 15_000 : false),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const register = useCallback(
    async (label: string): Promise<Registered> => {
      try {
        // The device kept here under this label is bound again rather than registered twice.
        const held = keptDevice(tenantId);
        const body = held?.label === label ? held : { label };
        const { data, error, response } = await shell.api.POST('/devices', { body });
        if (data) {
          keepDevice(tenantId, data);
          setKept(data);
          queryClient.setQueryData(key, data);
          setAsking(null);
          return { kind: 'ok', device: data };
        }
        const code = (error as { error?: { code?: string } } | undefined)?.error?.code;
        if (response.status === 403 && held) {
          keepDevice(tenantId, null);
          setKept(null);
        }
        return { kind: 'refused', code: code ?? 'refused' };
      } catch {
        return { kind: 'noAnswer' };
      }
    },
    [shell.api, tenantId, queryClient, key],
  );

  return {
    device: bound.data ?? null,
    kept: needed ? kept : null,
    asking: needed ? asking : null,
    ask: (why) => {
      if (why === 'mismatch') {
        keepDevice(tenantId, null);
        setKept(null);
      }
      setAsking(why);
    },
    close: () => {
      setAsking(null);
    },
    register,
  };
}
