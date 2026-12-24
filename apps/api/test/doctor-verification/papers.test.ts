// Spec A-11a criteria 1, 2, 5, 49 (slice A-11a-02; ADR-0063): a paper's upload and what it refuses,
// who may open one (a super admin past the second factor, as an image; never its owner's clinic, a
// support session, another doctor or the doctor again), the bytes sealed in the store, and their
// deletion by the clock: the identity 30 days after its decision, the others a year after a stop.
import { randomUUID } from 'node:crypto';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PaperCleaner } from '../../src/modules/verification/paper-cleaner.ts';
import { PaperStorage } from '../../src/modules/verification/paper-storage.ts';
import { largePng, png, sha256 } from '../files/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { get, type PageWorld, pageWorld, reasonOf, refusal } from '../public-page/support.ts';
import type { Member } from '../queue/support.ts';
import { auditRowsOf } from '../team/support.ts';
import {
  CHUNK,
  chunkOf,
  commitOf,
  mine,
  paper,
  paperRows,
  sheets,
  startPaper,
  submitOf,
  uploaded,
} from './support.ts';

const DAY = 86_400_000;
let garage: TestGarage;
let w: PageWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await pageWorld(2026_12_24_07, { storage: garage.config });
  doctor = await w.member('doctor');
  other = await w.member('doctor');
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
  await garage.stop();
});

const pageOf = (id: string, paperId: string, cookie = w.admin, page = 1) =>
  get(w.app, `/platform/verifications/${id}/papers/${paperId}?page=${String(page)}`, cookie);
const kept = async (who: Member, kind: string) =>
  (await paperRows(who.userId)).find((r) => r.kind === kind && r.state !== 'replaced');

describe('the upload (criterion 1)', () => {
  it('refuses another type, more than 10 MB, and a file that is not what it says', async () => {
    const bytes = await png();
    const start = (changed: Record<string, unknown>) =>
      startPaper(w.app, doctor.cookie, 'identity', bytes, changed);
    expect(refusal(await start({ type: 'image/svg+xml' }))).toEqual([400, 'unsupported_type']);
    const large = await start({ size: 10 * 1024 * 1024 + 1 });
    expect(refusal(large)).toEqual([400, 'file_too_large']);
    expect(large.json()).toMatchObject({ error: { maxBytes: 10 * 1024 * 1024 } });

    const words = Buffer.from('%PDF-1.4 but nothing opens');
    const fake = await uploaded(w.app, doctor.cookie, 'identity', words, {
      type: 'application/pdf',
    });
    expect(refusal(await commitOf(w.app, doctor.cookie, fake))).toEqual([400, 'unsupported_type']);
    const wrong = await uploaded(w.app, doctor.cookie, 'identity', bytes, {
      sha256: sha256(words),
    });
    expect(refusal(await commitOf(w.app, doctor.cookie, wrong))).toEqual([
      400,
      'checksum_mismatch',
    ]);
    expect((await mine(w.app, doctor.cookie)).papers[0]?.state).toBe('missing');
  });

  it('goes on from the server’s offset, and a commit again answers the same', async () => {
    const bytes = await largePng();
    const res = await startPaper(w.app, doctor.cookie, 'degree', bytes);
    const id = res.json<{ uploadId: string }>().uploadId;
    expect((await chunkOf(w.app, doctor.cookie, id, 0, bytes.subarray(0, CHUNK))).json()).toEqual({
      offset: CHUNK,
    });
    const again = await chunkOf(w.app, doctor.cookie, id, 0, bytes.subarray(0, CHUNK));
    expect(refusal(again)).toEqual([409, 'offset_mismatch']);
    expect(again.json()).toMatchObject({ error: { offset: CHUNK } });
    const short = await chunkOf(w.app, doctor.cookie, id, CHUNK, bytes.subarray(CHUNK, CHUNK + 9));
    expect(reasonOf(short)).toEqual([400, 'body', 'chunk_size']);
    expect(refusal(await commitOf(w.app, doctor.cookie, id))).toEqual([409, 'offset_mismatch']);
    // Another doctor finds no such paper, whoever knows its id.
    for (const { cookie } of [other, { cookie: w.owner }]) {
      const theirs = await chunkOf(w.app, cookie, id, CHUNK, bytes.subarray(CHUNK, 2 * CHUNK));
      expect([403, 404]).toContain(theirs.statusCode);
    }
    for (let at = CHUNK; at < bytes.length; at += CHUNK) {
      await chunkOf(w.app, doctor.cookie, id, at, bytes.subarray(at, at + CHUNK));
    }
    const first = await commitOf(w.app, doctor.cookie, id);
    expect(first.statusCode).toBe(200);
    expect((await commitOf(w.app, doctor.cookie, id)).json()).toEqual(first.json());
  });

  it('one of a kind takes the place of the one before it, not sent yet', async () => {
    const first = await paper(w.app, doctor.cookie, 'licence');
    w.clock.advanceBy(1000);
    const next = await paper(w.app, doctor.cookie, 'licence', sheets(2), {
      type: 'application/pdf',
    });
    const rows = (await paperRows(doctor.userId)).filter((r) => r.kind === 'licence');
    expect(rows.map((r) => [r.id, r.state, r.pages])).toEqual([
      [first, 'replaced', 1],
      [next, 'ready', 2],
    ]);
  });
});

describe('who opens a paper (criteria 2, 5, 49)', () => {
  it('a super admin alone, once it was sent: page by page, as an image, each audited', async () => {
    const licence = (await kept(doctor, 'licence'))?.id ?? '';
    await paper(w.app, doctor.cookie, 'identity');
    // Nothing was sent: the platform has no such request yet.
    expect((await pageOf(doctor.userId, licence)).statusCode).toBe(404);
    expect((await submitOf(w.app, doctor.cookie, 0)).statusCode).toBe(200);

    const res = await pageOf(doctor.userId, licence, w.admin, 2);
    expect(res.statusCode).toBe(200);
    expect(res.headers).toMatchObject({
      'content-type': 'image/jpeg',
      'content-disposition': 'inline',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    });
    expect(res.headers['cache-control']).toContain('no-store');
    expect((await sharp(res.rawPayload).metadata()).format).toBe('jpeg');
    expect((await pageOf(doctor.userId, licence, w.admin, 3)).statusCode).toBe(404);
    // Under another person's request it is not found.
    expect((await pageOf(other.userId, licence)).statusCode).toBe(404);
    const rows = await auditRowsOf('verification.paper_opened');
    expect(rows.map((r) => r.data)).toContainEqual({ paper: licence, page: '2' });
  });

  it('never a clinic, a support session, the doctor again or a stranger', async () => {
    const licence = (await kept(doctor, 'licence'))?.id ?? '';
    const { tab } = await supportTabOn(w.world, w.clinic);
    for (const cookie of [w.owner, w.desk.cookie, doctor.cookie, tab]) {
      expect((await pageOf(doctor.userId, licence, cookie)).statusCode).toBe(403);
    }
    const stranger = await w.app.app.inject({
      method: 'GET',
      url: `/platform/verifications/${doctor.userId}/papers/${licence}`,
    });
    expect(stranger.statusCode).toBe(401);
    // A support session reads no doctor's own request either.
    expect((await get(w.app, '/me/verification', tab)).statusCode).toBe(403);
    // The doctor's own state holds no way to a paper's bytes.
    expect(JSON.stringify(await mine(w.app, doctor.cookie))).not.toContain(licence);
  });

  it('the bytes in the store are sealed', async () => {
    const row = await kept(doctor, 'licence');
    if (!row) throw new Error('no paper');
    const storage = w.app.app.get(PaperStorage);
    const parts = await storage.parts(row);
    expect((await parts.read('original')).equals(sheets(2))).toBe(true);
    // Its chunks went with the commit.
    await expect(parts.read('chunk/0')).rejects.toThrow();
    // The key belongs to this paper alone.
    const swapped = await storage.parts({ ...row, id: randomUUID() });
    await expect(swapped.read('original')).rejects.toThrow();
  });
});

describe('the deletion (criterion 5)', () => {
  const gone = async (who: Member) =>
    (await paperRows(who.userId))
      .filter((r) => r.state !== 'replaced')
      .map((r) => [r.kind, r.deletedAt !== null && r.wrappedKey === null]);
  const clean = () => w.app.app.get(PaperCleaner).run();

  it('an upload never finished goes after a day, with what was replaced', async () => {
    const bytes = await png();
    const left = await startPaper(w.app, other.cookie, 'identity', bytes);
    const id = left.json<{ uploadId: string }>().uploadId;
    await clean();
    expect((await chunkOf(w.app, other.cookie, id, 0, bytes)).statusCode).toBe(200);
    w.clock.advanceBy(DAY - 1000);
    expect(await clean()).toBe(0);
    w.clock.advanceBy(1000);
    expect(await clean()).toBe(1);
    expect(await gone(other)).toEqual([['identity', true]]);
    expect(
      (await paperRows(doctor.userId))
        .filter((r) => r.state === 'replaced')
        .every((r) => r.deletedAt !== null && r.wrappedKey === null),
    ).toBe(true);
  });
});
