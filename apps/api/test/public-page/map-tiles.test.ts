// Spec A-11a criterion 11 (slice A-11a-02): the map's tiles come out of the platform's own file, in
// PMTiles form (one made here, with one tile); a tile outside it is 404, no file or a broken one
// 503, and the map's shape limits hold.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { errorOf } from '../scheduling/support.ts';
import { buildTestApp, offlineDb, type TestApp } from '../support.ts';

const TILE = Buffer.from('synthetic vector tile');

/** A PMTiles 3 file: its header, a root directory of the one tile 0/0/0, and the tile. */
function oneTile(): Buffer {
  const header = Buffer.alloc(127);
  // One entry: tile id 0, run length 1, its length, its offset (kept plus one).
  const root = Buffer.from([1, 0, 1, TILE.length, 1]);
  const metadata = Buffer.from('{}');
  const end = header.length + root.length;
  header.write('PMTiles', 0, 'latin1');
  header.writeUInt8(3, 7);
  const place = (at: number, offset: number, length: number) => {
    header.writeBigUInt64LE(BigInt(offset), at);
    header.writeBigUInt64LE(BigInt(length), at + 8);
  };
  place(8, header.length, root.length);
  place(24, end, metadata.length);
  place(40, end + metadata.length, 0);
  place(56, end + metadata.length, TILE.length);
  for (const at of [72, 80, 88]) header.writeBigUInt64LE(1n, at);
  // Clustered; no compression of the directory or the tile; vector tiles; zooms 0 to 0.
  for (const [i, value] of [1, 1, 1, 1, 0, 0].entries()) header.writeUInt8(value, 96 + i);
  return Buffer.concat([header, root, metadata, TILE]);
}

let folder: string;
const apps: TestApp[] = [];
async function appWith(content: Buffer | null): Promise<TestApp> {
  const file = path.join(folder, `map-${String(apps.length)}.pmtiles`);
  if (content) await writeFile(file, content);
  const app = await buildTestApp({
    db: offlineDb(),
    ...(content === null ? {} : { mapTilesPath: file }),
  });
  apps.push(app);
  return app;
}
const tile = ({ app }: TestApp, at: string) =>
  app.inject({ method: 'GET', url: `/public/map/tiles/${at}` });

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'shifa-map-'));
});
afterAll(async () => {
  for (const { app } of apps) await app.close();
  await rm(folder, { recursive: true });
});

describe('the map’s tiles', () => {
  it('serves a tile of the file, and 404 outside it', async () => {
    const app = await appWith(oneTile());
    const res = await tile(app, '0/0/0');
    expect([res.statusCode, res.headers['content-type'], res.rawPayload.toString()]).toEqual([
      200,
      'application/vnd.mapbox-vector-tile',
      TILE.toString(),
    ]);
    for (const at of ['1/0/0', '0/1/0', '3/2/9']) {
      expect((await tile(app, at)).statusCode, at).toBe(404);
    }
    expect((await tile(app, '16/0/0')).statusCode).toBe(400);
  });

  it.each([
    ['no file', null],
    ['a file that is no map', Buffer.from('not a map at all')],
  ])('answers 503 with %s, and says nothing of it', async (_, content) => {
    const app = await appWith(content);
    const res = await tile(app, '0/0/0');
    expect([res.statusCode, errorOf(res).code]).toEqual([503, 'service_unavailable']);
    expect(res.body).not.toContain('pmtiles');
    expect(app.logs.text()).not.toContain(folder);
  });
});
