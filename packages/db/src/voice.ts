// What a screen may play now (spec A-10 criteria 9–11, 35): the clips of the newest released voice
// pack whose newest mark is «صحيح». Read on shifa_app's pool with every `app.*` setting cleared:
// it is platform data, the same for every clinic, and the public clip route knows no clinic.
import { sql } from 'drizzle-orm';
import { type ShifaDb, withoutContext } from './client.ts';
import type { Tx } from './transaction.ts';

export interface PlayableClips {
  /** 2026.1 */
  version: string;
  clips: { key: string; sha256: string; ms: number }[];
}

const USABLE = sql`
  (select m.verdict from voice_clip_mark m
    where m.clip_key = c.key and m.sha256 = c.sha256
    order by m.seq desc limit 1) = 'right'`;
const IN_USE = sql`(select r.pack_id from voice_pack_release r order by r.seq desc limit 1)`;

/** The play list, or null while nothing is published. */
export async function playableClips(db: ShifaDb): Promise<PlayableClips | null> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ version: string; clips: PlayableClips['clips'] }>(sql`
      select p.version,
             coalesce((select jsonb_agg(jsonb_build_object('key', c.key, 'sha256', c.sha256,
                                                           'ms', c.ms) order by c.key)
                         from voice_pack_clip c
                        where c.pack_id = p.id and ${USABLE}), '[]'::jsonb) as clips
        from voice_pack p where p.id = ${IN_USE}`),
  );
  return rows[0] ?? null;
}

/** The version in use, for a clinic's own read; null while nothing is published. */
export async function voicePackInUse(tx: Tx): Promise<string | null> {
  const { rows } = await tx.execute<{ version: string }>(
    sql`select p.version from voice_pack p where p.id = ${IN_USE}`,
  );
  return rows[0]?.version ?? null;
}

const HASH = /^[0-9a-f]{64}$/;

/** The sound of that SHA-256 if a screen may play it now, else null. */
export async function playableSound(db: ShifaDb, sha256: string): Promise<Buffer | null> {
  if (!HASH.test(sha256)) return null;
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ bytes: Buffer }>(sql`
      select a.bytes from voice_clip_audio a
       where a.sha256 = ${sha256}
         and exists (select 1 from voice_pack_clip c
                      where c.sha256 = a.sha256 and c.pack_id = ${IN_USE} and ${USABLE})`),
  );
  return rows[0]?.bytes ?? null;
}
