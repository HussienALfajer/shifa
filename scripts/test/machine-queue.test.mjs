import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir, uptime } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { waitForTurn } from '../lib/machine-queue.mjs';

const module = pathToFileURL(
  join(dirname(fileURLToPath(import.meta.url)), '../lib/machine-queue.mjs'),
).href;
const queueFile = () => join(mkdtempSync(join(tmpdir(), 'heavy-check-')), 'lock');
const lock = (pid, started = new Date()) =>
  JSON.stringify({ pid, command: 'other: check', started: started.toISOString() });
const deadPid = () => spawnSync(process.execPath, ['-e', '0']).pid;
// Not the environment of the check that runs these tests: that one has its turn already.
const options = (file, more) => ({ file, env: {}, waitMs: 0, pollMs: 20, ...more });

/** A process that takes the turn, says when, holds it for a while and ends. */
function check(file, holdMs) {
  const script = `
    import { waitForTurn } from ${JSON.stringify(module)};
    const turn = await waitForTurn('test', { file: ${JSON.stringify(file)}, env: {}, pollMs: 20 });
    console.log(turn, Date.now());
    setTimeout(() => { console.log('end', Date.now()); process.exit(0); }, ${holdMs});`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', script]);
  let text = '';
  child.stdout.on('data', (data) => {
    text += data;
  });
  return new Promise((done) => {
    child.on('close', () => {
      const [, turn, from, to] = /^(\w+) (\d+)\s+end (\d+)/.exec(text) ?? [];
      done({ turn, from: Number(from), to: Number(to) });
    });
  });
}

describe('one heavy check at a time on this computer', () => {
  it('runs checks of several processes one after another, and leaves nothing behind', async () => {
    const file = queueFile();
    const runs = await Promise.all([1, 2, 3, 4].map(() => check(file, 150)));
    assert.deepEqual(
      runs.map((run) => run.turn),
      ['turn', 'turn', 'turn', 'turn'],
    );
    runs.sort((a, b) => a.from - b.from);
    for (const [i, run] of runs.entries()) {
      if (i > 0) assert.ok(run.from >= runs[i - 1].to, JSON.stringify(runs));
    }
    assert.deepEqual(readdirSync(dirname(file)), []);
  });

  it('says once who holds it, and gives up after the limit without touching it', async () => {
    const file = queueFile();
    const held = lock(process.pid);
    writeFileSync(file, held);
    const told = [];
    const turn = await waitForTurn(
      'mine',
      options(file, { waitMs: 100, onWait: (holder) => told.push(holder.command) }),
    );
    assert.equal(turn, 'late');
    assert.deepEqual(told, ['other: check']);
    assert.equal(readFileSync(file, 'utf8'), held);

    // It runs anyway, so a check that it starts does not wait a second time.
    const env = {};
    assert.equal(await waitForTurn('outer', options(file, { env })), 'late');
    assert.equal(await waitForTurn('inner', options(file, { env })), 'none');
  });

  it('takes over from a check that was killed, is too old or wrote nonsense', async () => {
    const old = new Date(Date.now() - 4 * 60 * 60 * 1000);
    for (const left of [lock(deadPid()), lock(process.pid, old), 'nonsense']) {
      const file = queueFile();
      writeFileSync(file, left);
      assert.equal(await waitForTurn('mine', options(file)), 'turn', left);
      assert.equal(JSON.parse(readFileSync(file, 'utf8')).pid, process.pid);
    }
  });

  it('takes over a lock from before the computer started, whoever has its id now', async (t) => {
    const before = new Date(Date.now() - uptime() * 1000 - 60_000);
    if (Date.now() - before > 3 * 60 * 60 * 1000) t.diagnostic('its age alone is enough here');
    const file = queueFile();
    writeFileSync(file, lock(process.pid, before));
    assert.equal(await waitForTurn('mine', options(file)), 'turn');
  });

  it('never waits in CI or inside a check that has its turn', async () => {
    const file = queueFile();
    writeFileSync(file, lock(process.pid));
    assert.equal(await waitForTurn('mine', options(file, { env: { CI: 'true' } })), 'none');

    const env = {};
    const own = queueFile();
    assert.equal(await waitForTurn('outer', options(own, { env })), 'turn');
    assert.equal(await waitForTurn('inner', options(own, { env })), 'none');
  });

  it('never stops a check when the file cannot be written', async () => {
    const file = queueFile();
    writeFileSync(file, '');
    const turn = await waitForTurn('mine', options(join(file, 'below-a-file', 'lock')));
    assert.equal(turn, 'none');
    assert.equal(existsSync(file), true);
  });
});
