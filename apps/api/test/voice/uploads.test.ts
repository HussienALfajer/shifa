// Spec A-10 criteria 7, 8, 34 (slice A-10-02): an archive sent in chunks by its own sender, refused
// when it is no pack, checked by the machine in the background, and sent again when it failed.
import { createHash } from 'node:crypto';
import { VoicePackHead } from '@shifa/contracts';
import { auditEvent, voicePack, voicePackUpload } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { SPOILT, toneClip, tonePack } from '@shifa/voice-pack/testing';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PackChecks } from '../../src/modules/voice/index.ts';
import { testClock } from '../identity/support.ts';
import { signedInAdmin } from '../platform/support.ts';
import { type TeamWorld, teamWorld } from '../team/support.ts';
import { ok, packsAs, refusal } from './support.ts';

const db = () => superuserDb(workerDatabaseName());
const MB = 1024 * 1024;
const hashOf = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

let world: TeamWorld;
let admin: ReturnType<typeof packsAs>;
let other: ReturnType<typeof packsAs>;

beforeAll(async () => {
  world = await teamWorld(testClock(), 2026_12_24_01);
  admin = packsAs(world.app, world.admin.cookie);
  const second = await signedInAdmin(world.app, world.clock, world.phone());
  other = packsAs(world.app, second.cookie);
});

afterAll(async () => {
  await world.app.app.close();
});

const uploadsLeft = () => db().$count(voicePackUpload);

describe('sending an archive', () => {
  it('goes on from where the server is, for its own sender only', async () => {
    const archive = Buffer.alloc(MB + 10, 1);
    const { uploadId, chunkSize, offset } = ok(await admin.startOf(archive)) as {
      uploadId: string;
      chunkSize: number;
      offset: number;
    };
    expect([chunkSize, offset]).toEqual([MB, 0]);
    const [first, last] = [archive.subarray(0, MB), archive.subarray(MB)];
    expect(refusal(await other.chunkOf(uploadId, 0, first))).toEqual([404, 'not_found']);
    expect(refusal(await admin.chunkOf(uploadId, 0, last))).toEqual([400, 'validation_failed']);
    expect(ok(await admin.chunkOf(uploadId, 0, first))).toEqual({ offset: MB });
    // Sent twice, or committed too early: where to go on from.
    for (const res of [await admin.chunkOf(uploadId, 0, first), await admin.commitOf(uploadId)]) {
      expect(refusal(res)).toEqual([409, 'offset_mismatch']);
      expect(res.json()).toMatchObject({ error: { offset: MB } });
    }
    expect(refusal(await other.commitOf(uploadId))).toEqual([404, 'not_found']);
    expect(ok(await admin.chunkOf(uploadId, MB, last))).toEqual({ offset: MB + 10 });
  });

  it('writes a chunk once when it comes twice at the same time', async () => {
    const archive = Buffer.alloc(MB * 3, 1);
    const { uploadId } = ok(await admin.startOf(archive)) as { uploadId: string };
    const chunk = archive.subarray(0, MB);
    const both = await Promise.all([0, 0, 0].map((at) => admin.chunkOf(uploadId, at, chunk)));
    expect(both.map((res) => res.statusCode).sort()).toEqual([200, 409, 409]);
    const [row] = await db().select({ content: voicePackUpload.content }).from(voicePackUpload);
    expect(row?.content.length).toBe(MB);
  });

  it('ends with the person’s next one, and after a day', async () => {
    const { uploadId } = ok(await admin.startOf(Buffer.from('one'))) as { uploadId: string };
    ok(await admin.startOf(Buffer.from('two')));
    expect(refusal(await admin.chunkOf(uploadId, 0, Buffer.from('one')))).toEqual([
      404,
      'not_found',
    ]);
    expect(await uploadsLeft()).toBe(1);
    await db()
      .update(voicePackUpload)
      .set({ expiresAt: new Date(world.clock.now().getTime() - 1000) });
    ok(await other.startOf(Buffer.from('three')));
    expect(await uploadsLeft()).toBe(1);
  });

  it('is refused above 20 MB', async () => {
    const res = await world.app.app.inject({
      method: 'POST',
      url: '/platform/voice-packs/uploads',
      headers: { cookie: world.admin.cookie },
      payload: { size: 20 * MB + 1, sha256: 'a'.repeat(64) },
    });
    expect(refusal(res)).toEqual([400, 'validation_failed']);
  });

  it('is over when it is not what was announced, or no pack', async () => {
    const zip = Buffer.from('PK\u0003\u0004 not a pack');
    const wrongHash = await admin.commitOf(await admin.sent(zip, 'b'.repeat(64)));
    expect(refusal(wrongHash)).toEqual([400, 'checksum_mismatch']);
    const id = await admin.sent(zip);
    expect(refusal(await admin.commitOf(id))).toEqual([400, 'not_a_pack']);
    expect(refusal(await admin.commitOf(id))).toEqual([404, 'not_found']);
    expect(await db().$count(voicePack)).toBe(0);
  });
});

describe('the machine’s check', () => {
  it('names each broken clip; the version is sent again and passes', async () => {
    const broken = tonePack('2026.1', {}, (clips) =>
      clips
        .filter((c) => c.key !== 'n.900')
        .map((c) => {
          if (c.key === 'n.8') return { ...c, bytes: toneClip('n.9').bytes };
          if (c.key === 'n.11')
            return { ...c, bytes: SPOILT.silent, sha256: hashOf(SPOILT.silent) };
          // A chime where a phrase belongs says nothing wrong; its length is not the manifest's.
          return c.key === 'n.10'
            ? { ...toneClip('chime', 7), key: 'n.10', text: c.text, ms: 700 }
            : c;
        }),
    );
    const id = await admin.sent(broken);
    const sent = VoicePackHead.parse(ok(await admin.commitOf(id), 202));
    expect(sent).toMatchObject({
      ...{ version: '2026.1', state: 'checking', checks: [], allowed: [], screens: 0 },
      clipCount: 1063,
    });
    await world.app.app.get(PackChecks).settled();
    const failed = await admin.head(sent.id);
    expect(failed).toMatchObject({ state: 'failed', allowed: [], publishedAt: null });
    expect(failed.checks).toEqual([
      { key: 'n.8', problem: 'hash' },
      { key: 'n.900', problem: 'missing' },
      { key: 'n.10', problem: 'length' },
      { key: 'n.11', problem: 'silent' },
    ]);
    const mark = await admin.markOf(sent.id, 'look', { sha256: toneClip('look').sha256 });
    expect(refusal(mark)).toEqual([409, 'not_ready']);

    const whole = await admin.commit(tonePack('2026.1'));
    const inReview = await admin.head(whole.id);
    expect(inReview).toMatchObject({
      ...{ state: 'in_review', clipCount: 1065, checks: [], allowed: ['review'] },
      progress: [
        { group: 'base', total: 2, approved: 0, wrong: 0 },
        { group: 'destinations', total: 64, approved: 0, wrong: 0 },
        { group: 'low', total: 300, approved: 0, wrong: 0 },
        { group: 'high', total: 699, approved: 0, wrong: 0 },
      ],
    });
    expect((await admin.list()).map((p) => p.id)).toEqual([whole.id, sent.id]);

    const again = await admin.commitOf(await admin.sent(tonePack('2026.1')));
    expect(refusal(again)).toEqual([409, 'version_taken']);
    expect(await uploadsLeft()).toBeLessThanOrEqual(1);
  });

  it('starts again when a restart cut it short', async () => {
    const [last] = await db().select().from(voicePack).where(eq(voicePack.state, 'checked'));
    if (!last) throw new Error('no checked pack');
    const [stuck] = await db()
      .insert(voicePack)
      .values({
        ...last,
        id: fixtureId('stuck pack'),
        version: '2026.2',
        state: 'checking',
        checkedAt: null,
      })
      .returning();
    if (!stuck) throw new Error('not written');
    expect((await admin.head(stuck.id)).state).toBe('checking');
    await world.app.app.get(PackChecks).settled();
    expect((await admin.head(stuck.id)).state).toBe('in_review');
  });

  it('is in the audit log with each step, the version and no name', async () => {
    const rows = await db().select().from(auditEvent).where(like(auditEvent.event, 'voice_pack.%'));
    const events = new Set(rows.map((r) => r.event));
    for (const event of ['upload_started', 'upload_continued', 'uploaded', 'check_started']) {
      expect(events).toContain(`voice_pack.${event}`);
    }
    const uploaded = rows.filter((r) => r.event === 'voice_pack.uploaded').map((r) => r.data);
    expect(uploaded).toEqual(
      expect.arrayContaining([{ refused: 'not_a_pack' }, { version: '2026.1' }]),
    );
    expect(rows.filter((r) => r.event === 'voice_pack.checked').map((r) => r.data)).toEqual(
      expect.arrayContaining([{ result: 'failed' }, { result: 'checked' }]),
    );
    expect(rows.every((r) => r.tenantId === null)).toBe(true);
  });
});
