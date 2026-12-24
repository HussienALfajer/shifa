// The open prescription's draft in React (slice A-08-06): one DraftSaver per opening, fed by each
// newer read; what is typed goes when the page is hidden, when the connection is back and before the
// page is left. The draft is read again only when its signal names a version this screen does not
// have, or when signals were missed: each read is audited.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { useQueueSignals } from '../../realtime/index.ts';
import { draftSender } from './data.ts';
import { DraftSaver } from './draft-saver.ts';
import type { Prescription } from './model.ts';

export function useDraft(prescription: Prescription): DraftSaver {
  const { shell } = useShell();
  const online = useOnline();
  const [saver] = useState(
    () => new DraftSaver({ prescription, send: draftSender(shell.api, prescription.id) }),
  );
  useEffect(() => saver.open(), [saver]);
  useEffect(() => {
    saver.adopt(prescription);
  }, [saver, prescription]);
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

export const useDraftView = (saver: DraftSaver) =>
  useSyncExternalStore(saver.subscribe, saver.view);

/** Reads the draft again when it changed elsewhere, once however many signs of it there are. */
export function useDraftSignals(saver: DraftSaver, visitId: string, reread: () => void): void {
  const online = useOnline();
  const heard = useRef(0);
  const settle = useCallback(() => {
    // The save on its way says the version it made.
    if (saver.busy || heard.current === 0) return;
    const version = heard.current;
    heard.current = 0;
    if (!saver.knows(version)) reread();
  }, [saver, reread]);
  useEffect(() => saver.subscribe(settle), [saver, settle]);
  useQueueSignals((signal) => {
    if (signal.kind !== 'clinical.prescription' || signal.visitId !== visitId) return;
    heard.current = Math.max(heard.current, signal.version);
    settle();
  }, reread);
  // What changed while this device was away was never heard.
  const away = useRef(false);
  useEffect(() => {
    if (!online) away.current = true;
    else if (away.current) {
      away.current = false;
      reread();
    }
  }, [online, reread]);
}
