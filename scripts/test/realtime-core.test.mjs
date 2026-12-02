// Slice A-05-05: `pnpm realtime:*` generates the stack's two secrets once into an owner-only .env,
// never prints them or passes them on a command line, and stops the stack without the file.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ENV_PATH, parseEnv, realtime, SECRET_KEYS } from '../lib/realtime.mjs';

const ROOT = join('/', 'repo');
const ENV_FILE = join(ROOT, ENV_PATH);

function world({ files = new Map(), code = 0 } = {}) {
  const calls = [];
  const lines = [];
  const io = {
    root: ROOT,
    out: (line) => lines.push(line),
    randomBytes,
    readFile: (path) => files.get(path),
    writeFile: (path, text, mode) => files.set(path, Object.assign(new String(text), { mode })),
    run: async (cmd, args, options = {}) => {
      calls.push({ cmd, args, options });
      return { code, stdout: '' };
    },
  };
  return { io, files, calls, lines };
}

describe('pnpm realtime:*', () => {
  it('up generates both secrets once, owner-only, and never prints them', async () => {
    const w = world();
    assert.equal(await realtime(['up'], w.io), 0);
    const file = w.files.get(ENV_FILE);
    assert.equal(file.mode, 0o600);
    const env = parseEnv(String(file));
    assert.deepEqual(Object.keys(env).sort(), [...SECRET_KEYS].sort());
    for (const key of SECRET_KEYS) assert.match(env[key], /^[0-9a-f]{64}$/);
    assert.notEqual(env.REALTIME_API_KEY, env.REALTIME_TOKEN_SECRET);
    const printed = w.lines.join('\n');
    for (const key of SECRET_KEYS) assert.ok(!printed.includes(env[key]), key);
    for (const call of w.calls) {
      for (const key of SECRET_KEYS) assert.ok(!call.args.join(' ').includes(env[key]), key);
    }
    assert.deepEqual(w.calls[0].args.slice(-3), ['up', '-d', '--wait']);
    assert.match(printed, /REALTIME_API_URL=http:\/\/127\.0\.0\.1:8010/);

    // A second run keeps the file.
    const again = world({ files: w.files });
    assert.equal(await realtime(['up'], again.io), 0);
    assert.equal(String(again.files.get(ENV_FILE)), String(file));
  });

  it('refuses an incomplete .env and a failed compose', async () => {
    const files = new Map([[ENV_FILE, 'REALTIME_API_KEY=abc\n']]);
    const w = world({ files });
    assert.equal(await realtime(['up'], w.io), 1);
    assert.deepEqual(w.calls, []);
    const failed = world({ code: 1 });
    assert.equal(await realtime(['up'], failed.io), 1);
  });

  it('down stops the stack, with placeholders when the .env is gone', async () => {
    const w = world();
    assert.equal(await realtime(['down'], w.io), 0);
    assert.ok(!w.calls[0].args.includes('--env-file'));
    assert.deepEqual(Object.keys(w.calls[0].options.env).sort(), [...SECRET_KEYS].sort());
    assert.equal(await realtime(['nope'], w.io), 1);
  });
});
