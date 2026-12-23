// ADR-0054 and ADR-0035 against the pinned Garage: a clinic's bucket is made once however often it
// is asked for, a clinic's key reads no other bucket, what Garage holds is not the content, and the
// API's admin token can do nothing else. Synthetic bytes only.
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Bucket } from '../src/garage.ts';
import {
  FileStorage,
  isSealed,
  KeyRing,
  ObjectMissingError,
  SealError,
  StorageUnavailableError,
} from '../src/index.ts';
import { GARAGE_IMAGE, startGarage, type TestGarage, testRootKey } from '../test-harness/garage.ts';

const CONTENT = Buffer.from('%PDF-1.7 synthetic lab report '.repeat(100));

describe('files in Garage', () => {
  let garage: TestGarage;
  let storage: FileStorage;
  beforeAll(async () => {
    garage = await startGarage();
    storage = new FileStorage(garage.config);
  });
  afterAll(async () => {
    await garage.stop();
  });

  const raw = (tenantId: string, bucketOf = tenantId) =>
    new Bucket(
      garage.config.s3Url,
      `shifa-${bucketOf}`,
      KeyRing.parse(garage.config.rootKeys).bucketCredentials(tenantId, 'k1'),
    );
  const stored = async (tenantId: string) => {
    const { keyId } = await storage.provision(tenantId);
    const file = { tenantId, fileId: randomUUID() };
    const key = storage.newKey(file);
    const parts = storage.file(file, key, keyId);
    await parts.write('original', CONTENT);
    return { file, key, keyId, parts };
  };

  it('is the image of the local stack', () => {
    const compose = new URL('../../../infra/storage/compose.yml', import.meta.url);
    expect(readFileSync(compose, 'utf8')).toContain(`image: ${GARAGE_IMAGE}`);
  });

  it('writes, reads and removes a file; what Garage holds is sealed', async () => {
    const { file, key, keyId, parts } = await stored(randomUUID());
    expect((await parts.read('original')).equals(CONTENT)).toBe(true);
    const held = await raw(file.tenantId).get(`files/${file.fileId}/original`);
    expect(isSealed(held)).toBe(true);
    expect(held.includes('synthetic')).toBe(false);
    await parts.write('chunk/0', CONTENT);
    await parts.remove('original', 'chunk/0', 'thumbnail');
    for (const part of ['original', 'chunk/0'] as const) {
      await expect(storage.file(file, key, keyId).read(part)).rejects.toThrow(ObjectMissingError);
    }
  });

  it('makes a bucket once, also when two processes ask at the same moment', async () => {
    const tenantId = randomUUID();
    const [a, b] = await Promise.all([
      storage.provision(tenantId),
      new FileStorage(garage.config).provision(tenantId),
    ]);
    expect(a).toEqual(b);
    expect(await storage.provision(tenantId)).toEqual(a);
    const info = (await garage.admin(`GetBucketInfo?globalAlias=${a.bucket}`)) as {
      keys: { accessKeyId: string; permissions: Record<string, boolean> }[];
    };
    expect(info.keys.map((k) => [k.accessKeyId, k.permissions])).toEqual([
      [a.accessKeyId, { read: true, write: true, owner: false }],
    ]);
  });

  it('a clinic’s key neither reads nor writes another’s bucket', async () => {
    const { file } = await stored(randomUUID());
    const other = randomUUID();
    await storage.provision(other);
    const intruder = raw(other, file.tenantId);
    const name = `files/${file.fileId}/original`;
    await expect(intruder.get(name)).rejects.toThrow(StorageUnavailableError);
    await expect(intruder.put(name, new Uint8Array(3))).rejects.toThrow(
      'put: storage answered 403',
    );
    await expect(intruder.delete(name)).rejects.toThrow(StorageUnavailableError);
    expect((await raw(file.tenantId).get(name)).length).toBeGreaterThan(CONTENT.length);
  });

  it('serves no object that was not sealed for this file', async () => {
    const { file, parts } = await stored(randomUUID());
    await raw(file.tenantId).put(`files/${file.fileId}/original`, new Uint8Array(CONTENT));
    await expect(parts.read('original')).rejects.toThrow(SealError);
  });

  it('streams a file, ends when its reader does, and says when it is not there', async () => {
    const { parts } = await stored(randomUUID());
    const large = randomBytes(3 * 1024 * 1024 + 5);
    await parts.write('original', large);
    const out: Buffer[] = [];
    for await (const s of parts.stream('original', new AbortController().signal)) out.push(s);
    expect(out.length).toBe(4);
    expect(Buffer.concat(out).equals(large)).toBe(true);
    const stop = new AbortController();
    const cut = parts.stream('original', stop.signal);
    await cut.next();
    stop.abort();
    await expect(
      (async () => {
        while ((await cut.next()).done !== true);
      })(),
    ).rejects.toThrow(StorageUnavailableError);
    const missing = parts.stream('thumbnail', new AbortController().signal);
    await expect(missing.next()).rejects.toThrow(ObjectMissingError);
  });

  it('removes a file whose root key is no longer listed', async () => {
    const { file, key, keyId, parts } = await stored(randomUUID());
    const orphan = storage.file(file, { ...key, keyId: 'gone' }, keyId);
    await expect(orphan.read('original')).rejects.toThrow('not in the list');
    await orphan.remove('original');
    await expect(parts.read('original')).rejects.toThrow(ObjectMissingError);
  });

  it('after a rotation old files open and the clinic gets a new bucket key', async () => {
    const { file, key, keyId } = await stored(randomUUID());
    const rotated = new FileStorage({
      ...garage.config,
      rootKeys: `${testRootKey('k2')},${garage.config.rootKeys}`,
    });
    expect((await rotated.file(file, key, keyId).read('original')).equals(CONTENT)).toBe(true);
    const next = await rotated.provision(file.tenantId);
    expect(next.keyId).toBe('k2');
    const moved = rotated.rewrapKey(file, key);
    expect((await rotated.file(file, moved, next.keyId).read('original')).equals(CONTENT)).toBe(
      true,
    );
  });

  it('the API’s admin token allows nothing else, and an unreachable Garage says so', async () => {
    const res = await fetch(`${garage.config.adminUrl}/v2/ListBuckets`, {
      headers: { authorization: `Bearer ${garage.config.adminToken}` },
    });
    expect(res.status).toBe(403);
    const away = new FileStorage({ ...garage.config, adminUrl: 'http://127.0.0.1:9' });
    await expect(away.provision(randomUUID())).rejects.toThrow('CreateBucket: storage unreachable');
  });
});
