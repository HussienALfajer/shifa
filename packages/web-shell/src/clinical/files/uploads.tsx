// The upload queue in React (slice A-07-14; spec A-07 criterion 52): one for the signed-in member of a
// clinic, above every page, so an upload goes on when its dialog closes and the page changes. It ends
// with the session (what waits is kept on the device) and begins again with the member's next one.
// Loaded on demand: a member who attaches nothing, and admin web, never load it.
import { useToast } from '@shifa/ui';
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
import { fullDate } from '../../appointments/time.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { useSession } from '../../session.ts';
import { useDeviceKey } from '../device/provider.tsx';
import { FILE_WORD, useClinicalText } from '../text.ts';
import type { Finished, QueueView } from './queue-view.ts';
import type { UploadQueue } from './upload-queue.ts';

const EMPTY: QueueView = { files: [], durable: true };
const UploadsContext = createContext<UploadQueue | null>(null);

/**
 * «رُفع ملفان إلى ملف …» once the files chosen together are in the chart, and a word on a file removed
 * after its answer was lost: it may be there.
 */
function useQueueToasts(queue: UploadQueue | null) {
  const text = useClinicalText();
  const toast = useToast();
  useEffect(
    () =>
      queue?.onDoubted(({ patientName }) => {
        toast.show({
          type: 'warning',
          title: text('uploadDoubt', { name: patientName }),
          description: text('uploadDoubtText'),
        });
      }),
    [queue, text, toast],
  );
  useEffect(
    () =>
      queue?.onFinished(({ patientName, count, first }: Finished) => {
        toast.show({
          type: 'success',
          title: text('uploadDone', { count, name: patientName }),
          description: [text(FILE_WORD[first.type]), fullDate(first.paperDate), first.visitWords]
            .filter((part) => part !== null)
            .join(' · '),
        });
      }),
    [queue, text, toast],
  );
}

export function UploadsProvider({ children }: { children: ReactNode }) {
  const { app, shell } = useShell();
  const state = useSession(shell);
  const online = useOnline();
  const session = state?.kind === 'signed-in' ? state.session : undefined;
  const tenantId =
    app === 'clinic' && session?.support === null && holds(session, 'clinical.attachments.upload')
      ? session.tenantId
      : null;
  const userId = session?.userId ?? '';
  const [queue, setQueue] = useState<UploadQueue | null>(null);

  const key = useDeviceKey();
  useEffect(() => {
    if (tenantId === null || key === undefined) return;
    let left = false;
    let opened: UploadQueue | null = null;
    const owner = { tenantId, userId };
    const open = async () => {
      const [{ UploadQueue: Queue }, { openUploadStore, queueName }] = await Promise.all([
        import('./upload-queue.ts'),
        import('./queue-store.ts'),
      ]);
      const store = await openUploadStore(owner, key);
      if (left) {
        store.close();
        return;
      }
      opened = new Queue({ api: shell.api, store, name: queueName(owner), owner });
      setQueue(opened);
      await opened.open();
    };
    void open().catch(() => undefined);
    return () => {
      left = true;
      opened?.close();
      setQueue(null);
    };
  }, [shell, tenantId, userId, key]);

  useEffect(() => {
    if (online) queue?.wake();
  }, [online, queue]);
  useQueueToasts(queue);
  return <UploadsContext value={queue}>{children}</UploadsContext>;
}

export interface Uploads {
  /** Null while it opens, and for a member who attaches nothing. */
  queue: UploadQueue | null;
  view: QueueView;
}

const still = () => () => undefined;

export function useUploads(): Uploads {
  const queue = useContext(UploadsContext);
  const view = useSyncExternalStore(queue?.subscribe ?? still, queue?.view ?? (() => EMPTY));
  return useMemo(() => ({ queue, view }), [queue, view]);
}

/** Calls `listener` when a file of this member's queue joined the chart. */
export function useAttached(patientId: string, listener: () => void): void {
  const queue = useContext(UploadsContext);
  useEffect(
    () =>
      queue?.onAttached((id) => {
        if (id === patientId) listener();
      }),
    [queue, patientId, listener],
  );
}
