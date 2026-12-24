// Sending a pack (spec A-10 criteria 7, 34; slice A-10-02). The archive comes in chunks, as a
// clinic's file does (A-07-08), because a slow line needs longer than one request may take; it waits
// in the database, whole and unopened, until its commit. The commit compares its hash, reads it in
// memory (nothing is unpacked to disk) and writes the version with its clips in one transaction; the
// sounds are then checked in the background (pack-check.service.ts).
import { createHash } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type StartVoicePackRequest,
  type Upload,
  type UploadOffset,
  VOICE_PACK_RULES,
  type VoicePackHead,
} from '@shifa/contracts';
import {
  type AuditTarget,
  type PlatformDb,
  type PlatformEvent,
  type PlatformTx,
  voiceClipAudio,
  voicePack,
  voicePackClip,
  voicePackUpload,
} from '@shifa/db';
import { ArchiveError, type ReadPack, readPack } from '@shifa/voice-pack';
import { and, eq, lt, ne, or, sql } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { SupportDirectory } from '../identity/index.ts';
import { PackChecks } from './pack-check.service.ts';
import { headOf, lockPacks, type PackRow, releases } from './pack-store.ts';
import { VOICE_PLATFORM_DB } from './tokens.ts';

/** Clips written by one statement. */
const BATCH = 200;

/** Why an archive makes no version; the upload ends with the answer. */
interface Refusal {
  status: 400 | 409;
  code: 'checksum_mismatch' | 'not_a_pack' | 'version_taken';
}

const mismatch = (offset: number): ApiError => {
  const error = new ApiError(409, 'offset_mismatch');
  error.figures = { offset };
  return error;
};

@Injectable()
export class VoicePackUploads {
  constructor(
    @Inject(VOICE_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(SupportDirectory) private readonly directory: SupportDirectory,
    @Inject(PackChecks) private readonly checks: PackChecks,
  ) {}

  /** A new upload; the person's earlier one, and any whose day is over, end. */
  start(
    { userId }: Principal,
    { size, sha256 }: StartVoicePackRequest,
    requestId: string,
  ): Promise<Upload> {
    const now = this.clock.now();
    return this.#run(userId, 'voice_pack.upload_started', requestId, async (tx) => {
      await tx
        .delete(voicePackUpload)
        .where(or(eq(voicePackUpload.createdBy, userId), lt(voicePackUpload.expiresAt, now)));
      const expiresAt = new Date(now.getTime() + VOICE_PACK_RULES.uploadHours * 3_600_000);
      const [row] = await tx
        .insert(voicePackUpload)
        .values({ size, sha256, createdBy: userId, expiresAt })
        .returning({ id: voicePackUpload.id });
      if (!row) throw new Error('the upload was not written');
      return {
        uploadId: row.id,
        size,
        chunkSize: VOICE_PACK_RULES.chunkBytes,
        offset: 0,
        expiresAt: expiresAt.toISOString(),
      };
    });
  }

  chunk(
    { userId }: Principal,
    id: string,
    offset: number,
    bytes: Buffer,
    requestId: string,
  ): Promise<UploadOffset> {
    return this.#run(userId, 'voice_pack.upload_continued', requestId, async (tx) => {
      const { size, received } = await this.#own(tx, userId, id);
      if (offset !== received) throw mismatch(received);
      if (bytes.length !== Math.min(VOICE_PACK_RULES.chunkBytes, size - offset)) {
        throw new RequestValidationError([{ path: 'body', code: 'custom', reason: 'chunk_size' }]);
      }
      // The same chunk sent again meanwhile waits here for the first, then finds the length changed.
      const written = await tx
        .update(voicePackUpload)
        .set({ content: sql`${voicePackUpload.content} || ${bytes}::bytea` })
        .where(
          and(
            eq(voicePackUpload.id, id),
            sql`octet_length(${voicePackUpload.content}) = ${offset}::integer`,
          ),
        )
        .returning({ id: voicePackUpload.id });
      if (written.length === 0) throw mismatch((await this.#own(tx, userId, id)).received);
      return { offset: offset + bytes.length };
    });
  }

  async commit(principal: Principal, id: string, requestId: string): Promise<VoicePackHead> {
    const { userId } = principal;
    const name = (await this.directory.nameOf(userId)) ?? '';
    const made = await this.#run(
      userId,
      'voice_pack.uploaded',
      requestId,
      async (tx, audit): Promise<{ pack: PackRow; head: VoicePackHead } | Refusal> => {
        await lockPacks(tx);
        const { size, received } = await this.#own(tx, userId, id);
        if (received < size) throw mismatch(received);
        const [upload] = await tx
          .delete(voicePackUpload)
          .where(eq(voicePackUpload.id, id))
          .returning();
        if (!upload) throw new NotFoundException();
        const read = await this.#read(tx, upload);
        if ('code' in read) {
          audit.setData({ refused: read.code });
          return read;
        }
        const pack = await this.#write(tx, read, { userId, name });
        audit.setTarget(pack.id);
        audit.setData({ version: pack.version });
        return { pack, head: headOf(pack, [], await releases(tx)) };
      },
    );
    if ('code' in made) throw new ApiError(made.status, made.code);
    this.checks.start(made.pack.id, userId);
    return made.head;
  }

  async #read(
    tx: PlatformTx,
    { content, sha256 }: typeof voicePackUpload.$inferSelect,
  ): Promise<ReadPack | Refusal> {
    if (createHash('sha256').update(content).digest('hex') !== sha256) {
      return { status: 400, code: 'checksum_mismatch' };
    }
    let pack: ReadPack;
    try {
      pack = readPack(content);
    } catch (err) {
      if (err instanceof ArchiveError) return { status: 400, code: 'not_a_pack' };
      throw err;
    }
    const { version } = pack.manifest;
    const taken = await tx.$count(
      voicePack,
      and(eq(voicePack.version, version), ne(voicePack.state, 'failed')),
    );
    return taken > 0 ? { status: 409, code: 'version_taken' } : pack;
  }

  async #write(
    tx: PlatformTx,
    { manifest, clips, problems }: ReadPack,
    by: { userId: string; name: string },
  ): Promise<PackRow> {
    const { version, engine, weights } = manifest;
    const [pack] = await tx
      .insert(voicePack)
      .values({
        ...{ version, engine, weights, state: 'checking' as const },
        clipCount: clips.length,
        bytes: clips.reduce((sum, c) => sum + c.bytes.length, 0),
        checks: [...problems],
        uploadedBy: by.userId,
        uploadedByName: by.name,
        uploadedAt: this.clock.now(),
      })
      .returning();
    if (!pack) throw new Error('the voice pack was not written');
    for (let i = 0; i < clips.length; i += BATCH) {
      const some = clips.slice(i, i + BATCH);
      await tx
        .insert(voiceClipAudio)
        .values(some.map(({ sha256, bytes }) => ({ sha256, bytes })))
        .onConflictDoNothing();
      await tx
        .insert(voicePackClip)
        .values(some.map(({ key, sha256, ms }) => ({ packId: pack.id, key, sha256, ms })));
    }
    // No screen holds a version that was never published.
    return { ...pack, screens: 0 };
  }

  /** The person's own upload: 404 when it is another's or over. */
  async #own(tx: PlatformTx, userId: string, id: string) {
    const [row] = await tx
      .select({
        size: voicePackUpload.size,
        received: sql<number>`octet_length(${voicePackUpload.content})`,
      })
      .from(voicePackUpload)
      .where(
        and(
          eq(voicePackUpload.id, id),
          eq(voicePackUpload.createdBy, userId),
          sql`${voicePackUpload.expiresAt} > ${this.clock.now()}`,
        ),
      );
    if (!row) throw new NotFoundException();
    return row;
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
