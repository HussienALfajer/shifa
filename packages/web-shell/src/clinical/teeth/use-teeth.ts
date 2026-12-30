// The mouth of an open page in React (slice B-01-05): one TeethSaver per opening, fed by each read.
// What was recorded goes at once, and again when the connection is back; it is kept on the device
// until the server has it. Without a visit, on the patient's chart, it is only read.
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useProfile, useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { type Visit, visitKey } from '../data.ts';
import { type KeptOnDevice, useOpenPage } from '../device/use-open-page.ts';
import { TeethDenied, teethKey, useMouth } from './data.ts';
import { teethSender } from './send-teeth.ts';
import { TeethSaver } from './teeth-saver.ts';
import type { TeethView } from './teeth-view.ts';

export type MouthState = 'loading' | 'ready' | 'denied' | 'failed';
export interface TeethPage {
  readonly tenantId: string;
  /** Null: the patient's chart. */
  readonly visitId: string | null;
  readonly saver: TeethSaver;
  readonly view: TeethView;
  readonly mouth: MouthState;
  readonly retry: () => void;
  /** Reads the mouth now, for the first time too; false when it did not come. */
  readonly reread: () => Promise<boolean>;
  readonly online: boolean;
}

/** Back in front after this long, the mouth is read again. */
const AWAY_MS = 60_000;

interface Subject {
  tenantId: string;
  patientId: string;
  visitId: string | null;
}
/** The saver, its view, and the mouth it is fed with once `enabled`. */
function useRead(subject: Subject, saver: TeethSaver, enabled: boolean): TeethPage {
  const { tenantId, visitId } = subject;
  const online = useOnline();
  const read = useMouth(subject, enabled);
  const view = useSyncExternalStore(saver.subscribe, saver.view);
  const { data, dataUpdatedAt, refetch, isFetching } = read;
  useEffect(() => {
    if (data !== undefined && dataUpdatedAt > 0) saver.adopt(data);
  }, [saver, data, dataUpdatedAt]);
  const behind = saver.behind;
  useEffect(() => {
    if (behind && !isFetching) void refetch();
  }, [behind, isFetching, refetch]);
  const away = useRef<number | null>(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const turn = () => {
      if (document.visibilityState === 'hidden') away.current = Date.now();
      else if (away.current !== null) {
        const long = Date.now() - away.current > AWAY_MS;
        away.current = null;
        if (long) void refetch();
      }
    };
    document.addEventListener('visibilitychange', turn);
    return () => {
      document.removeEventListener('visibilitychange', turn);
    };
  }, [enabled, refetch]);
  let mouth: MouthState = view.mouth === null ? 'loading' : 'ready';
  // Told at a later read too: the record leaves the screen with the right to see it.
  if (read.error instanceof TeethDenied) mouth = 'denied';
  else if (read.isError && view.mouth === null) mouth = isFetching ? 'loading' : 'failed';
  const reread = async () => {
    const again = await refetch();
    // Nothing of it is this member's to see: it holds nothing up.
    if (again.error instanceof TeethDenied) return true;
    if (again.isError || again.data === undefined) return false;
    saver.adopt(again.data);
    return true;
  };
  return { tenantId, visitId, saver, view, mouth, retry: () => void refetch(), reread, online };
}

/** The mouth on the patient's chart, only to be read. */
export function useChartTeeth(tenantId: string, patientId: string): TeethPage {
  const [saver] = useState(
    () => new TeethSaver({ visitId: '', me: '', send: () => Promise.resolve({ kind: 'none' }) }),
  );
  return useRead({ tenantId, patientId, visitId: null }, saver, true);
}

export interface VisitTeeth extends TeethPage {
  readonly kept: KeptOnDevice;
}
/** The teeth of an open visit; `opened`: they are to be read. */
export function useVisitTeeth({
  tenantId,
  visit,
  opened,
  during,
  made,
  charged,
}: {
  tenantId: string;
  visit: Visit;
  opened: boolean;
  /** Keeps the visit's signals waiting for the answer. */
  during: <T>(write: () => Promise<T>) => Promise<T>;
  /** This page made that version of the visit: its own signal reads nothing. */
  made: (version: number) => void;
  /** Its account has another line, or one less. */
  charged: () => void;
}): VisitTeeth {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { id, patient } = visit;
  const name = useProfile(useSignedIn()?.userId ?? '').data?.name ?? '';
  const me = visit.own ? visit.doctor.name : name;
  // Of the page as it is drawn last, for a saver that lives as long as the page.
  const reachable = useOnline();
  const now = useRef({ during, made, me, charged, reachable });
  useEffect(() => {
    now.current = { during, made, me, charged, reachable };
  }, [during, made, me, charged, reachable]);
  const [saver] = useState(() => {
    const send = teethSender(shell.api, id);
    return new TeethSaver({
      visitId: id,
      me: () => now.current.me,
      asks: () => now.current.reachable,
      onCharged: () => {
        now.current.charged();
      },
      send: (body) =>
        now.current.during(async () => {
          const answer = await send(body);
          // Said before the visit's own signals are looked at.
          if (answer.kind === 'answered' && answer.result.visit.writtenOn !== null)
            now.current.made(answer.result.visit.version);
          return answer;
        }),
    });
  });
  const writes = visit.teeth === 'record';
  const page = useRead({ tenantId, patientId: patient.id, visitId: id }, saver, opened);
  const { online, view } = page;
  useEffect(() => saver.open(), [saver]);
  useEffect(() => {
    if (online) saver.wake();
  }, [saver, online]);
  // What it takes no more is said by the visit: signed elsewhere, or no longer one's own.
  const closed = view.state.kind === 'closed';
  useEffect(() => {
    if (!closed) return;
    void queryClient.invalidateQueries({ queryKey: visitKey(tenantId, id) });
    void queryClient.invalidateQueries({ queryKey: teethKey(tenantId, id) });
  }, [closed, queryClient, tenantId, id]);
  const kept = useOpenPage(
    useCallback(
      (device) =>
        writes || saver.unsaved
          ? device.openTeeth({ visitId: id, patientName: patient.displayName }, saver)
          : null,
      [writes, id, patient.displayName, saver],
    ),
  );
  // Nobody records in the visit of another specialty (`read`): its signing reads no mouth that nobody
  // opened, for each reading is audited.
  const isLeft = visit.teeth === null || (visit.teeth === 'read' && !opened);
  return useMemo(
    () => ({ ...page, reread: isLeft ? () => Promise.resolve(true) : page.reread, kept }),
    [page, isLeft, kept],
  );
}
