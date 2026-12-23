// The gallery's list and what keeps it true (slice A-07-14): read once per opening; again once when a
// file of this member's queue joined the chart, when a signal says that someone changed one, when the
// connection is back, and after this screen's own write, whose own signal falls in the same moment.
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useQueueSignals } from '../../realtime/index.ts';
import { type Attachment, type AttachmentList, attachmentsKey, useAttachments } from './data.ts';
import { useAttached } from './uploads.tsx';

/** What happens together is read once. */
const TOGETHER_MS = 400;

export function useGallery(tenantId: string, patientId: string, withHidden: boolean) {
  const queryClient = useQueryClient();
  const online = useOnline();
  const list = useAttachments(tenantId, patientId, withHidden);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reread = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void queryClient.invalidateQueries({ queryKey: attachmentsKey(tenantId, patientId) });
    }, TOGETHER_MS);
  }, [queryClient, tenantId, patientId]);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  useAttached(patientId, reread);
  useQueueSignals((signal) => {
    if (signal.kind === 'clinical.attachment' && signal.patientId === patientId) reread();
  }, reread);
  const away = useRef(false);
  useEffect(() => {
    if (!online) away.current = true;
    else if (away.current) {
      away.current = false;
      reread();
    }
  }, [online, reread]);

  /** This screen changed one: shown at once, then read. */
  const changed = useCallback(
    (next: Attachment) => {
      queryClient.setQueriesData<AttachmentList>(
        { queryKey: attachmentsKey(tenantId, patientId) },
        (known) =>
          known && {
            ...known,
            items: known.items
              .map((item) => (item.id === next.id ? next : item))
              .filter((item) => item.hidden === null || withHidden),
          },
      );
      reread();
    },
    [queryClient, tenantId, patientId, withHidden, reread],
  );
  return { list, changed, reread };
}
