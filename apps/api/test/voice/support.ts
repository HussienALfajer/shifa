// Helpers for the voice tests (A-10-02): packs of tones sent through the routes, and packs written
// past the API with the marks and the release a test starts from.
import { createHash } from 'node:crypto';
import {
  type ErrorCode,
  MarkedVoiceClip,
  REQUIRED_VOICE_CLIPS,
  Upload,
  VOICE_CLIPS,
  VOICE_PACK_RULES,
  VoiceClipList,
  VoicePackHead,
  VoicePackList,
} from '@shifa/contracts';
import {
  voiceClipAudio,
  voiceClipMark,
  voicePack,
  voicePackClip,
  voicePackRelease,
} from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { toneClip } from '@shifa/voice-pack/testing';
import { sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { PackChecks } from '../../src/modules/voice/index.ts';
import type { TestApp } from '../support.ts';
import { errorCode, get, post } from '../team/support.ts';

export const PACKS = '/platform/voice-packs';
const db = () => superuserDb(workerDatabaseName());
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

export function ok(res: LightMyRequestResponse, status = 200): unknown {
  if (res.statusCode !== status) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}
export const refusal = (res: LightMyRequestResponse): [number, ErrorCode | undefined] => [
  res.statusCode,
  errorCode(res) as ErrorCode | undefined,
];

/** The super admin's calls. */
export function packsAs(app: TestApp, cookie: string) {
  const put = (url: string, payload: object | Buffer) =>
    app.app.inject({
      method: 'PUT',
      url,
      headers: {
        cookie,
        'content-type': Buffer.isBuffer(payload) ? 'application/octet-stream' : 'application/json',
      },
      payload,
    });
  const startOf = (archive: Buffer, sha256 = digest(archive)) =>
    post(app, `${PACKS}/uploads`, { size: archive.length, sha256 }, cookie);
  const chunkOf = (id: string, offset: number, bytes: Buffer) =>
    put(`${PACKS}/uploads/${id}/chunks/${String(offset)}`, bytes);
  const commitOf = (id: string) => post(app, `${PACKS}/uploads/${id}/commit`, {}, cookie);
  /** Starts an upload and sends all of it; its id. */
  async function sent(archive: Buffer, sha256?: string): Promise<string> {
    const { uploadId } = Upload.parse(ok(await startOf(archive, sha256)));
    for (let at = 0; at < archive.length; at += VOICE_PACK_RULES.chunkBytes) {
      ok(await chunkOf(uploadId, at, archive.subarray(at, at + VOICE_PACK_RULES.chunkBytes)));
    }
    return uploadId;
  }
  const list = async () => VoicePackList.parse(ok(await get(app, PACKS, cookie))).items;
  const head = async (id: string): Promise<VoicePackHead> => {
    const found = (await list()).find((p) => p.id === id);
    if (!found) throw new Error('no such pack');
    return found;
  };
  const markOf = (id: string, key: string, body: object) =>
    put(`${PACKS}/${id}/clips/${key}/mark`, {
      ...{ verdict: 'right', playedToEnd: true, reviewer: 'مستمع تجريبي' },
      ...body,
    });
  const changeOf = (action: 'publish' | 'restore', id: string, expectedUpdatedAt: string) =>
    post(app, `${PACKS}/${id}/${action}`, { expectedUpdatedAt }, cookie);
  return {
    ...{ startOf, chunkOf, commitOf, sent, list, head, markOf, changeOf },
    commit: async (archive: Buffer) => {
      const pack = VoicePackHead.parse(ok(await commitOf(await sent(archive)), 202));
      await app.app.get(PackChecks).settled();
      return pack;
    },
    clips: async (id: string, query = '') =>
      VoiceClipList.parse(ok(await get(app, `${PACKS}/${id}/clips${query}`, cookie))),
    audioOf: (id: string, key: string) => get(app, `${PACKS}/${id}/clips/${key}/audio`, cookie),
    mark: async (id: string, key: string, body: object) =>
      MarkedVoiceClip.parse(ok(await markOf(id, key, body))),
    change: async (action: 'publish' | 'restore', id: string) =>
      VoicePackHead.parse(ok(await changeOf(action, id, (await head(id)).updatedAt))),
  };
}

export interface SeededPack {
  /** Recordings that differ from every other pack's. */
  takes?: Record<string, number>;
  /** The clips marked «صحيح»; those a publishing needs by default. */
  right?: readonly string[];
  /** Publishes it, as the newest release. */
  release?: boolean;
}

/** A checked pack of tones, written past the API; its id. */
export async function seedPack(
  version: string,
  { takes = {}, right = REQUIRED_VOICE_CLIPS.map((c) => c.key), release = true }: SeededPack = {},
): Promise<string> {
  const packId = fixtureId(`voice pack ${version}`);
  const admin = fixtureId('voice pack admin');
  const at = new Date(Date.now() - 60_000);
  const clips = VOICE_CLIPS.map(({ key }) => toneClip(key, takes[key]));
  await db()
    .insert(voicePack)
    .values({
      ...{ id: packId, version, state: 'checked', engine: 'tones 1', weights: 'none', checks: [] },
      ...{ clipCount: clips.length, bytes: clips.reduce((sum, c) => sum + c.bytes.length, 0) },
      ...{ uploadedBy: admin, uploadedByName: 'مشرف تجريبي', uploadedAt: at, checkedAt: at },
    });
  for (let i = 0; i < clips.length; i += 200) {
    const some = clips.slice(i, i + 200);
    await db()
      .insert(voiceClipAudio)
      .values(some.map(({ sha256, bytes }) => ({ sha256, bytes })))
      .onConflictDoNothing();
    await db()
      .insert(voicePackClip)
      .values(some.map(({ key, sha256, ms }) => ({ packId, key, sha256, ms })));
  }
  const marked = clips.filter((c) => right.includes(c.key));
  if (marked.length > 0) {
    await db()
      .insert(voiceClipMark)
      .values(
        marked.map(({ key, sha256 }) => ({
          ...{ packId, clipKey: key, sha256, seq: 1, verdict: 'right' as const },
          ...{ reviewer: 'مستمع تجريبي', markedBy: admin, at },
        })),
      )
      .onConflictDoNothing();
  }
  if (release) {
    await db()
      .insert(voicePackRelease)
      .values({
        ...{ packId, action: 'publish', releasedBy: admin, releasedByName: 'مشرف تجريبي', at },
        seq: sql`(select coalesce(max(r.seq), 0) + 1 from voice_pack_release r)`,
      });
  }
  return packId;
}
