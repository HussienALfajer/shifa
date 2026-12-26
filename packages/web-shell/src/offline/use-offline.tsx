// The reception device offline (slice A-05-13; spec A-05 criteria 21–23, 26): the provider «الدور
// اليوم» and «العمل دون اتصال» sit in (admin web never mounts it). For a member with
// `queue.offline` and a device kept here it opens the store of this clinic × branch × member
// (others' with an empty outbox deleted), asks once for persistent storage, and runs the sync:
// the outbox first (once the device is bound to this session), then the pull: at once, on each
// realtime signal of the branch (the board calls `sync`), every 60 s, and, offline, as the probe
// every 10 s backing off to 30 s and at the browser's `online` event. The link: offline from the
// first request with no answer in time, a 502, 503 or 504 (a 500 is not offline, OD-242) or the
// browser's `offline` event, online
// once a pull answers; the time offline counts from that first failure. A 401 keeps everything
// until sign-in (`expired`); 403 `device_mismatch` asks for the device again, the store readable
// and its outbox sent once a device is bound again (A-05-16, N5); another refusal stops the upload
// (`refused`) until «إعادة المحاولة» or the changes are deleted (A-05-16, OD-183).
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { jittered } from '../deadline.ts';
import { useShell } from '../providers.tsx';
import { readBilling } from './billing-store.ts';
import { dropOtherStores } from './lifetime.ts';
import { type LocalBilling, localBilling } from './local-billing.ts';
import { type LocalDay, localDay } from './local-day.ts';
import { judgeRates } from './newer-rate.ts';
import { type Queueing, retryDelay, upload } from './outbox.ts';
import { pull } from './pull.ts';
import {
  clearOutbox,
  type OfflineDb,
  type OutboxEntry,
  openStore,
  pendingCommands,
  readMeta,
  readStored,
  type StoreKey,
  storeName,
} from './store.ts';

const SYNC_MS = 60_000;

/**
 * A sync in the background: its failure (the store closed under it when the page left, the
 * browser refusing storage) is not the person's to see; the next sync tries again.
 */
const browserOffline = () => (globalThis.navigator as Navigator | undefined)?.onLine === false;

const quiet = (work: Promise<unknown>) => void work.catch(() => undefined);
const PROBE_MS = 10_000;
const PROBE_MAX_MS = 30_000;

export type OfflineStatus =
  | 'online'
  | 'offline'
  | 'syncing'
  | 'synced'
  | 'expired'
  | 'mismatch'
  | 'refused';

export interface OfflineValue {
  /** The store is open for this member (`queue.offline`, a device kept here). */
  enabled: boolean;
  db: OfflineDb | null;
  /** The day the store holds with the outbox on top; null before the first snapshot. */
  local: LocalDay | null;
  /** Today's billing the store holds with the outbox on top; null without it (A-06-13). */
  billing: LocalBilling | null;
  online: boolean;
  offlineSince: number | null;
  outbox: readonly OutboxEntry[];
  status: OfflineStatus;
  progress: { done: number; total: number } | null;
  /** `navigator.storage.persist()`'s answer, or null before it is known. */
  persisted: boolean | null;
  /** When the device last heard the server's day (the last pull answered, ms), or null. */
  storedAt: number | null;
  /** Offline, or the outbox is not empty: writes go behind the queued ones. */
  queueing: () => boolean;
  /** The writes' access to the outbox (null when offline work is not enabled). */
  queue: Queueing | null;
  /** Sends and pulls now. */
  sync: () => void;
  /** Reads the store again (after a command was queued), then sends when online. */
  refresh: () => Promise<void>;
  /** «متصل» seen: the banner goes. */
  dismissSynced: () => void;
  /** The code the server refused the outbox with (`refused`), or null. */
  refusedCode: string | null;
  /** «إعادة المحاولة»: the refused outbox is sent once more. */
  retry: () => void;
  /** «حذفها من الجهاز», confirmed: the refused changes are deleted. */
  discardRefused: () => Promise<void>;
  /** The server's results kept on the device changed (a review marked): read again. */
  resultsVersion: number;
}

const DISABLED: OfflineValue = {
  enabled: false,
  db: null,
  local: null,
  billing: null,
  online: true,
  offlineSince: null,
  outbox: [],
  status: 'online',
  progress: null,
  persisted: null,
  storedAt: null,
  queueing: () => false,
  queue: null,
  sync: () => undefined,
  refresh: () => Promise.resolve(),
  dismissSynced: () => undefined,
  refusedCode: null,
  retry: () => undefined,
  discardRefused: () => Promise.resolve(),
  resultsVersion: 0,
};

const OfflineContext = createContext<OfflineValue>(DISABLED);

export const useOffline = () => useContext(OfflineContext);

export interface OfflineProviderProps {
  /** The store's clinic, branch and member; null when offline work is not offered. */
  storeKey: StoreKey | null;
  /** The device kept here (null while it is asked again), and whether it is bound. */
  deviceId: string | null;
  deviceBound: boolean;
  onDeviceMismatch: () => void;
  children: ReactNode;
}

export function OfflineProvider(props: OfflineProviderProps) {
  if (props.storeKey === null) {
    return <OfflineContext value={DISABLED}>{props.children}</OfflineContext>;
  }
  return <Enabled {...props} storeKey={props.storeKey} />;
}

/** Asks once for storage the browser keeps under pressure; the answer is shown on the page. */
async function persistence(): Promise<boolean | null> {
  const storage: StorageManager | undefined = (globalThis.navigator as Navigator | undefined)
    ?.storage;
  if (typeof storage?.persisted !== 'function') return null;
  try {
    if (await storage.persisted()) return true;
    return typeof storage.persist === 'function' ? await storage.persist() : false;
  } catch {
    return null;
  }
}

function Enabled({
  storeKey,
  deviceId,
  deviceBound,
  onDeviceMismatch,
  children,
}: OfflineProviderProps & { storeKey: StoreKey }) {
  const { shell } = useShell();
  const name = storeName(storeKey);
  const [db, setDb] = useState<OfflineDb | null>(null);
  const [local, setLocal] = useState<LocalDay | null>(null);
  const [billing, setBilling] = useState<LocalBilling | null>(null);
  const [outbox, setOutbox] = useState<readonly OutboxEntry[]>([]);
  const [storedAt, setStoredAt] = useState<number | null>(null);
  const [offlineSince, setOfflineSince] = useState<number | null>(null);
  const [status, setStatus] = useState<OfflineStatus>('online');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [refusedCode, setRefusedCode] = useState<string | null>(null);
  const [resultsVersion, setResultsVersion] = useState(0);
  // What the timers and writes read without waiting for a render.
  const live = useRef({
    online: true,
    pending: 0,
    running: false,
    again: false,
    attempt: 0,
    /** How many times the link was lost (an answer sent before the last loss is stale). */
    losses: 0,
    /** The server refused the outbox: not sent again until the person asks. */
    refused: false,
  });
  const mismatch = useRef(onDeviceMismatch);
  mismatch.current = onDeviceMismatch;
  // The store of this clinic × branch × member (its name holds all three).
  const keyRef = useRef(storeKey);
  keyRef.current = storeKey;

  useEffect(() => {
    let open: OfflineDb | null = null;
    // Closed before the store opened (another branch chosen): the late store is closed at once.
    const mounted = { now: true };
    void (async () => {
      const current = keyRef.current;
      await dropOtherStores(current).catch(() => undefined);
      open = await openStore(current);
      if (!mounted.now) open.close();
      else setDb(open);
      const kept = await persistence();
      if (mounted.now) setPersisted(kept);
    })();
    return () => {
      mounted.now = false;
      open?.close();
      setDb(null);
    };
  }, [name]);

  const refresh = useCallback(async () => {
    if (!db) return;
    const [stored, queued, meta, held] = await Promise.all([
      readStored(db),
      pendingCommands(db),
      readMeta(db),
      readBilling(db),
    ]);
    live.current.pending = queued.length;
    setOutbox(queued);
    setStoredAt(meta?.pulledAt ?? null);
    setLocal(stored ? localDay(stored, queued) : null);
    setBilling(held ? localBilling(held, queued) : null);
  }, [db]);

  const goOffline = useCallback(() => {
    live.current.online = false;
    live.current.losses += 1;
    setOfflineSince((since) => since ?? Date.now());
    setStatus((s) => (s === 'expired' || s === 'mismatch' ? s : 'offline'));
  }, []);

  const goOnline = useCallback(() => {
    live.current.online = true;
    live.current.attempt = 0;
    setOfflineSince(null);
  }, []);

  const runSync = useCallback(async (): Promise<void> => {
    // Nothing is pulled or sent before this session's device is bound (security review L2): the
    // store already held stays readable (offline after a restart).
    if (!db || !deviceBound || deviceId === null) return;
    if (live.current.running) {
      live.current.again = true;
      return;
    }
    live.current.running = true;
    try {
      let sent = false;
      if (!live.current.refused && (await pendingCommands(db, 1)).length > 0) {
        setStatus('syncing');
        const outcome = await upload(shell.api, db, {
          deviceId,
          lockName: `shifa-outbox:${name}`,
          onProgress: (done, total) => {
            setProgress({ done, total });
          },
        });
        setProgress(null);
        if (outcome.kind === 'expired') {
          setStatus('expired');
          return;
        }
        if (outcome.kind === 'deviceMismatch') {
          setStatus('mismatch');
          mismatch.current();
          return;
        }
        if (outcome.kind === 'refused') {
          live.current.refused = true;
          setRefusedCode(outcome.code);
        }
        sent = outcome.kind === 'done' && outcome.sent > 0;
        // A chunk may have settled before a later one stopped: «بعد المزامنة» reads again.
        if (outcome.kind !== 'busy') setResultsVersion((v) => v + 1);
      }
      const losses = live.current.losses;
      const answered = await pull(shell.api, db, keyRef.current.branchId);
      // The link lost meanwhile wins over an answer to a request sent before it was lost.
      const pulled = live.current.losses !== losses || browserOffline() ? 'noAnswer' : answered;
      if (pulled === 'noAnswer') goOffline();
      else goOnline();
      const fresh = answered === 'snapshot' || answered === 'changes';
      if (fresh && (await judgeRates(db))) setResultsVersion((v) => v + 1);
      await refresh();
      const left = live.current.pending;
      // Lost while the store was read: `goOffline()` set `offline`, which the answer before the
      // loss must not turn into `synced` (the a05-after-sync (2) flake, 2026-12-14).
      const lostSince = live.current.losses !== losses;
      if (pulled === 'expired') setStatus('expired');
      else if (live.current.refused && left > 0) setStatus('refused');
      else if (pulled === 'noAnswer' || lostSince) setStatus('offline');
      else if (left > 0) setStatus('syncing');
      else if (sent) setStatus('synced');
      else
        setStatus((s) =>
          s === 'syncing' || s === 'offline' || s === 'synced' ? 'synced' : 'online',
        );
    } finally {
      live.current.running = false;
      if (live.current.again) {
        live.current.again = false;
        quiet(runSync());
      }
    }
  }, [db, deviceId, deviceBound, shell.api, name, refresh, goOffline, goOnline]);

  // The first read and sync; then every 60 s online, or the probe offline (10 s → 30 s).
  useEffect(() => {
    if (!db) return;
    quiet(refresh().then(runSync));
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const wait = live.current.online
        ? SYNC_MS
        : jittered(Math.min(PROBE_MAX_MS, PROBE_MS * (live.current.attempt + 1)));
      timer = setTimeout(() => {
        if (!live.current.online) live.current.attempt += 1;
        quiet(runSync().finally(tick));
      }, wait);
    };
    tick();
    const onOffline = () => {
      goOffline();
    };
    const onOnline = () => {
      quiet(runSync());
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [db, refresh, runSync, goOffline]);

  // An outbox the server did not take (a 5xx, a cut answer) is tried again: 2 s → 60 s.
  useEffect(() => {
    if (status !== 'syncing' || progress !== null || offlineSince !== null) return;
    const timer = setTimeout(
      () => {
        quiet(runSync());
      },
      jittered(retryDelay(live.current.attempt++)),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [status, progress, offlineSince, runSync]);

  const value = useMemo<OfflineValue>(() => {
    const queueing = () => !live.current.online || live.current.pending > 0;
    return {
      enabled: true,
      db,
      local,
      billing,
      online: offlineSince === null,
      offlineSince,
      outbox,
      status,
      progress,
      persisted,
      storedAt,
      queueing,
      queue: db ? { db, queueing, lost: goOffline } : null,
      sync: () => {
        quiet(runSync());
      },
      refresh: async () => {
        await refresh();
        if (live.current.online) quiet(runSync());
      },
      dismissSynced: () => {
        setStatus((s) => (s === 'synced' ? 'online' : s));
      },
      refusedCode,
      retry: () => {
        live.current.refused = false;
        setRefusedCode(null);
        quiet(runSync());
      },
      discardRefused: async () => {
        if (!db) return;
        await clearOutbox(db);
        live.current.refused = false;
        setRefusedCode(null);
        setStatus('online');
        await refresh();
      },
      resultsVersion,
    };
  }, [
    db,
    local,
    billing,
    offlineSince,
    outbox,
    status,
    progress,
    persisted,
    storedAt,
    goOffline,
    runSync,
    refresh,
    refusedCode,
    resultsVersion,
  ]);
  return <OfflineContext value={value}>{children}</OfflineContext>;
}
