// ADR-0054: the key ring, the sealed format and the links, without Garage. Each tampering the
// format promises to catch has a case.
import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { KeyRing, KeyRingError } from '../src/key-ring.ts';
import { LINK_SECONDS, readLink, signLink } from '../src/link.ts';
import { isSealed, open, openStream, SEGMENT_BYTES, SealError, seal } from '../src/seal.ts';

const key = (id: string) => `${id}:${randomBytes(32).toString('base64')}`;
const ref = () => ({ tenantId: randomUUID(), fileId: randomUUID() });

describe('the root keys', () => {
  it.each([
    ['nothing', ''],
    ['no id', randomBytes(32).toString('base64')],
    ['a short key', `k1:${randomBytes(16).toString('base64')}`],
    ['not base64', `k1:${'*'.repeat(44)}`],
    ['a trailing comma', `${key('k1')},`],
  ])('refuses %s without echoing it', (_name, text) => {
    expect(() => KeyRing.parse(text)).toThrow(KeyRingError);
    expect(() => KeyRing.parse(text)).toThrow('a root key must be id:base64 of 32 bytes');
  });

  it('refuses an id or a key listed twice', () => {
    expect(() => KeyRing.parse(`${key('k1')},${key('k1')}`)).toThrow('id is used twice');
    const one = key('k1');
    expect(() => KeyRing.parse(`${one},${one.replace('k1', 'k2')}`)).toThrow('listed twice');
  });

  it('derives the same bucket key every time, and another for each clinic and root key', () => {
    const text = `${key('k2')},${key('k1')}`;
    const file = ref();
    const a = KeyRing.parse(text).bucketCredentials(file.tenantId, 'k1');
    expect(KeyRing.parse(text).bucketCredentials(file.tenantId, 'k1')).toEqual(a);
    expect(a.accessKeyId).toMatch(/^GK[0-9a-f]{24}$/);
    expect(a.secretAccessKey).toMatch(/^[0-9a-f]{64}$/);
    const others = [
      KeyRing.parse(text).bucketCredentials(file.tenantId, 'k2'),
      KeyRing.parse(text).bucketCredentials(randomUUID(), 'k1'),
    ];
    for (const o of others) {
      expect(o.accessKeyId).not.toBe(a.accessKeyId);
      expect(o.secretAccessKey).not.toBe(a.secretAccessKey);
    }
  });
});

describe('a file’s data key', () => {
  it('opens only for its clinic, its file and its root key', () => {
    const ring = KeyRing.parse(key('k1'));
    const file = ref();
    const { key: dataKey, wrapped } = ring.newDataKey(file);
    expect(ring.unwrap(file, wrapped)).toEqual(dataKey);
    expect(wrapped.wrapped.includes(dataKey)).toBe(false);
    expect(() => ring.unwrap({ ...file, tenantId: randomUUID() }, wrapped)).toThrow(KeyRingError);
    expect(() => ring.unwrap({ ...file, fileId: randomUUID() }, wrapped)).toThrow(KeyRingError);
    expect(() => KeyRing.parse(key('k1')).unwrap(file, wrapped)).toThrow(KeyRingError);
    expect(() => KeyRing.parse(key('k9')).unwrap(file, wrapped)).toThrow('not in the list');
    const cut = { ...wrapped, wrapped: wrapped.wrapped.subarray(1) };
    expect(() => ring.unwrap(file, cut)).toThrow(KeyRingError);
  });

  it('moves to a new root key and stays the same key', () => {
    const [old, next] = [key('k1'), key('k2')];
    const file = ref();
    const before = KeyRing.parse(old);
    const { key: dataKey, wrapped } = before.newDataKey(file);
    const during = KeyRing.parse(`${next},${old}`);
    expect(during.unwrap(file, wrapped)).toEqual(dataKey);
    const moved = during.rewrapKey(file, wrapped);
    expect(moved.keyId).toBe('k2');
    expect(during.rewrapKey(file, moved)).toBe(moved);
    expect(KeyRing.parse(next).unwrap(file, moved)).toEqual(dataKey);
  });
});

describe('the sealed format', () => {
  const file = ref();
  const dataKey = randomBytes(32);

  it.each([0, 1, SEGMENT_BYTES - 1, SEGMENT_BYTES, SEGMENT_BYTES + 1, 2 * SEGMENT_BYTES + 77])(
    'gives %i bytes back whole',
    (size) => {
      const content = randomBytes(size);
      const sealed = seal(file, 'original', dataKey, content);
      expect(isSealed(sealed)).toBe(true);
      expect(open(file, 'original', dataKey, sealed).equals(content)).toBe(true);
    },
  );

  it('never seals the same content the same way, and shows none of it', () => {
    const content = Buffer.from('%PDF-1.7 synthetic report '.repeat(20));
    const a = seal(file, 'original', dataKey, content);
    const b = seal(file, 'original', dataKey, content);
    expect(a.subarray(36).equals(b.subarray(36))).toBe(false);
    expect(a.includes('synthetic')).toBe(false);
    expect(a.includes('%PDF')).toBe(false);
  });

  it('refuses another clinic, file, part or key', () => {
    const sealed = seal(file, 'original', dataKey, randomBytes(100));
    const wrong: (() => Buffer)[] = [
      () => open({ ...file, tenantId: randomUUID() }, 'original', dataKey, sealed),
      () => open({ ...file, fileId: randomUUID() }, 'original', dataKey, sealed),
      () => open(file, 'thumbnail', dataKey, sealed),
      () => open(file, 'original', randomBytes(32), sealed),
    ];
    for (const attempt of wrong) expect(attempt).toThrow(SealError);
  });

  it('refuses a changed byte anywhere, segments swapped, repeated, cut off or added', () => {
    const content = randomBytes(3 * SEGMENT_BYTES);
    const sealed = seal(file, 'original', dataKey, content);
    const size = SEGMENT_BYTES + 16;
    const head = sealed.subarray(0, 36);
    const seg = (i: number) => sealed.subarray(36 + i * size, 36 + (i + 1) * size);
    for (const at of [0, 5, 40, 36 + size - 1, sealed.length - 1]) {
      const bad = Buffer.from(sealed);
      bad.writeUInt8((bad.readUInt8(at) + 1) % 256, at);
      expect(() => open(file, 'original', dataKey, bad)).toThrow(SealError);
    }
    const built = [
      [head, seg(1), seg(0), seg(2)],
      [head, seg(0), seg(0), seg(2)],
      [head, seg(0), seg(1)],
      [head, seg(0), seg(1), seg(2), seg(2)],
      [head, seg(0), seg(1), seg(2), Buffer.from('tail')],
      [head],
    ];
    for (const parts of built) {
      expect(() => open(file, 'original', dataKey, Buffer.concat(parts))).toThrow(SealError);
    }
  });

  describe('as a stream', () => {
    /** `sealed` in pieces that fall anywhere, the way a network gives them. */
    async function* pieces(sealed: Buffer, length: number) {
      for (let at = 0; at < sealed.length; at += length) {
        yield await Promise.resolve(sealed.subarray(at, at + length));
      }
    }
    const streamed = async (sealed: Buffer, length: number) => {
      const out: Buffer[] = [];
      try {
        for await (const s of openStream(file, 'original', dataKey, pieces(sealed, length))) {
          out.push(s);
        }
        return { out, error: null };
      } catch (error) {
        return { out, error };
      }
    };

    it.each([0, 1, SEGMENT_BYTES, SEGMENT_BYTES + 1, 2 * SEGMENT_BYTES + 77])(
      'gives %i bytes back a segment at a time, however they arrive',
      async (size) => {
        const content = randomBytes(size);
        const sealed = seal(file, 'original', dataKey, content);
        for (const length of [65_521, SEGMENT_BYTES + 16, sealed.length]) {
          const { out, error } = await streamed(sealed, length);
          expect(error).toBeNull();
          expect(Buffer.concat(out).equals(content)).toBe(true);
          expect(Math.max(...out.map((s) => s.length))).toBeLessThanOrEqual(SEGMENT_BYTES);
        }
      },
    );

    it('fails on a cut or a change, having given only whole segments before it', async () => {
      const content = randomBytes(2 * SEGMENT_BYTES + 77);
      const sealed = seal(file, 'original', dataKey, content);
      const changed = Buffer.from(sealed);
      changed.writeUInt8((changed.readUInt8(sealed.length - 1) + 1) % 256, sealed.length - 1);
      // Cut exactly between two segments, in the middle of one, and in the head.
      const cuts = [36 + 2 * (SEGMENT_BYTES + 16), 36 + SEGMENT_BYTES + 500, 20, 0];
      for (const bad of [changed, ...cuts.map((at) => sealed.subarray(0, at))]) {
        const { out, error } = await streamed(bad, 65_521);
        expect(error).toBeInstanceOf(SealError);
        const given = Buffer.concat(out);
        expect(given.equals(content.subarray(0, given.length))).toBe(true);
        expect(given.length).toBeLessThan(content.length);
      }
    });
  });

  it('refuses a plaintext object', () => {
    const plain = Buffer.concat([Buffer.from('%PDF-1.7'), randomBytes(200)]);
    expect(isSealed(plain)).toBe(false);
    expect(() => open(file, 'original', dataKey, plain)).toThrow('not in the sealed format');
    expect(isSealed(Buffer.from('SH'))).toBe(false);
  });
});

describe('file links', () => {
  const now = new Date('2026-12-23T09:00:00.500Z');
  const claims = { ...ref(), userId: randomUUID() };
  const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

  it('open for five minutes at most, for the file and person they name', () => {
    const ring = KeyRing.parse(key('k1'));
    const { token, expiresAt } = signLink(ring, claims, now);
    expect(LINK_SECONDS).toBe(300);
    expect(expiresAt.getTime() - now.getTime()).toBeLessThanOrEqual(300_000);
    expect(readLink(ring, token, now)).toEqual(claims);
    expect(readLink(ring, token, later(298))).toEqual(claims);
    expect(readLink(ring, token, expiresAt)).toBeNull();
    expect(readLink(ring, token, later(301))).toBeNull();
  });

  it('refuse any change, another key and what is no token', () => {
    const ring = KeyRing.parse(key('k1'));
    const { token } = signLink(ring, claims, now);
    const bytes = Buffer.from(token, 'base64url');
    for (let at = 0; at < bytes.length; at += 1) {
      const bad = Buffer.from(bytes);
      bad.writeUInt8(bad.readUInt8(at) ^ 1, at);
      expect(readLink(ring, bad.toString('base64url'), now)).toBeNull();
    }
    expect(readLink(KeyRing.parse(key('k1')), token, now)).toBeNull();
    for (const text of ['', 'x', `${token}A`, `${token}=`]) {
      expect(readLink(ring, text, now)).toBeNull();
    }
    expect(() => signLink(ring, { ...claims, userId: 'someone' }, now)).toThrow(TypeError);
  });

  it('survive a rotation while the old root key is listed', () => {
    const old = key('k1');
    const { token } = signLink(KeyRing.parse(old), claims, now);
    expect(readLink(KeyRing.parse(`${key('k2')},${old}`), token, now)).toEqual(claims);
  });
});
