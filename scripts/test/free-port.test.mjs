// tooling/vitest/free-port.ts: a port that is used later must not come from the range the system
// hands out by itself (Docker's published ports, outgoing connections).
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { freePort } from '../../tooling/vitest/free-port.ts';

const listen = (port, host) =>
  new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
const close = (server) => new Promise((resolve) => server.close(resolve));

describe('freePort', () => {
  it('stays below what Linux, Windows and macOS hand out, and never repeats itself', async () => {
    const ports = [];
    for (let i = 0; i < 25; i++) ports.push(await freePort());
    assert.equal(new Set(ports).size, ports.length);
    for (const port of ports) assert.ok(port >= 20_000 && port < 32_768, String(port));
  });

  it('passes over a port that something listens on', async () => {
    const taken = (await freePort()) + 1;
    const server = await listen(taken, '127.0.0.1');
    try {
      assert.notEqual(await freePort(), taken);
    } finally {
      await close(server);
    }
  });

  // On Windows it is by chance, one in ten thousand for each pair.
  const byChance = process.platform === 'win32';
  it('gives processes that start together different ports', { skip: byChance }, async () => {
    const url = pathToFileURL(join(import.meta.dirname, '../../tooling/vitest/free-port.ts')).href;
    const code = `import(${JSON.stringify(url)}).then(async (m) => console.log(await m.freePort()))`;
    const runs = await Promise.all(
      Array.from({ length: 6 }, () => promisify(execFile)(process.execPath, ['-e', code])),
    );
    const ports = runs.map((r) => r.stdout.trim());
    assert.equal(new Set(ports).size, ports.length, ports.join(' '));
  });
});
