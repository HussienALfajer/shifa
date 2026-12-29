// The device's keeping in React (slice A-07-16): one for the signed-in member of a clinic, above
// every page and the upload queue, which shares its key. It asks for the key, sends what was kept
// before, and ends with the session. Loaded on demand: a member who writes nothing clinical, and
// admin web, never load it.
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { owesMfa } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { queueKey } from '../../queue/data.ts';
import { type SessionView, useSession } from '../../session.ts';
import { visitKey } from '../data.ts';
import { teethKey } from '../teeth/data.ts';
import type { ClinicalDevice, DeviceView } from './device.ts';

interface Kept {
  /** Null while it opens, and for a member who writes nothing clinical. */
  device: ClinicalDevice | null;
  /** Undefined until the server answers; null: nothing is kept on the device. */
  key: CryptoKey | null | undefined;
}

const NOTHING: Kept = { device: null, key: undefined };
const EMPTY: DeviceView = { ready: false, drafts: [], writes: [] };
const DeviceContext = createContext<Kept>(NOTHING);

const KEYS = [
  'dental.chart.assist',
  'clinical.notes.write',
  'clinical.intake.write',
  'clinical.attachments.upload',
];

/** Null: a session that writes nothing to keep, or not yet (the second factor is owed). */
const clinicOf = (app: string, session: SessionView | undefined): string | null =>
  app === 'clinic' &&
  session?.support === null &&
  !owesMfa(session) &&
  KEYS.some((key) => holds(session, key))
    ? session.tenantId
    : null;

export function DeviceProvider({ children }: { children: ReactNode }) {
  const { app, shell } = useShell();
  const state = useSession(shell);
  const online = useOnline();
  const queryClient = useQueryClient();
  const session = state?.kind === 'signed-in' ? state.session : undefined;
  const tenantId = clinicOf(app, session);
  const userId = session?.userId ?? '';
  const [kept, setKept] = useState<Kept>(NOTHING);

  useEffect(() => {
    if (tenantId === null) return;
    const stop = new AbortController();
    const left = () => stop.signal.aborted;
    let opened: ClinicalDevice | null = null;
    const owner = { tenantId, userId };
    const open = async () => {
      const [{ ClinicalDevice: Device }, { askDeviceKey }, store, { PREFIX, queueName }] =
        await Promise.all([
          import('./device.ts'),
          import('./key.ts'),
          import('./store.ts'),
          import('../files/queue-store.ts'),
        ]);
      if (left()) return;
      const asked = askDeviceKey(shell.api, owner, stop.signal);
      const device = new Device({
        api: shell.api,
        owner,
        store: asked.then((key) => (key === null ? null : store.openDeviceStore(owner, key))),
      });
      opened = device;
      setKept({ device, key: undefined });
      device.onSent((row) => {
        // What shows it reads again: the open visit, and the queue card of a first set.
        const visitId = 'note' in row ? row.id : row.visitId;
        if (visitId !== null)
          void queryClient.invalidateQueries({ queryKey: visitKey(tenantId, visitId) });
        if ('teeth' in row)
          void queryClient.invalidateQueries({ queryKey: teethKey(tenantId, row.visitId) });
        if ('body' in row && row.kind === 'vitals')
          void queryClient.invalidateQueries({ queryKey: queueKey(tenantId) });
      });
      const key = await asked;
      if (left()) return;
      setKept({ device, key });
      // Its question may come without a connection.
      void import('./sign-out.tsx').catch(() => undefined);
      await store
        .dropOldStores([store.DRAFTS_PREFIX, PREFIX], [store.draftsName(owner), queueName(owner)])
        .catch(() => undefined);
    };
    void open().catch(() => {
      // Its code did not load: nothing is kept, and the files wait in the page's memory.
      if (!left()) setKept((now) => ({ ...now, key: null }));
    });
    return () => {
      stop.abort();
      void opened?.close();
      setKept(NOTHING);
    };
  }, [shell, tenantId, userId, queryClient]);

  useEffect(() => {
    if (online) kept.device?.wake();
  }, [online, kept.device]);
  return <DeviceContext value={kept}>{children}</DeviceContext>;
}

export const useDeviceKey = (): CryptoKey | null | undefined => useContext(DeviceContext).key;

const still = () => () => undefined;

export function useDevice(): { device: ClinicalDevice | null; view: DeviceView } {
  const { device } = useContext(DeviceContext);
  const view = useSyncExternalStore(device?.subscribe ?? still, device?.view ?? (() => EMPTY));
  return useMemo(() => ({ device, view }), [device, view]);
}
