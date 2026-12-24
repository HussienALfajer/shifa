// Slice A-08-04: `pnpm pdf:*` generates the PDF service's password once into an owner-only .env,
// never prints it or passes it on a command line, agrees with infra/pdf/compose.yml on the address
// and the user, and stops the stack without the file.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ENV_PATH, LOCAL_URL, pdf, USERNAME } from '../lib/pdf.mjs';
import { parseEnv } from '../lib/realtime.mjs';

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
    run: async (_cmd, args, options = {}) => {
      calls.push({ args, options });
      return { code, stdout: '' };
    },
  };
  return { io, files, calls, lines };
}

describe('pnpm pdf:*', () => {
  it('up generates the password once, owner-only, and never shows it', async () => {
    const w = world();
    assert.equal(await pdf(['up'], w.io), 0);
    const file = w.files.get(ENV_FILE);
    assert.equal(file.mode, 0o600);
    const { PDF_PASSWORD: password } = parseEnv(String(file));
    assert.match(password, /^[0-9a-f]{64}$/);
    const seen = [...w.lines, ...w.calls.flatMap(({ args }) => args)].join('\n');
    assert.ok(!seen.includes(password));
    assert.match(seen, /PDF_URL=http:\/\/127\.0\.0\.1:3310/);
    assert.deepEqual(w.calls[0].args.slice(5), ['up', '-d', '--wait']);

    const again = world({ files: w.files });
    assert.equal(await pdf(['up'], again.io), 0);
    assert.equal(String(again.files.get(ENV_FILE)), String(file));
  });

  it('refuses an .env without the password and says when compose failed', async () => {
    const w = world({ files: new Map([[ENV_FILE, 'OTHER=1\n']]) });
    assert.equal(await pdf(['up'], w.io), 1);
    assert.deepEqual(w.calls, []);
    assert.equal(await pdf(['up'], world({ code: 1 }).io), 1);
  });

  it('down stops the stack, with a placeholder when the .env is gone', async () => {
    const w = world();
    assert.equal(await pdf(['down'], w.io), 0);
    assert.ok(!w.calls[0].args.includes('--env-file'));
    assert.deepEqual(Object.keys(w.calls[0].options.env), ['PDF_PASSWORD']);
    assert.equal(await pdf(['nope'], w.io), 1);
  });

  it('names the address and the user of the compose file', () => {
    const compose = readFileSync(
      join(import.meta.dirname, '..', '..', 'infra', 'pdf', 'compose.yml'),
      'utf8',
    );
    assert.ok(compose.includes(`- ${LOCAL_URL.replace('http://', '')}:3000`));
    assert.ok(compose.includes(`GOTENBERG_API_BASIC_AUTH_USERNAME: ${USERNAME}`));
  });
});
