// «حزم الصوت» of the super admin (spec A-10 criteria 9–11, 34, 35, 43–45; slice A-10-02): the
// versions, a version's clips and their sound, a listener's verdict, publishing and the return to an
// earlier version. Each call is one withPlatformAdmin() transaction with its audit row: the version,
// the clip's key and the verdict, never the listener's name, which stays on the mark.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type MarkedVoiceClip,
  type MarkVoiceClipRequest,
  VOICE_CLIPS,
  VOICE_PACK_RULES,
  type VoiceClip,
  type VoiceClipFilter,
  type VoiceClipList,
  type VoiceClipsQuery,
  type VoicePackHead,
  type VoicePackList,
  voiceClip,
} from '@shifa/contracts';
import {
  type AuditTarget,
  type PlatformDb,
  type PlatformEvent,
  type PlatformTx,
  voiceClipAudio,
  voicePackClip,
  voicePackRelease,
} from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { SupportDirectory } from '../identity/index.ts';
import { PackChecks } from './pack-check.service.ts';
import {
  addMark,
  type ClipRow,
  clipRows,
  headOf,
  lockPacks,
  missingOf,
  type PackRow,
  packRow,
  packRows,
  releases,
  signalScreens,
} from './pack-store.ts';
import { VOICE_PLATFORM_DB } from './tokens.ts';

const PLACE = new Map(VOICE_CLIPS.map((clip, i) => [clip.key, i]));
const placeOf = (key: string) => PLACE.get(key) ?? VOICE_CLIPS.length;

function clipView({ packId, key, sha256, ms, mark }: ClipRow): VoiceClip {
  const known = voiceClip(key);
  if (!known) throw new Error(`a stored voice clip of no known key: ${key}`);
  return {
    ...{ key, group: known.group, text: known.text, sha256, ms },
    mark: mark && {
      verdict: mark.verdict,
      reviewer: mark.reviewer,
      at: mark.at.toISOString(),
      kept: mark.packId !== packId,
    },
    usable: mark?.verdict === 'right',
  };
}

const markOf = (clip: ClipRow): Exclude<VoiceClipFilter, 'all'> => clip.mark?.verdict ?? 'waiting';

@Injectable()
export class VoicePacks {
  constructor(
    @Inject(VOICE_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(SupportDirectory) private readonly directory: SupportDirectory,
    @Inject(PackChecks) private readonly checks: PackChecks,
  ) {}

  async list({ userId }: Principal, requestId: string): Promise<VoicePackList> {
    const { packs, items } = await this.#run(userId, 'voice_pack.listed', requestId, async (tx) => {
      const rows = await packRows(tx);
      const clips = await clipRows(
        tx,
        rows.filter((p) => p.state === 'checked').map((p) => p.id),
      );
      const released = await releases(tx);
      return { packs: rows, items: rows.map((p) => headOf(p, clips, released)) };
    });
    // One a restart left half checked.
    for (const pack of packs) if (pack.state === 'checking') this.checks.start(pack.id, userId);
    return { items };
  }

  clips(
    { userId }: Principal,
    id: string,
    { mark, cursor }: VoiceClipsQuery,
    requestId: string,
  ): Promise<VoiceClipList> {
    return this.#onPack(userId, 'voice_pack.viewed', id, requestId, async (tx) => {
      const all = (await clipRows(tx, [id])).sort((a, b) => placeOf(a.key) - placeOf(b.key));
      const counts = { waiting: 0, wrong: 0, right: 0, all: all.length };
      for (const clip of all) counts[markOf(clip)] += 1;
      const after = cursor === undefined ? -1 : placeOf(cursor);
      const rest = all.filter(
        (clip) => placeOf(clip.key) > after && (mark === 'all' || markOf(clip) === mark),
      );
      const items = rest.slice(0, VOICE_PACK_RULES.clipsPage);
      return {
        items: items.map(clipView),
        counts,
        nextCursor: rest.length > items.length ? (items.at(-1)?.key ?? null) : null,
      };
    });
  }

  /** The sound of a clip, published or not. */
  audio({ userId }: Principal, id: string, key: string, requestId: string): Promise<Buffer> {
    return this.#onPack(userId, 'voice_pack.clip_played', id, requestId, async (tx, _p, audit) => {
      audit.setData({ clip: key });
      const [row] = await tx
        .select({ bytes: voiceClipAudio.bytes })
        .from(voicePackClip)
        .innerJoin(voiceClipAudio, eq(voiceClipAudio.sha256, voicePackClip.sha256))
        .where(and(eq(voicePackClip.packId, id), eq(voicePackClip.key, key)));
      if (!row) throw new NotFoundException();
      return row.bytes;
    });
  }

  /** What the listener heard; the last word counts, in every version with the same sound. */
  mark(
    { userId }: Principal,
    { id, key }: { id: string; key: string },
    { verdict, sha256, playedToEnd, reviewer }: MarkVoiceClipRequest,
    requestId: string,
  ): Promise<MarkedVoiceClip> {
    const event = 'voice_pack.clip_marked';
    return this.#onPack(userId, event, id, requestId, async (tx, pack, audit) => {
      audit.setData({ clip: key, verdict });
      await lockPacks(tx);
      if (pack.state !== 'checked') throw new ApiError(409, 'not_ready');
      const before = (await clipRows(tx, [id])).find((c) => c.key === key);
      if (!before) throw new NotFoundException();
      if (before.sha256 !== sha256) throw new ApiError(409, 'stale');
      if (verdict === 'right' && !playedToEnd) throw new ApiError(409, 'not_played');
      const at = this.clock.now();
      await addMark(tx, {
        packId: id,
        clipKey: key,
        sha256,
        verdict,
        reviewer,
        markedBy: userId,
        at,
      });
      const released = await releases(tx);
      const current = released[0];
      const wasUsable = before.mark?.verdict === 'right';
      if (current && wasUsable !== (verdict === 'right')) {
        const [playing] = await tx
          .select({ sha256: voicePackClip.sha256 })
          .from(voicePackClip)
          .where(and(eq(voicePackClip.packId, current.packId), eq(voicePackClip.key, key)));
        // A stopped clip leaves every screen at once; an approved one reaches them.
        if (playing?.sha256 === sha256) await signalScreens(tx, current.seq);
      }
      const clips = await clipRows(tx, [id]);
      const clip = clips.find((c) => c.key === key);
      if (!clip) throw new NotFoundException();
      return { clip: clipView(clip), pack: headOf(pack, clips, released) };
    });
  }

  publish(
    principal: Principal,
    id: string,
    expectedUpdatedAt: string,
    requestId: string,
  ): Promise<VoicePackHead> {
    return this.#release(principal, id, 'publish', expectedUpdatedAt, requestId);
  }

  restore(
    principal: Principal,
    id: string,
    expectedUpdatedAt: string,
    requestId: string,
  ): Promise<VoicePackHead> {
    return this.#release(principal, id, 'restore', expectedUpdatedAt, requestId);
  }

  async #release(
    { userId }: Principal,
    id: string,
    action: 'publish' | 'restore',
    expectedUpdatedAt: string,
    requestId: string,
  ): Promise<VoicePackHead> {
    const name = (await this.directory.nameOf(userId)) ?? '';
    const event = action === 'publish' ? 'voice_pack.published' : 'voice_pack.restored';
    return this.#onPack(userId, event, id, requestId, async (tx, pack, audit) => {
      audit.setData({ version: pack.version });
      await lockPacks(tx);
      const clips = await clipRows(tx, [id]);
      const released = await releases(tx);
      const head = headOf(pack, clips, released);
      // Sent twice: the same answer, and no second signal.
      if (action === 'publish' && head.state === 'published') return head;
      if (action === 'restore' && head.state !== 'superseded') {
        throw new ApiError(409, 'not_restorable');
      }
      // A version published before is returned to, never published again.
      const past = action === 'publish' && head.state === 'superseded';
      if (past || head.updatedAt !== expectedUpdatedAt) throw new ApiError(409, 'stale');
      if (action === 'publish' && head.state !== 'ready') {
        const error = new ApiError(409, 'not_ready');
        error.figures = { missing: missingOf(clips) };
        throw error;
      }
      const [release] = await tx
        .insert(voicePackRelease)
        .values({
          ...{ seq: (released[0]?.seq ?? 0) + 1, packId: id, action },
          ...{ releasedBy: userId, releasedByName: name, at: this.clock.now() },
        })
        .returning();
      if (!release) throw new Error('the release was not written');
      await signalScreens(tx, release.seq);
      return headOf(pack, clips, [release, ...released]);
    });
  }

  /** `fn` on the pack `id`, 404 when there is none; the pack is the audit row's target. */
  #onPack<T>(
    actorId: string,
    event: PlatformEvent,
    id: string,
    requestId: string,
    fn: (tx: PlatformTx, pack: PackRow, audit: AuditTarget) => Promise<T>,
  ): Promise<T> {
    return this.#run(actorId, event, requestId, async (tx, audit) => {
      const pack = await packRow(tx, id);
      if (!pack) throw new NotFoundException();
      audit.setTarget(id);
      return fn(tx, pack, audit);
    });
  }

  #run<T>(
    actorId: string,
    event: PlatformEvent,
    requestId: string,
    fn: (tx: PlatformTx, audit: AuditTarget) => Promise<T>,
  ): Promise<T> {
    return this.platformDb.withPlatformAdmin({ actorId, event, requestId }, fn);
  }
}
