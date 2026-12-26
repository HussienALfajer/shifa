// How a linked number's session moves (ADR-0036; spec A-09 criteria 14, 19), as pure functions
// shared by the clinics' numbers and the platform's. Events are ordered by the gateway's own time:
// an older one changes nothing. The service follows the gateway and never restarts, re-pairs or logs
// out a session by itself: only a person links a number again.
import type { WhatsAppStatus } from '@shifa/db';
import { type GatewayEvent, numberOf, scannedNow } from './gateway-events.ts';

export interface SessionFacts {
  status: WhatsAppStatus;
  statusAt: Date;
  numberE164: string | null;
  linkedAt: Date | null;
  /** While `scanning`: the gateway has not yet forgotten the number before it. */
  removalOwed: boolean;
}

export interface StatusChange {
  status: WhatsAppStatus;
  statusAt: Date;
  numberE164?: string;
  linkedAt?: Date;
}

type StatusEvent = Extract<GatewayEvent, { kind: 'status' }>;

/**
 * Whether the gateway still works on a session that nobody has linked here: it must be removed
 * there. An event from before the unlink is an ordinary late one.
 */
export function isStray(row: Pick<SessionFacts, 'status' | 'statusAt'>, event: GatewayEvent) {
  if (row.status !== 'not_linked' || event.at < row.statusAt) return false;
  if (event.kind === 'status') return event.status === 'WORKING';
  return event.kind !== 'ignored' && numberOf(event.me) !== null;
}

/** What a status of the gateway makes of the session; null when nothing changes. */
export function onStatus(
  row: SessionFacts,
  event: Pick<StatusEvent, 'at' | 'status' | 'before' | 'me'>,
): StatusChange | null {
  if (event.at < row.statusAt || row.status === 'not_linked') return null;
  // Still the session before it, of the old number: nobody has seen the new QR yet (audit L-4).
  if (row.status === 'scanning' && row.removalOwed) return null;
  const to = (status: WhatsAppStatus): StatusChange | null =>
    row.status === status ? null : { status, statusAt: event.at };
  switch (event.status) {
    case 'WORKING': {
      const number = numberOf(event.me);
      if (number === null) return null;
      const same = row.numberE164 === number && row.linkedAt !== null;
      // Also when it was linked all along: the time moves, so an older failure stays older.
      return {
        status: 'linked',
        statusAt: event.at,
        numberE164: number,
        // The phone came back by itself: linked since the day its owner linked it.
        ...(same ? {} : { linkedAt: event.at }),
      };
    }
    case 'SCAN_QR_CODE':
      // A QR again on a linked number: its phone unlinked it. A link being made stays as it is.
      if (row.status === 'linked') return to('unlinked_by_phone');
      return row.status === 'linking' ? to('scanning') : null;
    case 'FAILED':
      if (row.status === 'linked') return to('unlinked_by_phone');
      return row.status === 'linking' ? to('scanning') : null;
    default:
      return row.status === 'scanning' && scannedNow(event.status, event.before)
        ? to('linking')
        : null;
  }
}

/** The version of the risk text an owner accepts now, and its points (criterion 13). */
export const RISK = {
  version: 1,
  points: ['may_be_banned', 'dedicated_number', 'keep_online', 'no_personal_use'],
} as const;
