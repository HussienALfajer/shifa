// The breaker (ADR-0036; spec A-09 criteria 14, 19): a refusal by WhatsApp (463, 475) or a new
// warning on the account stops the clinic's sending for 24 hours, and then until its owner resumes.
// A later refusal only lengthens a pause, never shortens it, and unlinking or linking again does
// not end one. A warning that still stands after the owner resumed does not pause again: only
// another one, or a refusal, does.
import { WHATSAPP_RULES } from '@shifa/contracts';
import type { Tx, WhatsAppCause } from '@shifa/db';
import { NO_PERSON } from '../../access/index.ts';
import {
  auditWhatsApp,
  countToday,
  saveSession,
  type SessionRow,
  type SessionSet,
} from './session-store.ts';

/** Pauses sending; `more` is written in the same step. */
export async function pauseSending(
  tx: Tx,
  row: SessionRow,
  of: { cause: WhatsAppCause; at: Date; now: Date; requestId: string },
  more: SessionSet = {},
): Promise<SessionRow> {
  const until = new Date(of.now.getTime() + WHATSAPP_RULES.pauseHours * 3_600_000);
  const saved = await saveSession(tx, row, {
    ...more,
    needsResume: true,
    pausedUntil: row.pausedUntil !== null && row.pausedUntil > until ? row.pausedUntil : until,
    cause: of.cause,
    causeAt: of.at,
  });
  await countToday(tx, row.tenantId, 'warnings', of.now);
  await auditWhatsApp(
    tx,
    { tenantId: row.tenantId, userId: NO_PERSON, requestId: of.requestId },
    'whatsapp.paused',
    { cause: of.cause },
  );
  return saved;
}

/** Applies what an event or a health check says of the account's standing warning. */
export async function applyWarning(
  tx: Tx,
  row: SessionRow,
  of: { warning: string | null; at: Date; now: Date; requestId: string },
): Promise<SessionRow> {
  if (of.warning === row.warning) return row;
  // An event older than the last cause says nothing about the account now.
  if (row.causeAt !== null && of.at <= row.causeAt) return row;
  if (of.warning === null) return saveSession(tx, row, { warning: null }, { told: false });
  return pauseSending(tx, row, { ...of, cause: 'warned' }, { warning: of.warning });
}
