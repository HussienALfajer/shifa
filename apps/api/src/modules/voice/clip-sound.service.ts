// The public clip route (spec A-10, "Money, abuse and privacy"): the product's own recordings by
// their hash, no clinic and no patient in them. Limits per network, in memory as the public QR
// read's: a waiting room behind one Wi-Fi downloads a whole pack (about 1,100 clips) for several
// screens at once; misses (a clip stopped, or no clip at all) are few in honest use and never block a
// clip that is there.
import { createHmac, randomBytes } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { playableSound, type ShifaDb } from '@shifa/db';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { ApiError } from '../../platform/errors.ts';
import { FixedWindows } from '../../platform/fixed-windows.ts';
import { networkOf } from '../identity/index.ts';

export const VOICE_CLIP_LIMITS = { reads: 6000, misses: 60, windowMs: 10 * 60_000 } as const;

@Injectable()
export class ClipSounds {
  readonly #key = randomBytes(32);
  readonly #reads = new FixedWindows(VOICE_CLIP_LIMITS.reads, VOICE_CLIP_LIMITS.windowMs);
  readonly #misses = new FixedWindows(VOICE_CLIP_LIMITS.misses, VOICE_CLIP_LIMITS.windowMs);

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async read(sha256: string, ip: string): Promise<Buffer> {
    const key = createHmac('sha256', this.#key).update(networkOf(ip)).digest('base64url');
    const now = this.clock.now().getTime();
    const wait = this.#reads.blocked(key, now);
    if (wait !== null) throw ApiError.rateLimited(wait);
    this.#reads.add(key, now);
    const sound = await playableSound(this.db, sha256);
    if (sound) return sound;
    const blocked = this.#misses.blocked(key, now);
    if (blocked !== null) throw ApiError.rateLimited(blocked);
    this.#misses.add(key, now);
    throw new NotFoundException();
  }
}
