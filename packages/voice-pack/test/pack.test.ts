// The archive as an attacker might send it, and the sounds as a broken engine might make them
// (spec A-10 criteria 7, 8). Tones only.
import { VOICE_CLIPS } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { sha256, writePack } from '../src/archive.ts';
import { ArchiveError, ClipChecker, readPack } from '../src/index.ts';
import { loudness } from '../src/loudness.ts';
import { readOpus } from '../src/ogg.ts';
import { readTar, writeTar } from '../src/tar.ts';
import { renumbered, SPOILT, toneClip, tonePack } from './tones.ts';

const tar = (files: Record<string, string>) =>
  writeTar(Object.entries(files).map(([name, text]) => [name, Buffer.from(text)]));
/** `archive` with bytes of its first header changed, its checksum right again. */
function forged(archive: Buffer, change: (header: Buffer) => void): Buffer {
  const out = Buffer.from(archive);
  const header = out.subarray(0, 512);
  change(header);
  header.fill(0x20, 148, 156);
  const sum = header.reduce((total, byte) => total + byte, 0);
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'latin1');
  return out;
}
const rename = (name: string) => (header: Buffer) => {
  header.fill(0, 0, 100);
  header.write(name, 0, 'latin1');
};

describe('the archive', () => {
  it('reads back what it wrote', () => {
    const files = readTar(tar({ 'manifest.json': '{}', 'clips/look.ogg': 'x'.repeat(513) }), {
      maxFiles: 2,
    });
    expect([...files].map(([name, bytes]) => [name, bytes.length])).toEqual([
      ['manifest.json', 2],
      ['clips/look.ogg', 513],
    ]);
  });

  const good = tar({ 'manifest.json': '{}' });
  it.each<[string, Buffer]>([
    ['a path out of the pack', forged(good, rename('../manifest.json'))],
    ['a path from the root', forged(good, rename('/etc/passwd'))],
    ['a deep path', forged(good, rename('clips/a/b.ogg'))],
    ['a name of dots', forged(good, rename('clips/..'))],
    ['a Windows path', forged(good, rename('clips\\look.ogg'))],
    ['a symbolic link', forged(good, (h) => h.write('2', 156))],
    ['a directory', forged(good, (h) => h.write('5', 156))],
    ['an extended header', forged(good, (h) => h.write('x', 156))],
    ['a long-name prefix', forged(good, (h) => h.write('clips', 345))],
    ['a size past its end', forged(good, (h) => h.write('77777777777', 124))],
    ['a size in base 256', forged(good, (h) => h.writeUInt8(0x80, 124))],
    ['a negative size', forged(good, (h) => h.write('-0000000001', 124))],
    ['a damaged header', Buffer.concat([Buffer.from('x'), good.subarray(1)])],
    ['no end', good.subarray(0, 1024)],
    ['nothing', Buffer.alloc(0)],
    ['a zip', Buffer.from('PK\u0003\u0004'.padEnd(2048, 'x'))],
    ['a gzip bomb', Buffer.from([0x1f, 0x8b, ...Array<number>(1022).fill(0)])],
  ])('refuses %s', (_name, archive) => {
    expect(() => readTar(archive, { maxFiles: 10 })).toThrow(ArchiveError);
  });

  it('refuses a file twice and more files than a pack has', () => {
    const twice = Buffer.concat([good.subarray(0, 1024), good]);
    expect(() => readTar(twice, { maxFiles: 10 })).toThrow('twice');
    expect(() => readTar(good, { maxFiles: 0 })).toThrow('too many');
  });
});

describe('the pack', () => {
  it('holds every clip in listening order', () => {
    const { manifest, clips, problems } = readPack(tonePack('2026.1'));
    expect(manifest.version).toBe('2026.1');
    expect(clips.map((c) => c.key)).toEqual(VOICE_CLIPS.map((c) => c.key));
    expect(problems).toEqual([]);
  });

  it('names the clips that are missing, not the manifest’s, or too large', () => {
    const spoilt = tonePack('2026.1', {}, (clips) =>
      clips
        .filter((c) => c.key !== 'n.7')
        .map((c) => {
          if (c.key === 'n.8') return { ...c, bytes: toneClip('n.9').bytes };
          if (c.key !== 'n.9' && c.key !== 'n.10') return c;
          const bytes = Buffer.alloc(c.key === 'n.9' ? 64 * 1024 + 1 : 0);
          return { ...c, bytes, sha256: sha256(bytes) };
        }),
    );
    expect(readPack(spoilt).problems).toEqual([
      { key: 'n.7', problem: 'missing' },
      { key: 'n.8', problem: 'hash' },
      { key: 'n.9', problem: 'format' },
      { key: 'n.10', problem: 'format' },
    ]);
  });

  const head = { version: '2026.1', engine: 'tones 1', weights: 'none' };
  const manifest = (change: object) => JSON.stringify({ format: 1, ...head, clips: [], ...change });
  it.each<[string, Buffer]>([
    ['no manifest', tar({ 'clips/look.ogg': 'x' })],
    ['a manifest that is not JSON', tar({ 'manifest.json': 'x' })],
    ['an unknown format', tar({ 'manifest.json': manifest({ format: 2 }) })],
    ['another version shape', tar({ 'manifest.json': manifest({ version: '1.0' }) })],
    [
      'words of its own',
      tar({
        'manifest.json': manifest({
          clips: [{ key: 'look', sha256: '0'.repeat(64), ms: 700, text: 'السيد فلان' }],
        }),
      }),
    ],
    ['a file it does not name', tar({ 'manifest.json': manifest({}), 'clips/look.ogg': 'x' })],
  ])('refuses %s', (_name, archive) => {
    expect(() => readPack(archive)).toThrow(ArchiveError);
  });

  it('refuses more sound than a screen may store', () => {
    const large = Buffer.alloc(60 * 1024);
    const clips = VOICE_CLIPS.slice(0, 200).map(({ key, text }) => ({
      ...{ key, text, ms: 700 },
      ...{ bytes: large, sha256: sha256(large) },
    }));
    expect(() => readPack(writePack(head, clips))).toThrow(ArchiveError);
  });
});

describe('a clip', () => {
  const look = toneClip('look').bytes;
  async function problem(key: string, bytes: Buffer, ms?: number) {
    const checker = await ClipChecker.open();
    try {
      return (await checker.check(key, bytes, ms)).problem;
    } finally {
      checker.close();
    }
  }

  it('passes when it is ours, and tells its length', async () => {
    const checker = await ClipChecker.open();
    expect(await checker.check('look', look, 700)).toEqual({ ms: 700, problem: null });
    expect(await checker.check('chime', toneClip('chime').bytes)).toMatchObject({ problem: null });
    checker.close();
  });

  it('fails when its length is not the manifest’s', async () => {
    expect(await problem('look', look, 1200)).toBe('length');
  });

  it.each(Object.entries(SPOILT))('fails when it is spoilt: %s', async (found, bytes) => {
    expect(await problem('look', bytes)).toBe(found);
  });

  it('is no clip with a packet its decoder cannot take', () => {
    // One page of one packet of 3,841 bytes after the two headers, its checksums right.
    const lacing = [...Array<number>(15).fill(255), 16];
    const page = Buffer.alloc(27 + lacing.length + 3841);
    page.write('OggS', 0);
    page.writeUInt8(4, 5);
    page.writeBigInt64LE(960n + 312n, 6);
    page.writeUInt32LE(2, 18);
    page.writeUInt8(lacing.length, 26);
    page.set(lacing, 27);
    page.writeUInt8(0x98, 27 + lacing.length);
    const second = look.indexOf('OggS', look.indexOf('OpusTags'));
    const file = renumbered(Buffer.concat([look.subarray(0, second), page]), 1);
    expect(() => readOpus(file, 48_000)).toThrow('too large');
  });

  it.each<[string, Buffer]>([
    ['a flipped byte', Buffer.from(look.map((b, i) => (i === 900 ? b ^ 1 : b)))],
    ['a cut end', look.subarray(0, look.length - 40)],
    ['something after its end', Buffer.concat([look, look])],
    ['an MP3', Buffer.from('ID3'.padEnd(500, '\0'))],
    ['a page', Buffer.from('<script>alert(1)</script>'.padEnd(500, ' '))],
    ['nothing', Buffer.alloc(0)],
  ])('is no clip with %s', async (_name, bytes) => {
    expect(await problem('look', bytes)).toBe('format');
  });

  it('is no clip in stereo or with a length its packets do not hold', async () => {
    const edited = (change: (file: Buffer) => void) => {
      const file = Buffer.from(look);
      change(file);
      // Renumbering writes every page's checksum again.
      return renumbered(file, 1);
    };
    const channels = look.indexOf('OpusHead') + 9;
    const lastPage = look.lastIndexOf('OggS');
    expect(
      await problem(
        'look',
        edited((f) => f.writeUInt8(2, channels)),
      ),
    ).toBe('format');
    expect(
      await problem(
        'look',
        edited((f) => f.writeBigInt64LE(48_000n * 3600n, lastPage + 6)),
      ),
    ).toBe('format');
  });

  it('measures loudness as BS.1770 does', () => {
    // The standard's own check: a 997 Hz sine at full scale in one channel reads −3.01 LUFS.
    const sine = Float32Array.from({ length: 96_000 }, (_, i) =>
      Math.sin((2 * Math.PI * 997 * i) / 48_000),
    );
    expect(loudness(sine, 48_000)).toBeCloseTo(-3.01, 1);
    expect(loudness(new Float32Array(48_000), 48_000)).toBe(-Infinity);
  });
});
