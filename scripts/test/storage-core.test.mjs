// Slice A-07-08: `pnpm storage:*` generates the stack's secrets and the root key once into an
// owner-only .env, never prints them or passes them on a command line, applies Garage's layout once,
// and stops the stack without the file.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parseEnv } from '../lib/realtime.mjs';
import { ENV_PATH, SECRETS, storage } from '../lib/storage.mjs';

const ROOT = join('/', 'repo');
const ENV_FILE = join(ROOT, ENV_PATH);
const NODE = 'a1b2c3d4e5f60718'.repeat(4);

/** `answers`: stdout (or a failure) by the garage subcommand it belongs to. */
function world({ files = new Map(), answers = {}, code = 0 } = {}) {
  const calls = [];
  const lines = [];
  const io = {
    root: ROOT,
    out: (line) => lines.push(line),
    randomBytes,
    readFile: (path) => files.get(path),
    writeFile: (path, text, mode) => files.set(path, Object.assign(new String(text), { mode })),
    run: async (_cmd, args, options = {}) => {
      calls.push({ args, options });
      const garage = args.slice(args.indexOf('/garage') + 1).join(' ');
      const answer = Object.entries(answers).find(([start]) => garage.startsWith(start))?.[1];
      return typeof answer === 'string' ? { code: 0, stdout: answer } : { code, stdout: '' };
    },
  };
  return { io, files, calls, lines };
}
const FRESH = {
  'layout show': '==== CURRENT CLUSTER LAYOUT ====\nCurrent cluster layout version: 0\n',
  'node id': `${NODE}\n`,
};
const APPLIED = { 'layout show': 'Current cluster layout version: 1\n' };
const commands = (w) => w.calls.map(({ args }) => args.slice(5).join(' '));

describe('pnpm storage:*', () => {
  it('up generates the secrets once, owner-only, and never shows them', async () => {
    const w = world({ answers: FRESH });
    assert.equal(await storage(['up'], w.io), 0);
    const file = w.files.get(ENV_FILE);
    assert.equal(file.mode, 0o600);
    const env = parseEnv(String(file));
    assert.deepEqual(Object.keys(env), Object.keys(SECRETS));
    assert.match(env.STORAGE_ADMIN_TOKEN, /^[0-9a-f]{64}$/);
    const root = env.STORAGE_ROOT_KEYS.split(':');
    assert.equal(root[0], 'dev-1');
    assert.equal(Buffer.from(root[1], 'base64').length, 32);
    const seen = [...w.lines, ...commands(w)].join('\n');
    for (const secret of Object.values(env)) assert.ok(!seen.includes(secret));
    assert.match(seen, /STORAGE_S3_URL=http:\/\/127\.0\.0\.1:3900/);

    const again = world({ files: w.files, answers: APPLIED });
    assert.equal(await storage(['up'], again.io), 0);
    assert.equal(String(again.files.get(ENV_FILE)), String(file));
  });

  it('up applies the layout once', async () => {
    const w = world({ answers: FRESH });
    await storage(['up'], w.io);
    assert.deepEqual(commands(w), [
      'up -d --wait',
      'exec -T garage /garage layout show',
      'exec -T garage /garage node id -q',
      `exec -T garage /garage layout assign -z local -c 10G ${NODE.slice(0, 16)}`,
      'exec -T garage /garage layout apply --version 1',
    ]);
    const again = world({ files: w.files, answers: APPLIED });
    await storage(['up'], again.io);
    assert.equal(again.calls.length, 2);
  });

  it('refuses an incomplete .env, a failed compose and a Garage that does not answer', async () => {
    const files = new Map([[ENV_FILE, 'STORAGE_ADMIN_TOKEN=abc\n']]);
    const w = world({ files });
    assert.equal(await storage(['up'], w.io), 1);
    assert.deepEqual(w.calls, []);
    assert.equal(await storage(['up'], world({ code: 1 }).io), 1);
    assert.equal(await storage(['up'], world({ answers: { 'node id': ' ' } }).io), 0);
    const silent = world({ answers: { ...FRESH, 'node id': ' ' } });
    assert.equal(await storage(['up'], silent.io), 1);
  });

  it('down stops the stack, with placeholders when the .env is gone', async () => {
    const w = world();
    assert.equal(await storage(['down'], w.io), 0);
    assert.ok(!w.calls[0].args.includes('--env-file'));
    assert.deepEqual(Object.keys(w.calls[0].options.env), Object.keys(SECRETS));
    assert.equal(await storage(['nope'], w.io), 1);
  });
});
