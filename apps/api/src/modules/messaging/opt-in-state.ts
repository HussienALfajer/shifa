// What phones said to the clinic's number, for the screens (spec A-09 criteria 15, 16; slice
// A-09-04): on, stopped (also to a number the clinic had before), or never wrote.
import type { OptInState } from '@shifa/contracts';
import { type Tx, whatsappOptIn } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { sessionRow } from './session-store.ts';

export interface OptInStanding {
  state: OptInState;
  since: Date | null;
}

const NEVER: OptInStanding = { state: 'never', since: null };

export async function optInsOf(
  tx: Tx,
  phones: readonly string[],
): Promise<(phoneE164: string | undefined) => OptInStanding> {
  const asked = [...new Set(phones)];
  if (asked.length === 0) return () => NEVER;
  const number = (await sessionRow(tx))?.numberE164 ?? null;
  const rows = await tx
    .select({
      phone: whatsappOptIn.phoneE164,
      number: whatsappOptIn.numberE164,
      state: whatsappOptIn.state,
      at: whatsappOptIn.stateAt,
    })
    .from(whatsappOptIn)
    .where(inArray(whatsappOptIn.phoneE164, asked));
  const found = new Map<string, OptInStanding>();
  for (const row of rows) {
    if (row.number === number) found.set(row.phone, { state: row.state, since: row.at });
    else if (row.state === 'stopped' && !found.has(row.phone)) {
      found.set(row.phone, { state: 'stopped', since: row.at });
    }
  }
  return (phone) => found.get(phone ?? '') ?? NEVER;
}
