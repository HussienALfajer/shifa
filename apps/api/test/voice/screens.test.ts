// Spec A-10 criteria 9–11, 12, 35 (slice A-10-02): what a paired screen and the reception may play,
// asked again only when it changed; the signal that tells screens; the public clip route's limits.
import { PlayList, VoiceSignal } from '@shifa/contracts';
import { toneClip } from '@shifa/voice-pack/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { VOICE_CLIP_LIMITS } from '../../src/modules/voice/index.ts';
import { pairedScreen, revokeOf, screenSignals, stateOf } from '../queue/screen-support.ts';
import { type DayWorld, dayWorld, errorOf } from '../queue/support.ts';
import { addBranch, get } from '../team/support.ts';
import { ok, packsAs, refusal, seedPack } from './support.ts';

let w: DayWorld;
let screen: Awaited<ReturnType<typeof pairedScreen>>;
let admin: ReturnType<typeof packsAs>;

const asScreen = (token: string | null, etag?: string) =>
  w.world.app.app.inject({
    method: 'GET',
    url: '/screen/voice/clips',
    headers: {
      ...(token === null ? {} : { authorization: `Screen ${token}` }),
      ...(etag === undefined ? {} : { 'if-none-match': etag }),
    },
  });
const asMember = (cookie: string, branchId = w.clinic.branchId) =>
  get(w.world.app, `/queue/voice/clips?branchId=${branchId}`, cookie);
const clip = (sha256: string, remoteAddress: string) =>
  w.world.app.app.inject({ method: 'GET', url: `/voice/clips/${sha256}`, remoteAddress });
const signals = async () => (await screenSignals(w.clinic.clinicId)).map((s) => s.payload);

beforeAll(async () => {
  w = await dayWorld(2026_12_24_03);
  admin = packsAs(w.world.app, w.world.admin.cookie);
  const doctor = await w.doctor();
  screen = await pairedScreen(w, 'شاشة الصوت', {
    showBy: 'doctor',
    memberIds: [doctor.membershipId],
  });
  // Seen by the database's time.
  ok(await stateOf(w.world.app, screen.token, '?live=true'));
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('the play list', () => {
  it('is 409 while nothing is published, and only for a live screen or a member', async () => {
    expect(refusal(await asScreen(screen.token))).toEqual([409, 'no_pack']);
    expect(refusal(await asMember(w.desk.cookie))).toEqual([409, 'no_pack']);
    expect((await asScreen(null)).statusCode).toBe(401);
    expect((await asScreen('forged.token')).statusCode).toBe(401);
  });

  it('is the published version’s approved clips, the same for the screen and the reception', async () => {
    const id = await seedPack('2026.1');
    const res = await asScreen(screen.token);
    const list = PlayList.parse(ok(res));
    expect(list.packVersion).toBe('2026.1');
    expect(Object.keys(list.clips)).toHaveLength(366);
    expect(list.clips['n.47']).toEqual({ sha256: toneClip('n.47').sha256, ms: 700 });
    expect(list.clips['n.301']).toBeUndefined();
    const member = await asMember(w.desk.cookie);
    expect(member.json()).toEqual(res.json());
    expect(member.headers.etag).toBe(res.headers.etag);

    // Held already: no body.
    const etag = String(res.headers.etag);
    for (const held of [etag, `W/${etag}`, `"x", ${etag}`]) {
      const again = await asScreen(screen.token, held);
      expect([again.statusCode, again.body]).toEqual([304, '']);
      expect(again.headers['cache-control']).toBe('no-store');
    }
    // A clip stopped in the same version is a new list, and the screens are told.
    expect(await signals()).toEqual([]);
    await admin.mark(id, 'n.47', { sha256: toneClip('n.47').sha256, verdict: 'wrong' });
    const stopped = await asScreen(screen.token, etag);
    expect(stopped.statusCode).toBe(200);
    expect(PlayList.parse(stopped.json()).clips['n.47']).toBeUndefined();
    expect(await signals()).toMatchObject([{ kind: 'voice' }]);
    // The same verdict again changes nothing for them.
    await admin.mark(id, 'n.47', { sha256: toneClip('n.47').sha256, verdict: 'wrong' });
    expect(await signals()).toHaveLength(1);
  });

  it('tells the screens of a publishing and a return', async () => {
    const next = await seedPack('2026.2', { takes: { 'n.47': 1 }, release: false });
    await admin.change('publish', next);
    const list = PlayList.parse(ok(await asScreen(screen.token)));
    expect(list.packVersion).toBe('2026.2');
    expect(list.clips['n.47']?.sha256).toBe(toneClip('n.47', 1).sha256);
    const first = (await admin.list()).find((p) => p.version === '2026.1');
    await admin.change('restore', first?.id ?? '');
    // A reader drops a signal that is not newer than the last.
    const versions = (await signals()).map((s) => VoiceSignal.parse(s).version);
    expect(versions).toHaveLength(3);
    expect(versions).toEqual([...new Set(versions)].sort((a, b) => a - b));
  });

  it('is not another clinic’s branch’s, nor a revoked screen’s', async () => {
    const stranger = await w.world.clinic();
    expect((await asMember(w.desk.cookie, stranger.branchId)).statusCode).toBe(404);
    const elsewhere = await addBranch(stranger.clinicId);
    expect((await asMember(w.owner, elsewhere)).statusCode).toBe(404);
    expect((await revokeOf(w, screen.screen.id)).statusCode).toBe(204);
    expect((await asScreen(screen.token)).statusCode).toBe(401);
  });
});

describe('the public clip route', () => {
  it('answers misses 404 and past the limit 429, and a clip that is there still', async () => {
    const ip = '203.0.113.60';
    const unknown = (i: number) => String(i).padStart(64, '0');
    for (let i = 0; i < VOICE_CLIP_LIMITS.misses; i += 1) {
      expect((await clip(unknown(i), ip)).statusCode).toBe(404);
    }
    const res = await clip(unknown(99), ip);
    expect(res.statusCode).toBe(429);
    expect(errorOf(res).code).toBe('rate_limited');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect((await clip(toneClip('look').sha256, ip)).statusCode).toBe(200);
    expect((await clip(unknown(99), '203.0.113.61')).statusCode).toBe(404);
  });

  it('takes a hash and nothing else', async () => {
    for (const bad of ['x', '..%2f..%2fetc%2fpasswd', 'A'.repeat(64)]) {
      expect((await clip(bad, '203.0.113.62')).statusCode).toBe(400);
    }
  });
});
