// The open visit's note in React (slice A-07-11): one NoteSaver per opening, fed by each newer read
// of the visit; what is typed goes when the page is hidden, when the connection is back and before
// the page is left. The visit is read again only when its signal names a change this screen did not
// make itself (each read is audited); signals that arrive while a save is on its way wait for its
// answer, which says the version it made.
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { useQueueSignals } from '../../realtime/index.ts';
import { clinicalResult, type Visit, visitKey } from '../data.ts';
import { NoteSaver, type SaveAnswer, type SaveBody } from './note-saver.ts';

/** How long the signs of a lost connection are gathered into one read. */
const MISSED_MS = 300;

function useSend(id: string): (body: SaveBody) => Promise<SaveAnswer> {
  const { shell } = useShell();
  return useCallback(
    async (body) => {
      const result = await clinicalResult(() =>
        shell.api.PUT('/clinical/visits/{id}/note', { params: { path: { id } }, body }),
      );
      if (result.kind === 'noAnswer') return { kind: 'none' };
      if (result.kind === 'ok') {
        const { sections, version, updatedAt } = result.value;
        return { kind: 'saved', sections, version, at: updatedAt };
      }
      if (result.code === 'stale_visit')
        return {
          kind: 'conflict',
          sections: result.error.savedSections ?? [],
          conflicts: result.error.conflicts ?? [],
        };
      if (result.reasons.includes('not_copied')) return { kind: 'not_copied' };
      // Not a word about the note: too many requests, or a session the shell renews or ends.
      if (result.status === 429 || result.status === 401) return { kind: 'none' };
      return { kind: 'refused', code: result.code };
    },
    [shell, id],
  );
}

export function useNote(visit: Visit): NoteSaver {
  const send = useSend(visit.id);
  const online = useOnline();
  const [saver] = useState(
    () =>
      new NoteSaver({
        sections: visit.sections,
        updatedAt: visit.updatedAt,
        send,
      }),
  );
  useEffect(() => saver.open(), [saver]);
  useEffect(() => {
    saver.adopt(visit.sections, visit.updatedAt);
  }, [saver, visit.sections, visit.updatedAt]);
  useEffect(() => {
    if (online) saver.wake();
  }, [saver, online]);
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === 'hidden' && saver.unsaved) void saver.flush();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
    };
  }, [saver]);
  return saver;
}

export const useNoteView = (saver: NoteSaver) => useSyncExternalStore(saver.subscribe, saver.view);

/**
 * Reads the visit again when it changed elsewhere. `hold` keeps signals waiting while another write
 * of this screen (signing, an addendum) is on its way; what that write answers says its version.
 */
export function useVisitSignals(tenantId: string, visit: Visit, saver: NoteSaver) {
  const queryClient = useQueryClient();
  const online = useOnline();
  const heard = useRef<number[]>([]);
  const held = useRef(0);
  const { id } = visit;
  const reread = useCallback(
    () => queryClient.invalidateQueries({ queryKey: visitKey(tenantId, id) }),
    [queryClient, tenantId, id],
  );
  const settle = useCallback(() => {
    if (saver.busy || held.current > 0 || heard.current.length === 0) return;
    const versions = heard.current;
    heard.current = [];
    const shown = queryClient.getQueryData<Visit>(visitKey(tenantId, id));
    // Nothing of a signed visit moves without its version; a draft's services do (A-07-06).
    const known = shown?.state === 'signed' ? shown.version : 0;
    if (versions.filter((v) => !saver.takeOwn(v) && v > known).length > 0) void reread();
  }, [saver, reread, queryClient, tenantId, id]);
  // Both channels of the visit say that they missed something, and so does the browser: one read.
  const missed = useRef<ReturnType<typeof setTimeout> | null>(null);
  // So do a file written here and its own signal (A-07-14).
  const filesChanged = useCallback(() => {
    if (missed.current !== null) clearTimeout(missed.current);
    missed.current = setTimeout(() => {
      missed.current = null;
      void reread();
    }, MISSED_MS);
  }, [reread]);
  const rereadOnce = useCallback(() => {
    saver.forgetOwn();
    filesChanged();
  }, [saver, filesChanged]);
  useEffect(
    () => () => {
      if (missed.current !== null) clearTimeout(missed.current);
    },
    [],
  );
  useEffect(() => saver.subscribe(settle), [saver, settle]);
  useQueueSignals((signal) => {
    if (signal.kind === 'clinical.visit' && signal.visitId === id) {
      heard.current.push(signal.version);
      settle();
    } else if (signal.kind === 'clinical.attachment' && signal.patientId === visit.patient.id)
      filesChanged();
  }, rereadOnce);
  // What changed while this device was away was never heard.
  const away = useRef(false);
  useEffect(() => {
    if (!online) away.current = true;
    else if (away.current) {
      away.current = false;
      rereadOnce();
    }
  }, [online, rereadOnce]);
  const during = useCallback(
    async <T>(write: () => Promise<T>): Promise<T> => {
      held.current += 1;
      try {
        return await write();
      } finally {
        held.current -= 1;
        settle();
      }
    },
    [settle],
  );
  return { reread, during, filesChanged };
}
