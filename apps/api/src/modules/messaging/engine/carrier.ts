// Whether WhatsApp may carry a message of the clinic to a phone now (spec A-09 criteria 10, 14, 16,
// 22, 32; slice A-09-03): how the clinic's own WhatsApp stands, and what the phone said to it.
import type { WhatsAppStateName } from '@shifa/contracts';
import { type TaskReason, type Tx, whatsappOptIn } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { featureOn } from '../../entitlements/index.ts';
import { WHATSAPP_FEATURE } from '../opt-ins.ts';
import { platformStop, type SessionRow, sessionRow } from '../session-store.ts';
import { stateName } from '../state.ts';

/** How the clinic's WhatsApp stands for a message now. */
export interface Carrier {
  session: SessionRow | null;
  state: WhatsAppStateName;
}

export async function carrierOf(
  tx: Tx,
  tenantId: string,
  now: Date,
  { lock = false } = {},
): Promise<Carrier> {
  const session = await sessionRow(tx, { lock });
  const included = await featureOn(tx, tenantId, WHATSAPP_FEATURE, now);
  const stopped = included && (await platformStop(tx)) !== null;
  return { session, state: stateName(session, { included, stopped, now }) };
}

/** What the phones said to the clinic's number, or to an earlier one for those who said stop. */
export async function wordsOf(
  tx: Tx,
  phones: readonly string[],
  number: string | null,
): Promise<ReadonlyMap<string, 'on' | 'stopped'>> {
  const asked = [...new Set(phones)];
  if (asked.length === 0) return new Map();
  const rows = await tx
    .select({
      phone: whatsappOptIn.phoneE164,
      number: whatsappOptIn.numberE164,
      state: whatsappOptIn.state,
    })
    .from(whatsappOptIn)
    .where(inArray(whatsappOptIn.phoneE164, asked));
  const words = new Map<string, 'on' | 'stopped'>();
  for (const row of rows) {
    if (row.number === number) words.set(row.phone, row.state);
    // Who stopped the messages of the number before wants no message from a member's phone either.
    else if (row.state === 'stopped' && !words.has(row.phone)) words.set(row.phone, 'stopped');
  }
  return words;
}

/** Why a chart gets no message by itself; null when WhatsApp may carry one. */
export function refusalOf(
  word: 'on' | 'stopped' | undefined,
  state: WhatsAppStateName,
): Extract<TaskReason, 'opted_out' | 'whatsapp_stopped' | 'no_opt_in'> | null {
  if (word === 'stopped') return 'opted_out';
  if (state !== 'linked') return 'whatsapp_stopped';
  return word === 'on' ? null : 'no_opt_in';
}

/** The reason of a message whose time is over: what the person said comes before the time. */
export const lateReason = (refusal: ReturnType<typeof refusalOf>): TaskReason =>
  refusal === 'opted_out' || refusal === 'no_opt_in' ? refusal : 'too_late';
