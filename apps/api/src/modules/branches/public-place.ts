// A branch's place as patients read it (spec A-11a criterion 50, gap 21; slice A-11a-02): its pin,
// landmark and public phone, and the platform's look at it. Once the clinic's page was published,
// a changed address, landmark or pin shows at once and joins the platform's queue, as does a branch
// added or restored; the first publishing sends every branch with an address. What was found right last stays beside the change.
import type { Branch, UpdateBranchRequest } from '@shifa/contracts';
import { type branch, branchPlaceCheck, membership, publicPage, type Tx } from '@shifa/db';
import { eq, inArray, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';

type BranchRow = typeof branch.$inferSelect;
type Place = typeof branchPlaceCheck.$inferSelect.place;
type PublicFields = Pick<Branch, 'pin' | 'landmark' | 'publicPhone' | 'placeCheck'>;

const placeOf = ({ address, landmark, pinLat, pinLng }: BranchRow): Place => ({
  address,
  landmark,
  pin: pinLat === null || pinLng === null ? null : { lat: pinLat, lng: pinLng },
});

/** The public fields of an edit as columns; a key left out stays as it is. */
export function publicColumns(
  { pin, landmark }: UpdateBranchRequest,
  publicPhone: string | null | undefined,
): Partial<Pick<BranchRow, 'pinLat' | 'pinLng' | 'landmark' | 'publicPhone'>> {
  return {
    ...(pin === undefined ? {} : { pinLat: pin?.lat ?? null, pinLng: pin?.lng ?? null }),
    ...(landmark === undefined ? {} : { landmark: landmark?.trim() ?? null }),
    ...(publicPhone === undefined ? {} : { publicPhone }),
  };
}

/** What the branch's card says of its public place. */
export async function publicFields(
  tx: Tx,
  rows: readonly BranchRow[],
): Promise<(row: BranchRow) => PublicFields> {
  const checks =
    rows.length === 0
      ? []
      : await tx
          .select({
            branchId: branchPlaceCheck.branchId,
            state: branchPlaceCheck.state,
            note: branchPlaceCheck.note,
          })
          .from(branchPlaceCheck)
          .where(
            inArray(
              branchPlaceCheck.branchId,
              rows.map((r) => r.id),
            ),
          );
  const byBranch = new Map(checks.map(({ branchId, ...check }) => [branchId, check]));
  return (row) => ({
    pin: placeOf(row).pin,
    landmark: row.landmark,
    publicPhone: row.publicPhone,
    placeCheck: byBranch.get(row.id) ?? null,
  });
}

/** Sends the places of `rows` to the platform's queue, named by the member who changed them. */
export async function sendPlaces(
  tx: Tx,
  scope: RequestScope,
  rows: readonly BranchRow[],
  now: Date,
): Promise<void> {
  if (rows.length === 0) return;
  const [member] = await tx
    .select({ name: membership.displayName })
    .from(membership)
    .where(eq(membership.userId, scope.userId));
  for (const row of rows) {
    const set = {
      state: 'waiting' as const,
      note: null,
      branchName: row.name,
      cityId: row.cityId,
      place: placeOf(row),
      changedAt: now,
      changedByName: member?.name ?? null,
    };
    await tx
      .insert(branchPlaceCheck)
      .values({ tenantId: scope.tenantId, branchId: row.id, ...set })
      .onConflictDoUpdate({
        target: [branchPlaceCheck.tenantId, branchPlaceCheck.branchId],
        set: { ...set, version: sql`${branchPlaceCheck.version} + 1` },
      });
  }
}

/** After an edit: a place that reads otherwise joins the queue once the page was published. */
export async function placeChanged(
  tx: Tx,
  scope: RequestScope,
  before: BranchRow,
  after: BranchRow,
  now: Date,
): Promise<void> {
  if (JSON.stringify(placeOf(before)) === JSON.stringify(placeOf(after))) return;
  await sendOnceShown(tx, scope, after, now);
}

/** A branch added or back from the archive: its address may stand on the page from now on. */
export async function placeAdded(
  tx: Tx,
  scope: RequestScope,
  row: BranchRow,
  now: Date,
): Promise<void> {
  if (row.address === null) return;
  await sendOnceShown(tx, scope, row, now);
}

async function sendOnceShown(
  tx: Tx,
  scope: RequestScope,
  row: BranchRow,
  now: Date,
): Promise<void> {
  const [page] = await tx.select({ state: publicPage.state }).from(publicPage);
  if (page === undefined || page.state === 'never') return;
  await sendPlaces(tx, scope, [row], now);
}
