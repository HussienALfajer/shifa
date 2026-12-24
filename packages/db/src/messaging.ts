// The reads of messaging across clinics (A-09-02, A-09-03): which sessions are due for a health
// check and which clinics have a message or an installment due (ids only, as the relay reads its
// outbox), how many phones turned a clinic's messages on and how many messages wait (integers,
// ADR-0051). All through the SECURITY DEFINER functions of the two slices' policies.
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

/** Up to `batch` clinics with something for the message worker at `now` (A-09-03). */
export async function clinicsWithMessagesDue(
  db: ShifaDb,
  now: Date,
  batch: number,
): Promise<string[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ tenant_id: string }>(
      sql`select tenant_id::text as tenant_id
            from messages_due(${now.toISOString()}::timestamptz, ${batch}::integer)`,
    ),
  );
  return rows.map((r) => r.tenant_id);
}

/** Up to `batch` clinics with a task past its time or near it, or an old notice (A-09-04). */
export async function clinicsWithTasksDue(
  db: ShifaDb,
  now: Date,
  batch: number,
): Promise<string[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ tenant_id: string }>(
      sql`select tenant_id::text as tenant_id
            from message_tasks_due(${now.toISOString()}::timestamptz, ${batch}::integer)`,
    ),
  );
  return rows.map((r) => r.tenant_id);
}

/** The clinics with an installment due from one day to another (`YYYY-MM-DD`, at most 3 apart). */
export async function clinicsWithInstallmentsDue(
  db: ShifaDb,
  from: string,
  to: string,
): Promise<string[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ tenant_id: string }>(
      sql`select tenant_id::text as tenant_id
            from installments_due_clinics(${from}::date, ${to}::date)`,
    ),
  );
  return rows.map((r) => r.tenant_id);
}

/** How many messages of all clinics wait to leave now, in the platform's messaging actions. */
export async function messagesWaitingCount(tx: PlatformTx, now: Date): Promise<number> {
  const { rows } = await tx.execute<{ n: number }>(
    sql`select waiting as n from messages_waiting_count(${now.getTime()}::bigint)`,
  );
  return rows[0]?.n ?? 0;
}

/** How many phones turned messages on with the number the clinic has linked. */
export async function clinicOptInCount(tx: PlatformTx, tenantId: string): Promise<number> {
  assertUuid('tenantId', tenantId);
  const { rows } = await tx.execute<{ n: number }>(
    sql`select opt_ins as n from clinic_opt_in_count(${tenantId}::uuid)`,
  );
  return rows[0]?.n ?? 0;
}
