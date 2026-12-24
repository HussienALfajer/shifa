// The two reads of a clinic's WhatsApp across clinics (A-09-02): which sessions are due for a health
// check (ids only, as the relay reads its outbox) and how many phones turned a clinic's messages on
// (an integer, ADR-0051). Both through SECURITY DEFINER functions of the A-09-02 policies.
import { sql } from 'drizzle-orm';
import { type ShifaDb, withoutContext } from './client.ts';
import { assertUuid } from './context.ts';
import type { PlatformTx } from './platform.ts';

/** Up to `batch` clinics whose session was last checked before `before`, oldest first. */
export async function dueWhatsAppSessions(
  db: ShifaDb,
  before: Date,
  batch: number,
): Promise<string[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ tenant_id: string }>(
      sql`select tenant_id::text as tenant_id
            from whatsapp_sessions_due(${before.toISOString()}::timestamptz, ${batch}::integer)`,
    ),
  );
  return rows.map((r) => r.tenant_id);
}

/** How many phones turned messages on with the number the clinic has linked. */
export async function clinicOptInCount(tx: PlatformTx, tenantId: string): Promise<number> {
  assertUuid('tenantId', tenantId);
  const { rows } = await tx.execute<{ n: number }>(
    sql`select opt_ins as n from clinic_opt_in_count(${tenantId}::uuid)`,
  );
  return rows[0]?.n ?? 0;
}
