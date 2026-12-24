// The open visit's note in React (slice A-07-11): one NoteSaver per opening, fed by each newer read
// of the visit; what is typed goes when the page is hidden, when the connection is back and before
// the page is left. The visit is read again only when its signal names a change this screen did not
// make itself (each read is audited); signals that arrive while a save is on its way wait for its
// answer, which says the version it made.
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { useQueueSignals } from '../../realtime/index.ts';
import { type Visit, visitKey } from '../data.ts';
import type { OpenNote } from '../device/open-note.ts';
import { useDevice } from '../device/provider.tsx';
import { NoteSaver } from './note-saver.ts';
import { noteSender } from './send-note.ts';

/** How long the signs of a lost connection are gathered into one read. */
const MISSED_MS = 300;
/** A draft saves itself every few seconds while it is written: its visit is read once it rests. */
const DRAFT_MS = 5000;

export function useNote(visit: Visit): NoteSaver {
  const { shell } = useShell();
  const online = useOnline();
  const [saver] = useState(
    () =>
      new NoteSaver({
        sections: visit.sections,
        updatedAt: visit.updatedAt,
        send: noteSender(shell.api, visit.id),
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

export interface KeptOnDevice {
  /** What is typed goes to the device by itself, until the server has it. */
  keeps: boolean;
  /** Writes what is typed now; false when it is not on the device. */
  persist: () => Promise<boolean>;
  /** Closing the browser now loses nothing, but for the last moment. */
  safe: () => boolean;
  /** Deletes it from the device, and keeps nothing more of this visit from this page. */
  discard: () => Promise<void>;
}

const still = () => () => undefined;

/** Keeps the note on the device while the page is open, and gives back what it held (A-07-16). */
export function useKept({ id, patient }: Visit, saver: NoteSaver): KeptOnDevice {
  const { device } = useDevice();
  const { displayName } = patient;
  const [note, setNote] = useState<OpenNote | null>(null);
  useEffect(() => {
    if (device === null) return;
    const opened = device.open(id, displayName, saver);
    setNote(opened);
    return () => {
      setNote(null);
      void device.closeNote(opened);
    };
  }, [device, id, displayName, saver]);
  const keeps = useSyncExternalStore(note?.subscribe ?? still, note?.keeps ?? (() => false));
  return useMemo(
    () => ({
      keeps,
      persist: async () => (await note?.persist()) === true,
      safe: () => note !== null && (note.keeps() || note.kept() === null),
      discard: async () => note?.discard(),
    }),
    [note, keeps],
  );
}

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
  // So do a file written here and its own signal (A-07-14). A quick one is never made to wait by a
  // slow one after it, as a cancelled document's own signal.
  const waits = useRef(0);
  const gather = useCallback(
    (asked: number) => {
      const ms = missed.current === null ? asked : Math.min(asked, waits.current);
      if (missed.current !== null) clearTimeout(missed.current);
      waits.current = ms;
      missed.current = setTimeout(() => {
        missed.current = null;
        void reread();
      }, ms);
    },
    [reread],
  );
  const filesChanged = useCallback(() => {
    gather(MISSED_MS);
  }, [gather]);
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
    else if (signal.kind === 'clinical.prescription' && signal.visitId === id) gather(DRAFT_MS);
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
