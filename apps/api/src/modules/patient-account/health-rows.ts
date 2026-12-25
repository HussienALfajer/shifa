// What an account says of its people's health (spec A-11b criteria 27, 48; slice A-11b-04), read and written
// in its own transaction. A clinic gets a copy only where it is shared (clinical/told-by-patient.ts).
import { patientHealth, type Tx } from '@shifa/db';
import { eq, sql } from 'drizzle-orm';

export type HealthRow = typeof patientHealth.$inferSelect;
type Said = Pick<HealthRow, 'allergies' | 'chronic' | 'medicines' | 'blood'>;

export async function healthIn(tx: Tx, personId: string): Promise<HealthRow | null> {
  const [row] = await tx.select().from(patientHealth).where(eq(patientHealth.personId, personId));
  return row ?? null;
}

/** The answers whole, over `before`; the caller holds the account and compared the version. */
export async function writeHealth(
  tx: Tx,
  of: { accountId: string; personId: string; commandId: string; now: Date },
  said: Said,
): Promise<void> {
  const { accountId, personId, commandId, now } = of;
  const set = { ...said, commandId, updatedAt: now };
  await tx
    .insert(patientHealth)
    .values({ personId, accountId, ...set })
    .onConflictDoUpdate({
      target: patientHealth.personId,
      set: { ...set, version: sql`${patientHealth.version} + 1` },
    });
}
