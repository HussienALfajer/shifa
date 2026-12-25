// Tries of a code, counted per account before the code is known to be wrong (spec A-11b criteria 20, 38;
// slice A-11b-04): two at once wait for each other, and one that was right is taken off again.
import { type PatientDb, patientTry, type Tx } from '@shifa/db';
import { and, asc, eq, lte } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { lockPeople } from './families.service.ts';

const HOUR = 3_600_000;

type Kind = (typeof patientTry.$inferSelect)['kind'];

/** One more in this hour, or 429 with the seconds to wait; its id. */
export async function takeTry(
  tx: Tx,
  of: { accountId: string; kind: Kind; max: number; now: Date },
): Promise<string> {
  const { accountId, kind, max, now } = of;
  await lockPeople(tx, accountId);
  await tx.delete(patientTry).where(lte(patientTry.at, new Date(now.getTime() - HOUR)));
  const tries = await tx
    .select({ at: patientTry.at })
    .from(patientTry)
    .where(and(eq(patientTry.accountId, accountId), eq(patientTry.kind, kind)))
    .orderBy(asc(patientTry.at));
  const [first] = tries;
  if (first && tries.length >= max) {
    throw ApiError.rateLimited((first.at.getTime() + HOUR - now.getTime()) / 1000);
  }
  const [made] = await tx
    .insert(patientTry)
    .values({ accountId, kind, at: now })
    .returning({ id: patientTry.id });
  if (!made) throw new Error('try not written');
  return made.id;
}

/** It was right. */
export async function forgetTry(db: PatientDb, accountId: string, id: string): Promise<void> {
  await db.withAccount(accountId, (tx) => tx.delete(patientTry).where(eq(patientTry.id, id)));
}
