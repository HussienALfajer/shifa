// What a doctor's request needs and how one paper goes (slice A-11a-03; spec A-11a criteria 1, 3, 4, 51):
// the draft and its papers without a page; a paper sent in chunks from where the server stands, after a
// cut too; the photo's square and its two warnings.
import { VERIFICATION_RULES } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { createShellClient } from '../src/client.ts';
import {
  DARK,
  type PhotoTools,
  preparePhoto,
  SIDE,
  squareOf,
} from '../src/verification/profile-photo.ts';
import {
  changedFields,
  draftOf,
  fieldProblems,
  lacking,
  papersFor,
} from '../src/verification/request-draft.ts';
import { preparePaper, type ReadyPaper, sendPaper } from '../src/verification/send-paper.ts';
import {
  CHUNK,
  type DoctorBench,
  details,
  doctorBench,
  fileOf,
  papers,
  returnedLicence,
  verification,
  verified,
} from './a11-doctor-support.ts';
import { errorAnswer } from './support.ts';

describe('the draft', () => {
  it('starts from the person’s name, or from what was sent last', () => {
    expect(draftOf(verification(), 'first', 'سامر حداد')).toEqual({
      name: 'سامر حداد',
      specialty: null,
      licenceNumber: '',
      licenceEndsOn: null,
    });
    expect(draftOf(returnedLicence(), 'returned', 'x')).toEqual(details());
    // A new licence has a new end.
    expect(draftOf(verified(), 'renew', 'x').licenceEndsOn).toBeNull();
  });

  it('spaces around a word change nothing', () => {
    const was = draftOf(verified(), 'edit', 'x');
    expect(changedFields(was, { ...was, name: ` ${was.name} ` })).toEqual([]);
    expect(changedFields(was, { ...was, specialty: 'dental' })).toEqual(['specialty']);
  });

  it('asks for the papers that prove what changed', () => {
    const state = verified();
    expect(papersFor('first', verification(), [], {})).toHaveLength(3);
    expect(papersFor('edit', state, [], {})).toEqual([]);
    expect(papersFor('edit', state, ['name', 'licenceEndsOn'], {})).toEqual([
      'identity',
      'licence',
    ]);
    expect(papersFor('renew', state, [], {})).toEqual(['licence']);
  });

  it('a returned request lacks only what was sent back', () => {
    const state = returnedLicence();
    const kinds = papersFor('returned', state, [], {});
    expect(kinds).toHaveLength(3);
    expect(lacking('returned', state, kinds)).toEqual(['licence']);
    const ready = { ...state, papers: papers('in_review', { licence: { state: 'ready' } }) };
    expect(lacking('returned', ready, kinds)).toEqual([]);
  });

  it('names the fields to mend; a licence without an end is fine', () => {
    const empty = draftOf(verification(), 'first', ' ');
    expect(fieldProblems(empty, '2026-12-24')).toEqual(['name', 'specialty', 'licenceNumber']);
    expect(fieldProblems(details({ licenceEndsOn: null }), '2026-12-24')).toEqual([]);
    expect(fieldProblems(details({ licenceEndsOn: '2026-12-24' }), '2026-12-24')).toEqual([]);
    expect(fieldProblems(details({ licenceEndsOn: '2026-12-23' }), '2026-12-24')).toEqual([
      'licenceEndsOn',
    ]);
  });
});

describe('a paper', () => {
  const start = (extra: Partial<DoctorBench> = {}) => {
    const bench = doctorBench({ verification: verification(), ...extra });
    const { api } = createShellClient({
      baseUrl: 'http://shell.test/api',
      fetch: bench.api.fetch,
    });
    const offsets: number[] = [];
    const run = new AbortController();
    const send = (paper: ReadyPaper) =>
      sendPaper(api, 'licence', paper, (at) => offsets.push(at), run.signal);
    return { bench, offsets, run, send };
  };
  const pdf = (bytes: number): ReadyPaper => ({
    blob: fileOf('pdf', bytes),
    mime: 'application/pdf',
  });

  it('is known by its first bytes, and refused before anything is sent', async () => {
    expect(await preparePaper(fileOf('other'))).toEqual({ why: 'type' });
    const large = VERIFICATION_RULES.paperMaxBytes + 1;
    expect(await preparePaper(fileOf('pdf', large))).toEqual({ why: 'large', bytes: large });
    expect(await preparePaper(fileOf('pdf'))).toMatchObject({ mime: 'application/pdf' });
    const broken = {
      open: () => Promise.reject(new Error('no picture')),
      jpeg: () => Promise.reject(new Error('no picture')),
    };
    expect(await preparePaper(fileOf('png'), broken)).toEqual({ why: 'unreadable' });
  });

  it('goes in chunks and is kept', async () => {
    const { bench, offsets, send } = start();
    const result = await send(pdf(2 * CHUNK + 10));
    expect(offsets.at(-1)).toBe(2 * CHUNK + 10);
    expect(bench.sent.map((c) => c.split('/').at(-1))).toEqual([
      'papers',
      '0',
      String(CHUNK),
      String(2 * CHUNK),
      'commit',
    ]);
    expect(result).toMatchObject({ papers: [{}, {}, { kind: 'licence', state: 'ready' }] });
  });

  it('goes on from where the server stands after a cut', async () => {
    let cuts = 1;
    const { bench, send } = start({
      before: (call) => {
        if (!call.endsWith(`/chunks/${String(CHUNK)}`) || cuts === 0) return null;
        cuts -= 1;
        throw new TypeError('network');
      },
    });
    expect(await send(pdf(2 * CHUNK))).toMatchObject({ state: 'not_sent' });
    // One upload, its first chunk sent once.
    expect(bench.sent.filter((c) => c.endsWith('/papers'))).toHaveLength(1);
    expect(bench.sent.filter((c) => c.endsWith('/chunks/0'))).toHaveLength(1);
  });

  it('begins again when the server let the upload go', async () => {
    let gone = true;
    const { bench, send } = start({
      before: (call) => {
        if (!call.endsWith('/commit') || !gone) return null;
        gone = false;
        return errorAnswer(404, 'not_found');
      },
    });
    expect(await send(pdf(20))).toMatchObject({ state: 'not_sent' });
    expect(bench.sent.filter((c) => c.endsWith('/papers'))).toHaveLength(2);
  });

  it.each([
    [422, 'unsupported_type', { why: 'unreadable' }],
    [429, 'upload_rate_limited', { why: 'limited' }],
    [409, 'in_review', { why: 'closed' }],
  ])('a refusal is final: %s %s', async (status, code, said) => {
    const { bench, send } = start({ before: () => errorAnswer(status, code) });
    expect(await send(pdf(20))).toEqual(said);
    expect(bench.sent).toHaveLength(1);
  });

  it('left behind, it says nothing', async () => {
    const { run, send } = start();
    run.abort();
    expect(await send(pdf(20))).toBeNull();
  });
});

describe('the photo', () => {
  const tools = (extra: Partial<PhotoTools> = {}, brightness = 160): PhotoTools => ({
    open: () => Promise.resolve({ width: 3000, height: 4000, close: () => undefined }),
    cut: (_source, _square, out) =>
      Promise.resolve({ blob: new Blob([new Uint8Array(out)]), brightness }),
    faces: () => Promise.resolve(1),
    ...extra,
  });

  it('is the square at the top of a tall picture, the middle of a wide one', () => {
    expect(squareOf({ width: 3000, height: 4000 })).toEqual({ x: 0, y: 0, side: 3000 });
    expect(squareOf({ width: 4000, height: 3000 })).toEqual({ x: 500, y: 0, side: 3000 });
  });

  it('is made small and passes without a word', async () => {
    const photo = await preparePhoto(fileOf('png'), tools());
    expect(photo).toMatchObject({ dark: false, crowded: false });
    expect(photo?.blob.size).toBe(SIDE);
  });

  it('a dark one and one with two faces are said, not refused', async () => {
    expect(await preparePhoto(fileOf('png'), tools({}, DARK - 1))).toMatchObject({ dark: true });
    const two = tools({ faces: () => Promise.resolve(2) });
    expect(await preparePhoto(fileOf('png'), two)).toMatchObject({ crowded: true });
    const blind = tools({ faces: () => Promise.resolve(null) });
    expect(await preparePhoto(fileOf('png'), blind)).toMatchObject({ crowded: false });
  });

  it('what is no picture is refused', async () => {
    expect(await preparePhoto(fileOf('pdf'), tools())).toBeNull();
    const broken = tools({ open: () => Promise.reject(new Error('no picture')) });
    expect(await preparePhoto(fileOf('png'), broken)).toBeNull();
  });
});
