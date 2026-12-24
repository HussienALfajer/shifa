// The statements of the voice packs (spec A-10 criteria 7–11, 34, 43–45), in the super admin's
// transaction. A pack's state is read, never stored: its check on its row, its review from the marks
// of its clips' sounds, its publishing from the releases.
import {
  REQUIRED_VOICE_CLIPS,
  VOICE_CLIP_GROUPS,
  VOICE_CLIPS,
  type VoiceClipGroup,
  type VoicePackAction,
  VoicePackCheck,
  type VoicePackHead,
  type VoicePackState,
  type VoiceVerdict,
  voiceClip,
} from '@shifa/contracts';
import {
  type PlatformTx,
  voiceClipMark,
  voicePack,
  voicePackClip,
  voicePackRelease,
} from '@shifa/db';
import { desc, eq, getColumns, inArray, max, sql } from 'drizzle-orm';

/** `screens`: how many paired screens, in every clinic, last said they hold it whole. */
export type PackRow = typeof voicePack.$inferSelect & { screens: number };
export type ReleaseRow = typeof voicePackRelease.$inferSelect;

/** A clip of a pack with the last mark of its key and sound, in whichever version it was given. */
export interface ClipRow {
  packId: string;
  key: string;
  sha256: string;
  ms: number;
  mark: { verdict: VoiceVerdict; reviewer: string; at: Date; packId: string } | null;
}

/** Changes of the packs and of what is published run one at a time until commit. */
export async function lockPacks(tx: PlatformTx): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('voice_packs', 0))`);
}

const PACK = {
  ...getColumns(voicePack),
  screens: sql<number>`voice_pack_screens(${voicePack.version})`,
};

export const packRows = (tx: PlatformTx): Promise<PackRow[]> =>
  tx.select(PACK).from(voicePack).orderBy(desc(voicePack.uploadedAt), desc(voicePack.id));

export async function packRow(tx: PlatformTx, id: string): Promise<PackRow | null> {
  const [row] = await tx.select(PACK).from(voicePack).where(eq(voicePack.id, id));
  return row ?? null;
}

/** The newest first: the first is the version in use. */
export const releases = (tx: PlatformTx): Promise<ReleaseRow[]> =>
  tx.select().from(voicePackRelease).orderBy(desc(voicePackRelease.seq));

export async function clipRows(tx: PlatformTx, packIds: readonly string[]): Promise<ClipRow[]> {
  if (packIds.length === 0) return [];
  const last = tx
    .selectDistinctOn([voiceClipMark.clipKey, voiceClipMark.sha256])
    .from(voiceClipMark)
    .orderBy(voiceClipMark.clipKey, voiceClipMark.sha256, desc(voiceClipMark.seq))
    .as('last');
  const rows = await tx
    .select({
      packId: voicePackClip.packId,
      key: voicePackClip.key,
      sha256: voicePackClip.sha256,
      ms: voicePackClip.ms,
      verdict: last.verdict,
      reviewer: last.reviewer,
      at: last.at,
      markedIn: last.packId,
    })
    .from(voicePackClip)
    .leftJoin(
      last,
      sql`${last.clipKey} = ${voicePackClip.key} and ${last.sha256} = ${voicePackClip.sha256}`,
    )
    .where(inArray(voicePackClip.packId, [...packIds]));
  return rows.map(({ verdict, reviewer, at, markedIn, ...clip }) => ({
    ...clip,
    mark:
      verdict && reviewer !== null && at && markedIn
        ? { verdict, reviewer, at, packId: markedIn }
        : null,
  }));
}

export async function addMark(
  tx: PlatformTx,
  mark: Omit<typeof voiceClipMark.$inferInsert, 'seq'>,
): Promise<void> {
  const { clipKey, sha256 } = mark;
  const seq = tx
    .select({ seq: sql`coalesce(${max(voiceClipMark.seq)}, 0) + 1` })
    .from(voiceClipMark)
    .where(sql`${voiceClipMark.clipKey} = ${clipKey} and ${voiceClipMark.sha256} = ${sha256}`);
  await tx.insert(voiceClipMark).values({ ...mark, seq: sql`(${seq})` });
}

/**
 * Tells the screens of every clinic that what they may play changed (`voice`). The version is the
 * number of releases and verdicts so far: both are only ever added, one at a time (lockPacks).
 */
export async function signalScreens(tx: PlatformTx): Promise<void> {
  const version = (await tx.$count(voicePackRelease)) + (await tx.$count(voiceClipMark));
  await tx.execute(sql`select voice_pack_signal(${version}::integer)`);
}

const GROUP_TOTALS = new Map<VoiceClipGroup, number>(
  VOICE_CLIP_GROUPS.map((group) => [group, VOICE_CLIPS.filter((c) => c.group === group).length]),
);

/** How many of the clips a publishing needs are not «صحيح». */
export function missingOf(clips: readonly ClipRow[]): number {
  const right = new Set(clips.filter((c) => c.mark?.verdict === 'right').map((c) => c.key));
  return REQUIRED_VOICE_CLIPS.filter((c) => !right.has(c.key)).length;
}

function stateOf(pack: PackRow, clips: readonly ClipRow[], released: readonly ReleaseRow[]) {
  if (pack.state !== 'checked') return pack.state;
  if (released[0]?.packId === pack.id) return 'published';
  if (released.some((r) => r.packId === pack.id)) return 'superseded';
  return missingOf(clips) === 0 ? 'ready' : 'in_review';
}

const ALLOWED: Readonly<Record<VoicePackState, readonly VoicePackAction[]>> = {
  checking: [],
  failed: [],
  in_review: ['review'],
  ready: ['review', 'publish'],
  published: ['review'],
  superseded: ['review', 'restore'],
};

/** `clips`: of any packs; `released`: every release, the newest first. */
export function headOf(
  pack: PackRow,
  clips: readonly ClipRow[],
  released: readonly ReleaseRow[],
): VoicePackHead {
  const own = clips.filter((c) => c.packId === pack.id);
  const state = stateOf(pack, own, released);
  const times = [
    pack.uploadedAt,
    pack.checkedAt,
    released[0]?.at,
    ...own.map((c) => c.mark?.at),
  ].flatMap((at) => (at ? [at.getTime()] : []));
  const count = (group: VoiceClipGroup, verdict: VoiceVerdict) =>
    own.filter((c) => c.mark?.verdict === verdict && voiceClip(c.key)?.group === group).length;
  return {
    id: pack.id,
    version: pack.version,
    state,
    clipCount: pack.clipCount,
    bytes: pack.bytes,
    uploadedAt: pack.uploadedAt.toISOString(),
    uploadedBy: pack.uploadedByName,
    publishedAt: released.find((r) => r.packId === pack.id)?.at.toISOString() ?? null,
    progress: VOICE_CLIP_GROUPS.map((group) => ({
      group,
      total: GROUP_TOTALS.get(group) ?? 0,
      approved: count(group, 'right'),
      wrong: count(group, 'wrong'),
    })),
    // While it is checked the machine has not said its last word.
    checks: pack.state === 'failed' ? pack.checks.map((c) => VoicePackCheck.parse(c)) : [],
    screens: pack.screens,
    updatedAt: new Date(Math.max(...times)).toISOString(),
    allowed: [...ALLOWED[state]],
  };
}
