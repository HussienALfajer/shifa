// Writing the public page's rows (A-11a-02): the page's own version, which every change of the owner
// takes, and a doctor's row in the clinic, made with their number on the page the first time it is
// needed. One change of a clinic's page at a time (`lockPage`). In the caller's transaction.
import { doctorListing, publicPage, type Tx } from '@shifa/db';
import { and, eq, max, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { ListingRow, PageRow } from './facts.ts';

export interface Command {
  commandId: string;
  expectVersion: number;
}

/** One change of the clinic's page at a time, whoever makes it. */
export async function lockPage(tx: Tx, tenantId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('public_page'), hashtext(${tenantId}))`,
  );
}

/**
 * The page's row before a change: `replayed` when this command was the last one; 409 `stale` when
 * someone saved since `expectVersion` (0: no row yet).
 */
export async function pageForChange(
  tx: Tx,
  { tenantId }: RequestScope,
  { commandId, expectVersion }: Command,
): Promise<{ page: PageRow | null; replayed: boolean }> {
  await lockPage(tx, tenantId);
  const [page] = await tx.select().from(publicPage);
  if (page?.lastCommandId === commandId) return { page, replayed: true };
  if ((page?.version ?? 0) !== expectVersion) throw new ApiError(409, 'stale');
  return { page: page ?? null, replayed: false };
}

/** Writes the page's row under its next version. */
export async function savePage(
  tx: Tx,
  scope: RequestScope,
  { commandId, expectVersion }: Command,
  now: Date,
  set: Partial<Pick<PageRow, 'state' | 'firstPublishedAt' | 'publishedAt'>> = {},
): Promise<void> {
  const row = {
    ...set,
    version: expectVersion + 1,
    lastCommandId: commandId,
    updatedBy: scope.userId,
    updatedAt: now,
  };
  await tx
    .insert(publicPage)
    .values({ tenantId: scope.tenantId, ...row })
    .onConflictDoUpdate({ target: publicPage.tenantId, set: row });
}

/** Changes the doctor's row in the clinic; the first change gives them the next number. */
export async function saveListing(
  tx: Tx,
  { tenantId }: RequestScope,
  memberId: string,
  set: Partial<Pick<ListingRow, 'agreed' | 'agreedAt' | 'feeServiceId' | 'hidePhoto' | 'hideText'>>,
  now: Date,
): Promise<void> {
  const changed = await tx
    .update(doctorListing)
    .set({ ...set, updatedAt: now })
    .where(and(eq(doctorListing.tenantId, tenantId), eq(doctorListing.memberId, memberId)))
    .returning({ memberId: doctorListing.memberId });
  if (changed.length > 0) return;
  const [last] = await tx.select({ number: max(doctorListing.number) }).from(doctorListing);
  await tx
    .insert(doctorListing)
    .values({ tenantId, memberId, number: (last?.number ?? 0) + 1, ...set });
}
