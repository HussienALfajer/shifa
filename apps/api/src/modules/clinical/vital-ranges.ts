// The reference ranges in force in a clinic (spec A-07 criteria 9, 56; OD-233; slice A-07-03): the
// clinic's own over the platform version it follows. A clinic follows the newest version until its
// first vitals or settings save fixes the one it has (`clinical_setup.ranges_version`); a later one
// then waits for its owner (gap 26).
import {
  canonicalVital,
  isClassified,
  type RangedVital,
  type VitalBand,
  type VitalRange,
  type VitalRangeSet,
} from '@shifa/clinical-templates';
import type { VitalRangeSource } from '@shifa/contracts';
import { clinicalSetup, type Tx, vitalRange } from '@shifa/db';
import { eq } from 'drizzle-orm';

/** Injection token of the platform's published ranges, oldest first (production's by default). */
export const VITAL_RANGE_VERSIONS = Symbol('VITAL_RANGE_VERSIONS');
export type VitalRangeVersions = readonly VitalRangeSet[];

export type SetupRow = typeof clinicalSetup.$inferSelect;
type ClinicRange = VitalRange & { setBy: string; setAt: Date };

export interface RangesInForce {
  readonly platform: VitalRangeSet;
  /** The version waiting for the owner, null when the clinic follows the newest. */
  readonly newVersion: string | null;
  /** The settings' version (0 before the first save). */
  readonly version: number;
  /** The clinic's own ranges by `vital:band`. */
  readonly own: ReadonlyMap<string, ClinicRange>;
}

export function newestOf(versions: VitalRangeVersions): VitalRangeSet {
  const newest = versions.at(-1);
  if (!newest) throw new Error('no published vital ranges');
  return newest;
}

const keyOf = (vital: RangedVital, band: VitalBand) => `${vital}:${band}`;

/** The clinic's setup row, created on first need with the newest ranges. */
export async function ensureSetup(
  tx: Tx,
  tenantId: string,
  versions: VitalRangeVersions,
): Promise<void> {
  await tx
    .insert(clinicalSetup)
    .values({ tenantId, rangesVersion: newestOf(versions).version })
    .onConflictDoNothing();
}

/** The setup row locked until the transaction ends: the clinic's saves run one at a time. */
export async function lockSetup(
  tx: Tx,
  tenantId: string,
  versions: VitalRangeVersions,
): Promise<SetupRow> {
  await ensureSetup(tx, tenantId, versions);
  const [row] = await tx
    .select()
    .from(clinicalSetup)
    .where(eq(clinicalSetup.tenantId, tenantId))
    .for('update');
  if (!row) throw new Error('clinical setup row not visible in its own clinic');
  return row;
}

/**
 * The ranges now. A set being marked passes `hold`: a settings save then waits for it, so the
 * version stored with the marks is that of the ranges that gave them.
 */
export async function rangesInForce(
  tx: Tx,
  tenantId: string,
  versions: VitalRangeVersions,
  { hold = false }: { hold?: boolean } = {},
): Promise<RangesInForce> {
  const setups = tx.select().from(clinicalSetup).where(eq(clinicalSetup.tenantId, tenantId));
  const [setup] = hold ? await setups.for('share') : await setups;
  const newest = newestOf(versions);
  const platform = setup ? versions.find((v) => v.version === setup.rangesVersion) : newest;
  if (!platform) throw new Error('the clinic follows vital ranges that are not published');
  const rows = await tx.select().from(vitalRange).where(eq(vitalRange.tenantId, tenantId));
  const own = new Map<string, ClinicRange>();
  for (const { vital, ageBand, low, high, setBy, setAt } of rows) {
    if (low === null || high === null) continue;
    own.set(keyOf(vital, ageBand), {
      low: canonicalVital(vital, low),
      high: canonicalVital(vital, high),
      setBy,
      setAt,
    });
  }
  return {
    platform,
    newVersion: platform === newest ? null : newest.version,
    version: setup?.version ?? 0,
    own,
  };
}

export interface RangeOf {
  readonly range: VitalRange | null;
  readonly source: VitalRangeSource;
  /** The clinic's own row behind it. */
  readonly own: ClinicRange | null;
}

/** The range of `vital` in `band`, and where it comes from. */
export function rangeOf(ranges: RangesInForce, vital: RangedVital, band: VitalBand): RangeOf {
  if (!isClassified(vital, band)) return { range: null, source: 'not_classified', own: null };
  const own = ranges.own.get(keyOf(vital, band)) ?? null;
  if (own) return { range: own, source: 'clinic', own };
  const range = ranges.platform.ranges[band][vital] ?? null;
  return { range, source: range ? 'platform' : 'pending_review', own: null };
}
