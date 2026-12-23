// What the super admin decided about each platform list (spec A-07 criterion 60; slice A-07-04),
// read by the clinics' transactions and the platform's alike (only the columns shifa_app may read).
import type { ClinicalListKey } from '@shifa/contracts';
import { clinicalListChange, clinicalListReview, type Tx } from '@shifa/db';
import { and, desc, eq } from 'drizzle-orm';

export interface ListState {
  /** The version enabled last, kept while hidden; null: none ever was. */
  readonly live: string | null;
  readonly hidden: boolean;
}

/** The list for every clinic now: its newest change decides. */
export async function listState(tx: Tx, key: ClinicalListKey): Promise<ListState> {
  const [last] = await tx
    .select({ action: clinicalListChange.action, version: clinicalListChange.version })
    .from(clinicalListChange)
    .where(eq(clinicalListChange.listKey, key))
    .orderBy(desc(clinicalListChange.seq))
    .limit(1);
  return { live: last?.version ?? null, hidden: last?.action === 'hide' };
}

/** The versions clinics were ever given: what a doctor may have picked from. */
export async function versionsGiven(tx: Tx, key: ClinicalListKey): Promise<Set<string>> {
  const rows = await tx
    .selectDistinct({ version: clinicalListChange.version })
    .from(clinicalListChange)
    .where(and(eq(clinicalListChange.listKey, key), eq(clinicalListChange.action, 'enable')));
  return new Set(rows.map((r) => r.version));
}

/** Who reviewed a version and when, null before its review. */
export async function reviewOf(
  tx: Tx,
  key: ClinicalListKey,
  version: string,
): Promise<{ reviewerName: string; reviewedOn: string } | null> {
  const [row] = await tx
    .select({
      reviewerName: clinicalListReview.reviewerName,
      reviewedOn: clinicalListReview.reviewedOn,
    })
    .from(clinicalListReview)
    .where(and(eq(clinicalListReview.listKey, key), eq(clinicalListReview.version, version)));
  return row ?? null;
}
