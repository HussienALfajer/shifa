// Spec A-10 criteria 9–11, 35, 43, 44 (slice A-10-02): a listener's verdict per clip, publishing
// only what was heard, the marks a corrected version keeps, a clip stopped after publishing, and the
// return to an earlier version.
import { VOICE_CLIPS } from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { toneClip } from '@shifa/voice-pack/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { type TeamWorld, teamWorld } from '../team/support.ts';
import { packsAs, refusal, seedPack } from './support.ts';

const REQUIRED = VOICE_CLIPS.filter((c) => c.group !== 'high').map((c) => c.key);
const hash = (key: string, take = 0) => toneClip(key, take).sha256;
const clipOf = (key: string, take = 0) =>
  world.app.app.inject({ method: 'GET', url: `/voice/clips/${hash(key, take)}` });

let world: TeamWorld;
let admin: ReturnType<typeof packsAs>;
let first = '';
let second = '';

beforeAll(async () => {
  world = await teamWorld(testClock(), 2026_12_24_02);
  admin = packsAs(world.app, world.admin.cookie);
  // Everything a publishing needs but «الرقم سبعة».
  first = await seedPack('2026.1', { right: REQUIRED.filter((k) => k !== 'n.7'), release: false });
});

afterAll(async () => {
  await world.app.app.close();
});

describe('listening', () => {
  it('shows the clips in listening order, by their mark, page after page', async () => {
    const page = await admin.clips(first);
    expect(page.counts).toEqual({ waiting: 700, wrong: 0, right: 365, all: 1065 });
    expect(page.items).toHaveLength(100);
    expect(page.items[0]).toMatchObject({
      ...{ key: 'chime', group: 'base', text: 'النغمة', sha256: hash('chime'), ms: 1000 },
      ...{ usable: true, mark: { verdict: 'right', reviewer: 'مستمع تجريبي', kept: false } },
    });
    const keys: string[] = [];
    for (let cursor: string | null = ''; cursor !== null; ) {
      const next = await admin.clips(first, cursor === '' ? '' : `?cursor=${cursor}`);
      keys.push(...next.items.map((c) => c.key));
      cursor = next.nextCursor;
    }
    expect(keys).toEqual(VOICE_CLIPS.map((c) => c.key));
    const waiting = await admin.clips(first, '?mark=waiting');
    expect(waiting.items.slice(0, 2).map((c) => [c.key, c.text, c.mark, c.usable])).toEqual([
      ['n.7', 'الرقم سبعة', null, false],
      ['n.301', 'الرقم ثلاثمئة وواحد', null, false],
    ]);
  });

  it('plays a clip under review to the super admin, and to nobody else', async () => {
    const res = await admin.audioOf(first, 'n.7');
    expect(res.statusCode).toBe(200);
    expect(res.rawPayload).toEqual(toneClip('n.7').bytes);
    expect(res.headers).toMatchObject({
      'content-type': 'audio/ogg',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
    expect(refusal(await clipOf('n.7'))).toEqual([404, 'not_found']);
    // Approved, but its version is not published.
    expect(refusal(await clipOf('look'))).toEqual([404, 'not_found']);
  });

  it('takes «صحيح» only for a sound heard to its end, as it is now', async () => {
    const right = { sha256: hash('n.7') };
    expect(refusal(await admin.markOf(first, 'n.7', { ...right, playedToEnd: false }))).toEqual([
      409,
      'not_played',
    ]);
    expect(refusal(await admin.markOf(first, 'n.7', { sha256: hash('n.7', 1) }))).toEqual([
      409,
      'stale',
    ]);
    expect(refusal(await admin.markOf(first, 'n.7', { ...right, reviewer: ' ' }))).toEqual([
      400,
      'validation_failed',
    ]);
    // «خطأ» needs no hearing to the end.
    const wrong = await admin.mark(first, 'n.7', {
      ...right,
      ...{ verdict: 'wrong', playedToEnd: false },
    });
    expect(wrong.clip).toMatchObject({ usable: false, mark: { verdict: 'wrong', kept: false } });
    expect(wrong.pack.progress[2]).toEqual({ group: 'low', total: 300, approved: 299, wrong: 1 });
  });
});

describe('publishing', () => {
  it('is refused while one needed clip is not «صحيح»', async () => {
    const { state, updatedAt } = await admin.head(first);
    expect(state).toBe('in_review');
    const res = await admin.changeOf('publish', first, updatedAt);
    expect(refusal(res)).toEqual([409, 'not_ready']);
    expect(res.json()).toMatchObject({ error: { missing: 1 } });
    expect(refusal(await admin.changeOf('restore', first, updatedAt))).toEqual([
      409,
      'not_restorable',
    ]);
  });

  it('gives a heard version to every clinic, once, as the page last saw it', async () => {
    const before = await admin.head(first);
    world.clock.advanceBy(1000);
    const { pack } = await admin.mark(first, 'n.7', { sha256: hash('n.7') });
    expect(pack).toMatchObject({ state: 'ready', allowed: ['review', 'publish'] });
    expect(refusal(await admin.changeOf('publish', first, before.updatedAt))).toEqual([
      409,
      'stale',
    ]);
    const published = await admin.change('publish', first);
    expect(published).toMatchObject({ state: 'published', allowed: ['review'] });
    expect(published.publishedAt).toBe(world.clock.now().toISOString());
    // The same request again: the same answer.
    expect((await admin.changeOf('publish', first, before.updatedAt)).statusCode).toBe(200);

    const res = await clipOf('n.7');
    expect(res.rawPayload).toEqual(toneClip('n.7').bytes);
    expect(res.headers).toMatchObject({
      'content-type': 'audio/ogg',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    });
  });

  it('lets a number above 300 be heard as soon as it is approved', async () => {
    expect((await clipOf('n.301')).statusCode).toBe(404);
    const { clip, pack } = await admin.mark(first, 'n.301', { sha256: hash('n.301') });
    expect(clip.usable).toBe(true);
    expect(pack.progress[3]).toMatchObject({ approved: 1 });
    expect((await clipOf('n.301')).statusCode).toBe(200);
  });

  it('stops a published clip marked «خطأ» everywhere', async () => {
    const { pack } = await admin.mark(first, 'n.8', { sha256: hash('n.8'), verdict: 'wrong' });
    expect(pack.state).toBe('published');
    const res = await clipOf('n.8');
    expect(refusal(res)).toEqual([404, 'not_found']);
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('a corrected version', () => {
  it('keeps the mark of every clip with the same sound', async () => {
    second = await seedPack('2026.2', { takes: { 'n.8': 1 }, right: [], release: false });
    const head = await admin.head(second);
    expect(head).toMatchObject({ version: '2026.2', state: 'in_review' });
    const { items, counts } = await admin.clips(second, '?mark=waiting');
    expect(counts).toEqual({ waiting: 699, wrong: 0, right: 366, all: 1065 });
    expect(items[0]?.key).toBe('n.8');
    const kept = (await admin.clips(second, '?mark=right')).items[0];
    expect(kept?.mark).toMatchObject({ verdict: 'right', kept: true });
    world.clock.advanceBy(1000);
    await admin.mark(second, 'n.8', { sha256: hash('n.8', 1) });
  });

  it('replaces the one in use, which stays to return to', async () => {
    await admin.change('publish', second);
    expect((await clipOf('n.8', 1)).statusCode).toBe(200);
    const earlier = await admin.head(first);
    expect(earlier).toMatchObject({ state: 'superseded', allowed: ['review', 'restore'] });
    expect(refusal(await admin.changeOf('publish', first, earlier.updatedAt))).toEqual([
      409,
      'stale',
    ]);
    expect(refusal(await admin.changeOf('restore', first, '2026-01-01T00:00:00.000Z'))).toEqual([
      409,
      'stale',
    ]);
    world.clock.advanceBy(1000);
    expect((await admin.change('restore', first)).state).toBe('published');
    expect((await admin.head(second)).state).toBe('superseded');
    expect((await clipOf('n.8', 1)).statusCode).toBe(404);
    const again = await admin.changeOf('restore', first, (await admin.head(first)).updatedAt);
    expect(refusal(again)).toEqual([409, 'not_restorable']);
  });

  it('leaves an audit row for each verdict and release, without the listener’s name', async () => {
    const rowsOf = (event: string) =>
      superuserDb(workerDatabaseName())
        .select({ target: auditEvent.targetId, data: auditEvent.data })
        .from(auditEvent)
        .where(eq(auditEvent.event, event))
        .orderBy(auditEvent.at);
    const marks = await rowsOf('voice_pack.clip_marked');
    expect(marks[0]).toEqual({ target: first, data: { clip: 'n.7', verdict: 'wrong' } });
    expect(JSON.stringify(marks)).not.toContain('مستمع');
    expect(await rowsOf('voice_pack.restored')).toEqual([
      { target: first, data: { version: '2026.1' } },
    ]);
    expect(await rowsOf('voice_pack.clip_played')).toEqual([
      { target: first, data: { clip: 'n.7' } },
    ]);
  });
});
