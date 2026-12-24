// The open prescription's draft in React (slice A-08-06): one DraftSaver per opening, fed by each
// newer read; what is typed goes when the page is hidden, when the connection is back and before the
// page is left. The draft is read again only when its signal names a version this screen does not
// have, or when signals were missed: each read is audited.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { useQueueSignals } from '../../realtime/index.ts';
import type { Alert } from '../alerts.tsx';
import { type KeptOnDevice, useOpenPage } from '../device/use-open-page.ts';
import { draftSender } from './data.ts';
import { DraftSaver, type DraftView } from './draft-saver.ts';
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

/** Keeps the draft on the device while it is written, and gives back what it held (A-08-08). */
export function useKeptDraft(
  saver: DraftSaver,
  { id, visitId }: Pick<Prescription, 'id' | 'visitId'>,
  patientName: string,
): KeptOnDevice {
  return useOpenPage(
    useCallback(
      (device) => device.openPrescription({ id, visitId, patientName }, saver),
      [id, visitId, patientName, saver],
    ),
  );
}

export const useDraftView = (saver: DraftSaver) =>
  useSyncExternalStore(saver.subscribe, saver.view);

/** What the alerts shown lack of the allergies the check met; empty while the two agree. */
function unseenBy(view: DraftView, alerts: readonly Alert[]): string {
  const shown = alerts.filter((a) => a.kind === 'allergy');
  const state = view.summary.allergyState;
  const ids = new Set(shown.map((a) => a.historyItemId));
  const labels = new Set(shown.map((a) => a.label));
  const met = [...view.checks.values()].flatMap((c) => c.allergies.map((a) => a.historyItemId));
  const unseen = [
    ...((state === 'recorded') === shown.length > 0 ? [] : [state]),
    ...met.filter((id) => !ids.has(id)),
    ...view.summary.agentsUnknown.filter((agent) => !labels.has(agent)),
  ];
  return [...new Set(unseen)].sort().join('\n');
}

/**
 * An allergy recorded elsewhere sends no signal, and a save's answer is the first to know of it: the
 * page is read again for its alerts, once for each thing they lack (each read is audited).
 */
export function useFreshAlerts(
  view: DraftView,
  alerts: readonly Alert[],
  reread: () => void,
): void {
  const unseen = unseenBy(view, alerts);
  const asked = useRef('');
  useEffect(() => {
    if (unseen === '' || unseen === asked.current) return;
    asked.current = unseen;
    reread();
  }, [unseen, reread]);
}

/** Reads the draft again when it changed elsewhere, once however many signs of it there are. */
export function useDraftSignals(saver: DraftSaver, id: string, reread: () => void): void {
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
    // Another prescription of the same visit is not this one.
    if (signal.kind !== 'clinical.prescription' || signal.prescriptionId !== id) return;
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
