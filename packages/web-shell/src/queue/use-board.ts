// What the board does with each press (slice A-05-11; screen contract section «الدور اليوم»):
// sends the write, draws the card it answers at once (the realtime signal refetches the rest),
// and says what happened: «نُودي الرقم 13 إلى العيادة 3» with «تراجع» for 8 s (I8), the other
// device's call when two pressed at once (G5), the fresh card on `stale`, a refused arrival in
// words beside its card, the day read again when an appointment moved meanwhile. A-05-13: a write
// of criterion 22 goes through `write`: queued as its offline twin when the device is offline or
// its outbox is not empty, or when the online write got no answer (the same command id).
import { useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { sendOrQueue, type TwinSource } from '../offline/outbox.ts';
import type { CommandView } from '../offline/store.ts';
import { makeTwins } from '../offline/twins.ts';
import { useOffline } from '../offline/use-offline.tsx';
import { useClinicAppText } from '../patient-app/text.ts';
import { useShell } from '../providers.tsx';
import {
  command,
  type Envelope,
  type QueueCall,
  type QueueCard,
  type QueueResult,
  queueWrites,
  type TodayRead,
  todayKey,
} from './data.ts';
import { type QueueText, useQueueText } from './text.ts';

/** A sentence shown above a card until the next press on it, or until a newer card lands. */
export type Notices = Record<string, string>;

export interface BoardHooks {
  /** A write refused 403 `device_required` (OD-180): ask for the device. */
  deviceRequired?: () => void;
}

/**
 * Where the cards a press answers are held: today's board by default; «دوري» holds the doctor's
 * own card (A-05-15) and passes its own.
 */
export interface CardStore {
  draw: (card: QueueCard) => void;
  versionOf: (queueId: string) => number;
  refetch: () => Promise<void>;
}

export function useBoard(
  tenantId: string,
  branchId: string,
  store?: CardStore,
  hooks: BoardHooks = {},
) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const toast = useToast();
  const text = useQueueText();
  const appText = useClinicAppText();
  const writes = useMemo(() => queueWrites(shell.api), [shell.api]);
  const key = todayKey(tenantId, branchId);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  /** Each with the version of the card it was said about. */
  const [said, setSaid] = useState<Record<string, { words: string; version: number }>>({});
  const offline = useOffline();
  // The offline twins exist once the store holds today (else every write is online only).
  const twins = useMemo(
    () => (offline.db && offline.local ? makeTwins(offline.db, offline.local) : null),
    [offline.db, offline.local],
  );

  /**
   * Puts a card the server answered into the day held, at once, with the day's summary moved by
   * the card's change (its signal carries the version now held, so nothing refetches it).
   */
  const drawToday = (card: QueueCard) => {
    queryClient.setQueryData<TodayRead>(key, (held) => {
      if (!held) return held;
      const old = held.day.cards.find((c) => c.queueId === card.queueId);
      // A newer read of this card already landed: keep it.
      if (old && old.version > card.version) return held;
      return {
        ...held,
        day: {
          ...held.day,
          cards: held.day.cards.map((c) => (c.queueId === card.queueId ? card : c)),
          summary: old ? moved(held.day.summary, old, card) : held.day.summary,
        },
      };
    });
  };

  const draw = store?.draw ?? drawToday;
  const refetch = store?.refetch ?? (() => queryClient.invalidateQueries({ queryKey: key }));

  /** The version of the card held now (a move is decided on it; 409 `stale` otherwise). */
  const versionOf =
    store?.versionOf ??
    ((queueId: string) =>
      queryClient.getQueryData<TodayRead>(key)?.day.cards.find((c) => c.queueId === queueId)
        ?.version ?? 0);

  const notice = (queueId: string, words: string | null) => {
    const version = versionOf(queueId);
    setSaid((all) => {
      const rest = Object.fromEntries(Object.entries(all).filter(([id]) => id !== queueId));
      return words === null ? rest : { ...rest, [queueId]: { words, version } };
    });
  };
  // «نُودي الرقم 13 … قبل لحظة» is untrue of a card that moved on since.
  const notices: Notices = Object.fromEntries(
    Object.entries(said)
      .filter(([id, { version }]) => versionOf(id) <= version)
      .map(([id, { words }]) => [id, words]),
  );

  /** The common answer to a refusal; true when it was handled. `name`: whose row was pressed. */
  const refused = <T>(queueId: string, result: QueueResult<T>, name = ''): boolean => {
    if (result.kind === 'ok') return false;
    if (result.kind === 'noAnswer') {
      toast.show({ title: text('noAnswer'), type: 'error' });
      return true;
    }
    if (result.card) draw(result.card);
    switch (result.code) {
      case 'already_called':
        notice(queueId, racedWords(text, result.call));
        break;
      case 'stale':
        toast.show({ title: text('stale'), type: 'warning' });
        break;
      case 'invalid_transition':
        void refetch();
        toast.show({
          title: text('changed', { status: result.entryStatus ?? 'other' }),
          type: 'warning',
        });
        break;
      case 'visit_written':
        void refetch();
        toast.show({ ...visitWrittenWords(text, name), type: 'warning', duration: Infinity });
        break;
      case 'not_self_recorded':
        void refetch();
        toast.show({ title: appText('arrivalNotSelf'), type: 'warning' });
        break;
      case 'not_today':
        notice(queueId, text('notToday'));
        break;
      case 'outside_arrival_window':
        notice(queueId, text('outsideWindow'));
        break;
      case 'recall_too_soon':
        toast.show({ title: text('recallTooSoon'), type: 'warning' });
        break;
      case 'nobody_in_room':
        toast.show({ title: text('nobodyInRoom'), type: 'warning' });
        break;
      case 'nobody_waiting':
        toast.show({ title: text('nobodyWaiting'), type: 'warning' });
        break;
      case 'occurrence_not_live':
        toast.show({ title: text('notLive'), type: 'warning' });
        break;
      case 'undo_expired':
        toast.show({ title: text('undoExpired'), type: 'warning' });
        break;
      case 'device_required':
      case 'device_mismatch':
        if (hooks.deviceRequired) hooks.deviceRequired();
        else toast.show({ title: text('deviceRequired'), type: 'warning' });
        break;
      default:
        toast.show({ title: text('refused'), type: 'error' });
    }
    return true;
  };

  const hold = (queueId: string, on: boolean) => {
    setBusy((s) => {
      const next = new Set(s);
      if (on) next.add(queueId);
      else next.delete(queueId);
      return next;
    });
  };

  /** Runs a write of one card with the card busy, then draws what it answers. */
  async function run<T extends { card: QueueCard }>(
    queueId: string,
    send: () => Promise<QueueResult<T>>,
    name?: string,
  ): Promise<T | null> {
    hold(queueId, true);
    notice(queueId, null);
    const result = await send();
    hold(queueId, false);
    if (refused(queueId, result, name) || result.kind !== 'ok') return null;
    draw(result.value.card);
    return result.value;
  }

  /**
   * A write of criterion 22: online, or queued as its twin (offline, behind a pending outbox, or
   * when the online write got no answer, with the same id). Queued, the offline day is read again
   * and `onQueued` says so (by default «حُفظ على هذا الجهاز…»); the answer is then null.
   */
  async function write<T extends { card: QueueCard }>(
    queueId: string,
    online: (env: Envelope) => Promise<QueueResult<T>>,
    twin: TwinSource | null,
    onQueued?: (view: CommandView, attempted: boolean) => void,
    name?: string,
  ): Promise<T | null> {
    if (!offline.queue || twin === null) return run(queueId, () => online(command()), name);
    hold(queueId, true);
    notice(queueId, null);
    const result = await sendOrQueue(offline.queue, online, twin, { number: null }).catch(
      // The store refused (closed by a sign-out in another tab, storage blocked): not kept.
      () => ({ kind: 'noAnswer', network: false }) as const,
    );
    hold(queueId, false);
    if (result.kind === 'queued') {
      await offline.refresh();
      if (onQueued) onQueued(result.view, result.attempted === true);
      else toast.show({ title: text('queuedOffline') });
      return null;
    }
    if (refused(queueId, result, name) || result.kind !== 'ok') return null;
    draw(result.value.card);
    return result.value;
  }

  /** «نُودي الرقم 13 إلى العيادة 3» with «تراجع» for 8 s. */
  const announce = (queueId: string, call: QueueCall) => {
    toast.show({
      title: text('called', { number: call.ticketNumber, label: call.label }),
      type: 'success',
      duration: 8000,
      action: {
        label: text('undo'),
        onAction: () => {
          void run(queueId, () => writes.undo(call.callId)).then((answer) => {
            if (answer) toast.show({ title: text('undone') });
          });
        },
      },
    });
  };

  return {
    writes,
    twins,
    offline,
    busy,
    notices,
    notice,
    run,
    write,
    refused,
    draw,
    refetch,
    versionOf,
    announce,
    toast,
    text,
  };
}

export type Board = ReturnType<typeof useBoard>;

type Summary = TodayRead['day']['summary'];

/** The day's counts after one card changed from `old` to `now` (never below zero). */
function moved(summary: Summary, old: QueueCard, now: QueueCard): Summary {
  const by = (held: number, before: number, after: number) => Math.max(0, held - before + after);
  return {
    ...summary,
    waiting: by(summary.waiting, old.counts.waiting, now.counts.waiting),
    inRoom: by(summary.inRoom, old.inRoom ? 1 : 0, now.inRoom ? 1 : 0),
    done: by(summary.done, old.counts.done, now.counts.done),
    noShow: by(summary.noShow, old.counts.noShow, now.counts.noShow),
  };
}

/** Why «لم يحضر» is refused, and the one way to close the visit. */
export const visitWrittenWords = (text: QueueText, name: string) => ({
  title: text('visitWritten', { name }),
  description: text('visitWrittenNext', { name }),
});

function racedWords(text: QueueText, call: QueueCall | null): string {
  if (!call) return text('stale');
  return call.byDeviceLabel
    ? text('raced', { number: call.ticketNumber, device: call.byDeviceLabel })
    : text('racedNoDevice', { number: call.ticketNumber });
}
