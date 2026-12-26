// Slice A-09-02: `pnpm whatsapp:*` generates the gateway's secrets once into an owner-only .env and
// never prints them; and infra/whatsapp/compose.yml keeps what ADR-0036 and the S5 security reviews
// ask of it: pinned images, no root, no capability, a read-only root, a database and networks of
// its own for each container, nothing published beyond this machine and nothing sensitive logged.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parseEnv } from '../lib/realtime.mjs';
import {
  API_SECRETS,
  ENV_PATH,
  STACK_SECRETS,
  URLS,
  WEBHOOK_HOST,
  whatsapp,
} from '../lib/whatsapp.mjs';

const ROOT = join('/', 'repo');
const ENV_FILE = join(ROOT, ENV_PATH);
const SECRETS = [...API_SECRETS, ...STACK_SECRETS];
const read = (...path) => readFileSync(join(import.meta.dirname, '..', '..', ...path), 'utf8');

function world({ files = new Map(), code = 0 } = {}) {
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
      return { code, stdout: '' };
    },
  };
  return { io, files, calls, lines };
}

describe('pnpm whatsapp:*', () => {
  it('up generates every secret once, owner-only, and shows none', async () => {
    const w = world();
    assert.equal(await whatsapp(['up'], w.io), 0);
    const file = w.files.get(ENV_FILE);
    assert.equal(file.mode, 0o600);
    const env = parseEnv(String(file));
    const values = SECRETS.map((key) => env[key]);
    for (const value of values) assert.match(value, /^[0-9a-f]{64}$/);
    assert.equal(new Set(values).size, SECRETS.length);
    const seen = [...w.lines, ...w.calls.flatMap(({ args }) => args)].join('\n');
    for (const value of values) assert.ok(!seen.includes(value));
    for (const key of [...API_SECRETS, ...Object.keys(URLS), 'WHATSAPP_ALLOWLIST']) {
      assert.ok(seen.includes(key), key);
    }
    assert.deepEqual(w.calls[0].args.slice(5), ['up', '-d', '--wait']);

    const again = world({ files: w.files });
    assert.equal(await whatsapp(['up'], again.io), 0);
    assert.equal(String(again.files.get(ENV_FILE)), String(file));
  });

  it('refuses an .env that lacks a secret, and says when compose failed', async () => {
    const w = world({ files: new Map([[ENV_FILE, 'OTHER=1\n']]) });
    assert.equal(await whatsapp(['up'], w.io), 1);
    assert.deepEqual(w.calls, []);
    assert.equal(await whatsapp(['up'], world({ code: 1 }).io), 1);
  });

  it('down keeps the linked sessions, and works when the .env is gone', async () => {
    const w = world();
    assert.equal(await whatsapp(['down'], w.io), 0);
    assert.ok(!w.calls[0].args.includes('-v'));
    assert.deepEqual(
      Object.keys(w.calls[0].options.env).sort(),
      [...SECRETS, 'WHATSAPP_WEBHOOK_HOST'].sort(),
    );
    assert.equal(await whatsapp(['nope'], w.io), 1);
  });
});

describe('infra/whatsapp/compose.yml', () => {
  const compose = read('infra', 'whatsapp', 'compose.yml');
  /** A top-level block, or one service of `services:`. */
  const block = (name, indent = '') => {
    const lines = compose.split('\n');
    const from = lines.findIndex((l) => l.startsWith(`${indent}${name}:`));
    assert.ok(from >= 0, `${name} is there`);
    const rest = lines.slice(from + 1);
    const end = rest.findIndex((l) => l !== '' && !l.startsWith(`${indent} `));
    return [lines[from], ...(end < 0 ? rest : rest.slice(0, end))].join('\n');
  };

  it('pins the gateway the spike measured and the database of packages/db', () => {
    const images = [...compose.matchAll(/^ *image: (.+)$/gm)].map((m) => m[1]);
    assert.equal(images.length, 2);
    for (const image of images) assert.match(image, /^[a-z/]+:[\w.-]+@sha256:[0-9a-f]{64}$/);
    assert.ok(read('packages', 'db', 'test-harness', 'image.ts').includes(images[0]));
    const spike = read('spikes', 's5-whatsapp', 'stack', 'src', 'images.ts');
    assert.ok(spike.includes(images[1].split('@')[1]));
  });

  it('runs every container without root, capabilities or a writable root', () => {
    for (const name of ['x-postgres', 'x-waha']) {
      const text = block(name);
      assert.match(text, /^ {2}user: (postgres|node)$/m);
      assert.match(text, /^ {2}read_only: true$/m);
      assert.match(text, /^ {2}cap_drop: \[ALL\]$/m);
      assert.match(text, /^ {2}security_opt: \[no-new-privileges:true\]$/m);
      assert.match(text, /^ {2}pids_limit: \d+$/m);
      assert.match(text, /^ {2}mem_limit: \w+$/m);
    }
    assert.ok(!/privileged|cap_add|docker\.sock|network_mode/.test(compose));
  });

  it('gives each gateway its own database, networks and secrets', () => {
    for (const [name, other] of [
      ['platform', 'clinics'],
      ['clinics', 'platform'],
    ]) {
      const waha = block(`waha-${name}`, '  ');
      const db = block(`db-${name}`, '  ');
      assert.ok(waha.includes(`networks: [db-${name}, api-${name}]`));
      assert.ok(db.includes(`networks: [db-${name}]`));
      assert.ok(waha.includes(`/webhooks/whatsapp/${name}\n`));
      assert.ok(!new RegExp(`(-|_|/)${other}`, 'i').test(waha), `${name} knows no ${other}`);
      assert.ok(!new RegExp(`(-|_)${other}`, 'i').test(db));
      assert.ok(!db.includes('ports:'));
      assert.ok(compose.includes(`  db-${name}: { internal: true }`));
      const url = URLS[`WHATSAPP_${name.toUpperCase()}_URL`].replace('http://', '');
      assert.ok(waha.includes(`ports: ["${url}:3000"]`));
    }
    // Not a superuser of its own database either.
    const role = read('infra', 'whatsapp', 'postgres', 'role.sh');
    assert.match(role, /create role waha login createdb password/);
    assert.ok(!/superuser(?!,)|set -x/.test(role.replace(/^#.*$/gm, '')));
  });

  it('tries a clinic’s events again for nine hours, while the API still hears a word', () => {
    // The gateway waits 2 ** n times the delay before try n, and up to a fifth more.
    const attempts = Number(/_RETRIES_ATTEMPTS: "(\d+)"/.exec(block('waha-clinics', '  '))?.[1]);
    const seconds = Number(/_RETRIES_DELAY_SECONDS: "(\d+)"/.exec(compose)?.[1]);
    assert.ok(compose.includes('WHATSAPP_HOOK_RETRIES_POLICY: exponential'));
    const total = seconds * (2 ** (attempts + 1) - 2);
    assert.ok(total >= 9 * 3600, `${total} seconds`);
    // LATE_WORD_MS of webhook.service.ts: a later try would be refused.
    assert.ok(total * 1.2 <= 12 * 3600, `${total * 1.2} seconds at most`);
    // The platform's codes live ten minutes: it keeps the few tries of both.
    assert.ok(!block('waha-platform', '  ').includes('RETRIES'));
  });

  it('prints no QR and no password, downloads no media and logs no sender', () => {
    for (const line of [
      'WAHA_PRINT_QR: "False"',
      'WAHA_DASHBOARD_ENABLED: "False"',
      'WHATSAPP_SWAGGER_ENABLED: "False"',
      'WHATSAPP_DOWNLOAD_MEDIA: "False"',
      'WAHA_LOG_LEVEL: error',
    ]) {
      assert.ok(compose.includes(line), line);
    }
    // Every secret is a reference: the file itself holds none.
    for (const key of SECRETS) assert.match(compose, new RegExp(`\\$\\{${key}(:\\?[^}]+)?\\}`));
    assert.ok(compose.includes('WHATSAPP_WEBHOOK_HOST:?'));
    assert.match(WEBHOOK_HOST, /^host\.docker\.internal:\d+$/);
  });
});
