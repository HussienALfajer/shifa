// The lines of «سجل النداءات» (slice A-10-05; spec A-10 criteria 24, 32, 42): what each screen did with a
// call and why, in the words a receptionist needs; and, offline, the calls this device knows of.
// Numbers and places, never a patient. Pure.
import {
  type CallLogItem,
  type CallLogSummary,
  type CallResult,
  VOICE_SOUND_RULES,
} from '@shifa/contracts';
import type { SoundResultKind } from '@shifa/ui';
import type { LocalDay } from '../../offline/local-day.ts';
import type { OutboxEntry } from '../../offline/store.ts';
import type { VoiceText } from '../text.ts';

export interface LogRow extends Omit<CallLogItem, 'callId' | 'ticketNumber'> {
  id: string;
  /** As printed: «14», or «م17» of a ticket made offline. */
  number: string;
  /** Made here and still to be sent. */
  unsent: boolean;
}

export const rowOf = ({ callId, ticketNumber, ...call }: CallLogItem): LogRow => ({
  ...call,
  id: callId,
  number: String(ticketNumber),
  unsent: false,
});

export interface Said {
  id: string;
  /** Null while the screen may still answer. */
  kind: SoundResultKind | null;
  /** Null: the reception's window. */
  screen: string | null | undefined;
  note: string | null;
}

/** One screen's word on one call. */
function saidBy(text: VoiceText, call: LogRow, result: CallResult, voiceEnabled: boolean): Said {
  const said = (kind: SoundResultKind, note: string | null = null): Said => ({
    id: result.screenId ?? 'window',
    kind,
    screen: result.screenName,
    note,
  });
  if (!voiceEnabled) return said('shown');
  const { reason } = result;
  switch (result.result) {
    case 'voice':
      return said('voice');
    case 'partial':
    case 'chime': {
      const missing = result.result === 'partial' ? 'logNotePlaceMissing' : 'logNoteNumberMissing';
      const why =
        reason === 'clip_missing' ? missing : reason === 'clip_stopped' ? 'logNoteStopped' : null;
      return said(result.result, why === null ? null : text(why));
    }
    case 'missed': {
      const seconds = Math.round((Date.parse(result.at) - Date.parse(call.at)) / 1000);
      return said('missed', seconds > 0 ? text('logNoteLate', { seconds }) : null);
    }
    case 'silent':
      if (reason === 'quiet' || reason === 'muted' || reason === 'undone') return said(reason);
      if (reason === 'show_only' || reason === 'voice_off') return said('shown');
      return said('silent', reason === 'blocked' ? text('logNoteBlocked') : null);
  }
}

/** «النتيجة على كل شاشة»: a line a screen, or why there is none. */
export function saidOf(text: VoiceText, call: LogRow, voiceEnabled: boolean): Said[] {
  const alone = (kind: SoundResultKind | null, note: string | null = null): Said[] => [
    { id: 'none', kind, screen: undefined, note },
  ];
  if (call.unsent) return alone(null, text('logNoteUnsent'));
  if (call.results.length > 0) {
    return call.results.map((result) => saidBy(text, call, result, voiceEnabled));
  }
  if (!voiceEnabled) return alone('shown');
  if (call.undone) return alone('undone');
  if (call.state === 'waiting') return alone(null, text('logWaiting'));
  if (call.state === 'unconfirmed')
    return alone('none', text('logNoteUnconfirmed', { seconds: VOICE_SOUND_RULES.confirmSeconds }));
  return alone('shown');
}

export const totalsOf = (rows: readonly LogRow[]): CallLogSummary => {
  const standing = rows.filter((r) => !r.undone);
  const count = (of: (r: LogRow) => boolean) => standing.filter(of).length;
  return {
    calls: standing.length,
    heard: count((r) => r.state === 'heard'),
    unheard: count((r) => r.state === 'unconfirmed'),
    recalls: count((r) => r.kind === 'recall'),
  };
};

/** The queue a command called from, or null when it called nobody. */
function queueOf({ command }: Pick<OutboxEntry, 'command'>, local: LocalDay): string | null {
  const { appointmentId, queueId } = command.payload;
  if (command.type === 'recall' || (command.type === 'next' && appointmentId))
    return queueId ?? null;
  if (command.type === 'call') return local.entries.get(appointmentId ?? '')?.queueId ?? null;
  return null;
}

/** The calls made on this device, newest first: sent already or waiting for the link. */
export function deviceRows(
  commands: readonly (Pick<OutboxEntry, 'command' | 'view'> & { sent: boolean })[],
  local: LocalDay | null,
  me: string | null,
): LogRow[] {
  if (local === null) return [];
  const rows = commands.flatMap(({ command, view, sent }): LogRow[] => {
    const queueId = queueOf({ command }, local);
    const card = local.day.cards.find((c) => c.queueId === queueId);
    if (!card || view.number === null) return [];
    return [
      {
        id: command.commandId,
        at: command.deviceTime,
        number: view.number,
        destination: card.room?.name ?? card.doctor.name,
        doctorName: card.doctor.name,
        calledBy: me,
        kind: command.type === 'recall' ? 'recall' : 'call',
        undone: false,
        state: 'not_expected',
        results: [],
        unsent: !sent,
      },
    ];
  });
  return rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** This device's rows over the ones read before the link went, each call once. */
export function offlineRows(device: readonly LogRow[], read: readonly LogRow[]): LogRow[] {
  const held = new Set(read.map((r) => r.id));
  return [...device.filter((r) => r.unsent || !held.has(r.id)), ...read].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  );
}
