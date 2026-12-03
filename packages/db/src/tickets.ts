// The public QR read's lookup (A-05-07): a ticket token's SHA-256 → the clinic, appointment,
// expiry and origin of its row, across clinics, before any clinic is known. One statement on
// shifa_app's pool with every `app.*` setting cleared, through the SECURITY DEFINER function of
// 20261202224729_a05_ticket_tokens_policies (owned by the NOLOGIN role shifa_ticket): no
// BYPASSRLS role and no second pool (ADR-0043). The caller then opens the clinic's scope.
import { sql } from 'drizzle-orm';
import { type ShifaDb, withoutContext } from './client.ts';

export interface FoundTicket {
  tenantId: string;
  appointmentId: string;
  expiresAt: Date;
  origin: 'server' | 'provisional';
}

const HASH = /^[0-9a-f]{64}$/;

/** The row of the token whose SHA-256 (hex) is `hashHex`, or null. */
export async function lookupTicket(db: ShifaDb, hashHex: string): Promise<FoundTicket | null> {
  if (!HASH.test(hashHex)) throw new Error('ticket hash must be 64 lower-case hex digits');
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{
      tenant_id: string;
      appointment_id: string;
      expires_at: Date | string;
      origin: 'server' | 'provisional';
    }>(sql`select tenant_id::text as tenant_id, appointment_id::text as appointment_id,
                  expires_at, origin
             from queue_ticket_lookup(${hashHex})`),
  );
  const row = rows[0];
  if (!row) return null;
  return {
    tenantId: row.tenant_id,
    appointmentId: row.appointment_id,
    expiresAt: new Date(row.expires_at),
    origin: row.origin,
  };
}
