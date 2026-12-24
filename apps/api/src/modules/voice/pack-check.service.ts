// The machine's check of an uploaded pack (spec A-10 criterion 8), in the background: a thousand
// clips decoded and measured take seconds. No transaction is open meanwhile, and between two clips
// other requests are answered. A check cut short by a restart starts again when the versions are
// next read; run twice at once, one result is written.
import { setImmediate as breathe } from 'node:timers/promises';
import { type BeforeApplicationShutdown, Inject, Injectable, Logger } from '@nestjs/common';
import type { VoicePackCheck } from '@shifa/contracts';
import { type PlatformDb, voiceClipAudio, voicePack, voicePackClip } from '@shifa/db';
import { ClipChecker } from '@shifa/voice-pack';
import { asc, eq } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { packRow } from './pack-store.ts';
import { VOICE_PLATFORM_DB } from './tokens.ts';

@Injectable()
export class PackChecks implements BeforeApplicationShutdown {
  readonly #log = new Logger('VoicePacks');
  readonly #running = new Map<string, Promise<void>>();
  /** One pack at a time: decoding shares the thread that answers requests. */
  #turn: Promise<void> = Promise.resolve();
  #stopping = false;

  constructor(
    @Inject(VOICE_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Checks the pack unless a check of it runs here already; never fails its caller. */
  start(packId: string, actorId: string): void {
    if (this.#stopping || this.#running.has(packId)) return;
    const run = this.#turn
      .then(() => (this.#stopping ? undefined : this.#check(packId, actorId)))
      .catch((err: unknown) => {
        this.#log.warn({ err: describeError(err), packId }, 'the check of a voice pack failed');
      })
      .finally(() => {
        this.#running.delete(packId);
      });
    this.#running.set(packId, run);
    this.#turn = run;
  }

  /** The checks in progress have ended (shutdown, tests). */
  async settled(): Promise<void> {
    await Promise.all(this.#running.values());
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.#stopping = true;
    await this.settled();
  }

  async #check(packId: string, actorId: string): Promise<void> {
    const at = { actorId, targetId: packId };
    const { pack, clips } = await this.platformDb.withPlatformAdmin(
      { ...at, event: 'voice_pack.check_started' },
      async (tx) => ({
        pack: await packRow(tx, packId),
        clips: await tx
          .select({ key: voicePackClip.key, ms: voicePackClip.ms, bytes: voiceClipAudio.bytes })
          .from(voicePackClip)
          .innerJoin(voiceClipAudio, eq(voiceClipAudio.sha256, voicePackClip.sha256))
          .where(eq(voicePackClip.packId, packId))
          .orderBy(asc(voicePackClip.key)),
      }),
    );
    if (pack?.state !== 'checking') return;
    const found = await this.#problems(clips);
    // Shutting down: the next read of the versions starts it again.
    if (found === null) return;
    const checks = [...pack.checks, ...found];
    const state = checks.length > 0 ? 'failed' : 'checked';
    await this.platformDb.withPlatformAdmin(
      { ...at, event: 'voice_pack.checked', data: { result: state } },
      (tx) =>
        tx
          .update(voicePack)
          .set({ state, checks, checkedAt: this.clock.now() })
          .where(eq(voicePack.id, packId)),
    );
  }

  async #problems(
    clips: readonly { key: string; ms: number; bytes: Buffer }[],
  ): Promise<VoicePackCheck[] | null> {
    const checker = await ClipChecker.open();
    try {
      const found: VoicePackCheck[] = [];
      for (const { key, ms, bytes } of clips) {
        if (this.#stopping) return null;
        const { problem } = await checker.check(key, bytes, ms);
        if (problem) found.push({ key, problem });
        await breathe();
      }
      return found;
    } finally {
      checker.close();
    }
  }
}
