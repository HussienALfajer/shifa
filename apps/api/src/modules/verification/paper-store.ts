// The doctor's own rows of a verification (spec A-11a criteria 1 to 5; slice A-11a-02), read and
// written in a transaction that carries the person: row security shows nobody else's. A paper is
// `uploading`, then `ready` until it is sent; one of a kind takes the place of the one before it,
// which is `replaced` and loses its bytes at the next cleaning.
import type { PaperKind } from '@shifa/contracts';
import { doctorProfile, doctorVerification, type Tx, verificationPaper } from '@shifa/db';
import { and, asc, eq, gt, inArray, ne, sql } from 'drizzle-orm';

export type VerificationRow = typeof doctorVerification.$inferSelect;
export type ProfileRow = typeof doctorProfile.$inferSelect;
export type PaperRow = typeof verificationPaper.$inferSelect;

/** The doctor's sends and the platform's decisions on them, one at a time. */
export async function lockVerification(tx: Tx, userId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('doctor_verification'), hashtext(${userId}))`,
  );
}

export interface Held {
  verification: VerificationRow | null;
  profile: ProfileRow | null;
  /** All but the replaced ones, oldest first. */
  papers: PaperRow[];
}

export async function heldOf(tx: Tx, userId: string): Promise<Held> {
  const [verification] = await tx
    .select()
    .from(doctorVerification)
    .where(eq(doctorVerification.userId, userId));
  const [profile] = await tx.select().from(doctorProfile).where(eq(doctorProfile.userId, userId));
  const papers = await tx
    .select()
    .from(verificationPaper)
    .where(and(eq(verificationPaper.userId, userId), ne(verificationPaper.state, 'replaced')))
    .orderBy(asc(verificationPaper.createdAt), asc(verificationPaper.id));
  return { verification: verification ?? null, profile: profile ?? null, papers };
}

/** Papers of a kind in one of the states. */
export const ofKind = (
  papers: readonly PaperRow[],
  kind: PaperKind,
  ...states: PaperRow['state'][]
) => papers.filter((p) => p.kind === kind && states.includes(p.state));

/** Those give their place up; their bytes go at the next cleaning. */
export async function replacePapers(tx: Tx, papers: readonly PaperRow[], now: Date): Promise<void> {
  if (papers.length === 0) return;
  await tx
    .update(verificationPaper)
    .set({ state: 'replaced', deleteAfter: now })
    .where(
      inArray(
        verificationPaper.id,
        papers.map((p) => p.id),
      ),
    );
}

/** When the doctor's recent uploads began, oldest first. */
export async function startsSince(tx: Tx, userId: string, since: Date): Promise<Date[]> {
  const rows = await tx
    .select({ at: verificationPaper.createdAt })
    .from(verificationPaper)
    .where(and(eq(verificationPaper.userId, userId), gt(verificationPaper.createdAt, since)))
    .orderBy(asc(verificationPaper.createdAt));
  return rows.map((r) => r.at);
}

/** The doctor's own paper that was not replaced; nobody else's is ever found. */
export async function ownPaper(tx: Tx, userId: string, id: string): Promise<PaperRow | null> {
  const [row] = await tx
    .select()
    .from(verificationPaper)
    .where(
      and(
        eq(verificationPaper.id, id),
        eq(verificationPaper.userId, userId),
        ne(verificationPaper.state, 'replaced'),
      ),
    );
  return row ?? null;
}

/** Whether the chunk at `offset` was the next one, and is now counted. */
export async function advance(tx: Tx, id: string, offset: number, by: number): Promise<boolean> {
  const done = await tx
    .update(verificationPaper)
    .set({ received: offset + by })
    .where(
      and(
        eq(verificationPaper.id, id),
        eq(verificationPaper.state, 'uploading'),
        eq(verificationPaper.received, offset),
      ),
    )
    .returning({ id: verificationPaper.id });
  return done.length === 1;
}
