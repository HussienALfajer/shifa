// The rows of plan bundles and of their applications (spec A-08 criteria 17, 18, 45, 46; slice
// A-08-05), read and written in the transaction TenantDb opened. A bundle is read by its owner, and
// by the clinic's other doctors while it is shared; every write of one holds its owner's lock or
// the row's own. An application says what one bundle added to a visit, so it is undone whole.
import { type AppliedBundle, BundleDiagnosisInput, RxTemplateLineInput } from '@shifa/contracts';
import {
  type BundleFollowUpName,
  membership,
  planBundle,
  planBundleApplication,
  type Tx,
} from '@shifa/db';
import { and, asc, desc, eq, isNull, ne, or, type SQL, sql } from 'drizzle-orm';
import type { LineSaid } from './rx-lines.ts';

export type BundleRow = typeof planBundle.$inferSelect;
export type ApplicationRow = typeof planBundleApplication.$inferSelect;
export interface OwnedBundle {
  readonly row: BundleRow;
  readonly owner: { readonly name: string; readonly active: boolean };
}

export type KeptDiagnosis = BundleDiagnosisInput & { readonly id: string };
export type KeptLine = LineSaid & { readonly id: string };
/** A bundle's parts as they are kept. */
export interface KeptParts {
  readonly diagnoses: readonly KeptDiagnosis[];
  readonly lines: readonly KeptLine[];
  readonly advice: string | null;
  readonly followUp: BundleFollowUpName | null;
}

export function partsOf(row: BundleRow): KeptParts {
  const { advice, followUp } = row;
  return {
    diagnoses: row.diagnoses.map(({ id, ...said }) => ({
      ...BundleDiagnosisInput.parse(said),
      id: String(id),
    })),
    lines: row.lines.map(({ id, ...said }) => ({
      ...RxTemplateLineInput.parse(said),
      id: String(id),
    })),
    advice,
    followUp,
  };
}

// ---- Bundles ----

async function bundlesWhere(tx: Tx, where: SQL | undefined): Promise<OwnedBundle[]> {
  const { useCount, lastUsedAt, name, id } = planBundle;
  const rows = await tx
    .select({ row: planBundle, name: membership.displayName, status: membership.status })
    .from(planBundle)
    .innerJoin(membership, eq(membership.id, planBundle.memberId))
    .where(where)
    .orderBy(desc(useCount), sql`${lastUsedAt} desc nulls last`, asc(name), asc(id));
  return rows.map(({ row, name: owner, status }) => ({
    row,
    owner: { name: owner, active: status === 'active' },
  }));
}

export const bundlesOf = (tx: Tx, me: string): Promise<OwnedBundle[]> =>
  bundlesWhere(tx, eq(planBundle.memberId, me));

/** Those the clinic's other doctors share, who left too. */
export const sharedBundles = (tx: Tx, me: string): Promise<OwnedBundle[]> =>
  bundlesWhere(tx, and(eq(planBundle.shared, true), ne(planBundle.memberId, me)));

/** A bundle the member may use: their own or a shared one. */
export async function usableBundle(
  tx: Tx,
  me: string,
  id: string,
): Promise<OwnedBundle | undefined> {
  const usable = or(eq(planBundle.memberId, me), eq(planBundle.shared, true));
  const [found] = await bundlesWhere(tx, and(eq(planBundle.id, id), usable));
  return found;
}

/** The bundle held until the transaction ends, so what is applied is what was read. */
export async function lockBundle(tx: Tx, me: string, id: string): Promise<BundleRow | undefined> {
  const [row] = await tx
    .select()
    .from(planBundle)
    .where(and(eq(planBundle.id, id), or(eq(planBundle.memberId, me), eq(planBundle.shared, true))))
    .for('update');
  return row;
}

/** A doctor's writes of their own bundles run one at a time. */
export const lockOwner = async (tx: Tx, me: string): Promise<void> => {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('plan_bundle'), hashtext(${me}))`);
};

type Written = Pick<BundleRow, 'name' | 'matchKey' | 'shared'> & { readonly parts: KeptParts };

const columnsOf = ({ parts, ...set }: Written) => ({
  ...set,
  diagnoses: parts.diagnoses.map((d) => ({ ...d })),
  lines: parts.lines.map((l) => ({ ...l })),
  advice: parts.advice,
  followUp: parts.followUp,
});

export async function insertBundle(
  tx: Tx,
  { tenantId, me, at }: { tenantId: string; me: string; at: Date },
  written: Written,
): Promise<string> {
  const [row] = await tx
    .insert(planBundle)
    .values({ tenantId, memberId: me, ...columnsOf(written), createdAt: at, updatedAt: at })
    .returning({ id: planBundle.id });
  if (!row) throw new Error('plan bundle not written');
  return row.id;
}

export async function changeBundle(tx: Tx, id: string, at: Date, written: Written): Promise<void> {
  await tx
    .update(planBundle)
    .set({ ...columnsOf(written), version: sql`${planBundle.version} + 1`, updatedAt: at })
    .where(eq(planBundle.id, id));
}

export async function deleteBundle(tx: Tx, id: string): Promise<void> {
  await tx.delete(planBundle).where(eq(planBundle.id, id));
}

/** Counted by everyone who applies it; its version stays. */
export async function countUse(tx: Tx, id: string, at: Date): Promise<void> {
  await tx
    .update(planBundle)
    .set({ useCount: sql`${planBundle.useCount} + 1`, lastUsedAt: at })
    .where(eq(planBundle.id, id));
}

// ---- Applications ----

/** The visit's applications not undone, oldest first. */
export function standingApplications(tx: Tx, visitId: string): Promise<ApplicationRow[]> {
  const { appliedAt, id, undoneAt } = planBundleApplication;
  return tx
    .select()
    .from(planBundleApplication)
    .where(and(eq(planBundleApplication.visitId, visitId), isNull(undoneAt)))
    .orderBy(asc(appliedAt), asc(id));
}

export async function findApplication(tx: Tx, id: string): Promise<ApplicationRow | undefined> {
  const [row] = await tx
    .select()
    .from(planBundleApplication)
    .where(eq(planBundleApplication.id, id));
  return row;
}

export async function insertApplication(
  tx: Tx,
  values: Omit<typeof planBundleApplication.$inferInsert, 'id' | 'undoneAt' | 'undoneBy'>,
): Promise<ApplicationRow> {
  const [row] = await tx.insert(planBundleApplication).values(values).returning();
  if (!row) throw new Error('bundle application not written');
  return row;
}

export async function undoApplication(
  tx: Tx,
  id: string,
  { userId, at }: { userId: string; at: Date },
): Promise<void> {
  await tx
    .update(planBundleApplication)
    .set({ undoneAt: at, undoneBy: userId })
    .where(eq(planBundleApplication.id, id));
}

/** Whether a bundle began this prescription, so it goes once nothing is left in it. */
export async function begunByBundle(tx: Tx, prescriptionId: string): Promise<boolean> {
  const { id, prescriptionBegun } = planBundleApplication;
  const [row] = await tx
    .select({ id })
    .from(planBundleApplication)
    .where(
      and(eq(planBundleApplication.prescriptionId, prescriptionId), eq(prescriptionBegun, true)),
    )
    .limit(1);
  return row !== undefined;
}

/** The follow-up an application proposed. */
export const plannedOf = ({ followUp, followUpOn }: ApplicationRow): AppliedBundle['followUp'] =>
  followUp === null || followUpOn === null ? null : { interval: followUp, date: followUpOn };

export const appliedView = (row: ApplicationRow): AppliedBundle => ({
  applicationId: row.id,
  name: row.bundleName,
  appliedAt: row.appliedAt.toISOString(),
  followUp: plannedOf(row),
});
