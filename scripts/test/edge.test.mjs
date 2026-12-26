// The edge as it is deployed (infra/edge/compose.yml and its Caddyfile, docs/process/edge.md), in front
// of stand-ins on this computer that answer with what reached them. Proves the clauses of the
// release blockers "The reverse proxy and the visitor's address" and "Security headers": a forged
// X-Forwarded-For goes no further, `/api` is matched exactly, nothing internal is public, and no
// address with a token reaches the log. Needs Docker; skipped with a reason otherwise (CI runs it).
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { promisify } from 'node:util';

const compose = join(import.meta.dirname, '..', '..', 'infra', 'edge', 'compose.yml');
const reachable = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], {
  encoding: 'utf8',
  timeout: 20_000,
});
const skip =
  reachable.status === 0 || process.env.CI ? false : 'Docker is not reachable (runs in CI)';
if (skip) process.stdout.write(`edge: skipped: ${skip}\n`);

const TOKEN = 'synthetic-turn-token-5f1c';
const FORGED = '198.51.100.1';
const CLINIC = 'clinic.test';
const ADMIN = 'admin.test';
const SITE = 'site.test';
const APP = 'app.test';

describe('the edge', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'shifa-edge-'));
  const project = `shifa-edge-test-${String(process.pid)}`;
  const servers = [];
  let env;
  let port;

  const run = (...args) =>
    spawnSync(
      'docker',
      ['compose', '-p', project, '-f', compose, '-f', join(dir, 'test.yml'), ...args],
      {
        encoding: 'utf8',
        env,
        timeout: 120_000,
      },
    );

  /** Answers with its name and the request as it arrived. */
  const standIn = async (name, headersFor = () => ({})) => {
    const server = createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json', ...headersFor(req.url) });
      res.end(JSON.stringify({ name, method: req.method, url: req.url, headers: req.headers }));
    });
    // Reached from the container through the host's gateway address.
    await new Promise((resolve) => server.listen(0, '0.0.0.0', resolve));
    servers.push(server);
    return { server, address: `host.docker.internal:${String(server.address().port)}` };
  };

  /** One request with its path sent exactly as written (fetch would tidy it). */
  const ask = (host, path, headers = {}, body = undefined) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          host: '127.0.0.1',
          port,
          path,
          method: body ? 'PUT' : 'GET',
          headers: { host, ...headers },
        },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            let seen;
            try {
              seen = JSON.parse(text);
            } catch {
              // A page or an empty answer: `text` has it.
            }
            resolve({ status: res.statusCode, headers: res.headers, text, seen });
          });
        },
      );
      req.on('error', reject);
      req.end(body);
    });

  let api;

  before(async () => {
    for (const app of ['clinic', 'admin']) {
      mkdirSync(join(dir, app, 'assets'), { recursive: true });
      writeFileSync(join(dir, app, 'index.html'), `<!doctype html><title>${app}</title>`);
      writeFileSync(join(dir, app, 'sw.js'), '// worker');
      writeFileSync(join(dir, app, 'assets', 'index-AbC1.js'), 'export {};');
      writeFileSync(join(dir, app, 'assets', 'worker-AbC1.mjs'), 'export {};');
      writeFileSync(join(dir, app, 'assets', 'font-AbC1.woff2'), 'font');
    }
    api = await standIn('api', (url) =>
      url.startsWith('/files/') ? { 'content-security-policy': "frame-ancestors 'self'" } : {},
    );
    const booking = await standIn('booking-web');
    const realtime = await standIn('centrifugo');
    writeFileSync(
      join(dir, 'test.yml'),
      JSON.stringify({
        services: { edge: { extra_hosts: ['host.docker.internal:host-gateway'] } },
      }),
    );
    env = {
      ...process.env,
      // Over http: certificates are the deployment's.
      EDGE_CLINIC_SITE: `http://${CLINIC}`,
      EDGE_ADMIN_SITE: `http://${ADMIN}`,
      EDGE_BOOKING_SITES: `http://${SITE}, http://*.${SITE}`,
      EDGE_APP_SITE: `http://${APP}`,
      EDGE_API: api.address,
      EDGE_BOOKING_WEB: booking.address,
      EDGE_REALTIME: realtime.address,
      EDGE_HTTP_PORT: '127.0.0.1:0',
      EDGE_HTTPS_PORT: '127.0.0.1:0',
      EDGE_CLINIC_DIST: join(dir, 'clinic'),
      EDGE_ADMIN_DIST: join(dir, 'admin'),
    };
    const up = run('up', '--detach', '--quiet-pull');
    assert.equal(up.status, 0, `${up.stdout}${up.stderr}`);
    port = Number(/:(\d+)\s*$/.exec(run('port', 'edge', '80').stdout)?.[1]);
    const deadline = Date.now() + 30_000;
    for (;;) {
      const answer = await ask(CLINIC, '/').catch(() => undefined);
      if (answer?.status === 200) break;
      if (Date.now() > deadline) assert.fail(`the edge did not start: ${run('logs').stdout}`);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  });

  after(() => {
    if (env) run('down', '--volumes', '--timeout', '1');
    for (const server of servers) {
      server.closeAllConnections();
      server.close();
    }
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes the visitor’s address itself, on every way in', async () => {
    const forged = {
      'x-forwarded-for': `${FORGED}, 10.0.0.1`,
      'x-forwarded-host': 'elsewhere.test',
      'x-forwarded-proto': 'gopher',
    };
    for (const [host, path] of [
      [CLINIC, '/api/auth/session'],
      [ADMIN, '/api/auth/session'],
      [APP, '/patient/me'],
      [SITE, '/privacy'],
      [`najjar.${SITE}`, '/api/public/holds'],
    ]) {
      const { seen } = await ask(host, path, forged);
      const forwarded = seen.headers['x-forwarded-for'];
      assert.match(forwarded, /^[0-9a-f.:]+$/, `${host}: one address`);
      assert.notEqual(forwarded, FORGED, host);
      assert.equal(seen.headers['x-forwarded-proto'], 'http', host);
      assert.equal(seen.headers['x-forwarded-host'], host, host);
      assert.equal(seen.headers.host, host, `${host}: the name chooses the clinic and the cookie`);
    }
  });

  it('tells two visitors apart', async () => {
    const { seen } = await ask(CLINIC, '/api/auth/session');
    // From inside the container the edge sees its own loopback address.
    // Not awaited in place by spawnSync: the stand-in that answers runs in this process.
    const { stdout } = await promisify(execFile)(
      'docker',
      [
        ...['exec', run('ps', '--quiet', 'edge').stdout.trim(), 'wget', '-qO-'],
        ...['--header', `Host: ${CLINIC}`, 'http://127.0.0.1/api/auth/session'],
      ],
      { timeout: 20_000 },
    );
    const other = JSON.parse(stdout).headers['x-forwarded-for'];
    assert.equal(other, '127.0.0.1');
    assert.notEqual(seen.headers['x-forwarded-for'], other);
  });

  it('gives the API /api and /api/* only, with the prefix removed once', async () => {
    const reached = async (path) => (await ask(CLINIC, path)).seen?.url;
    assert.equal(await reached('/api/auth/session?a=1'), '/auth/session?a=1');
    assert.equal(await reached('/api/api/x'), '/api/x');
    assert.equal(await reached('/api'), '/');
    assert.equal(await reached('/api/'), '/');
    assert.equal(await reached('/api/files/a%20b?at=%2F..%2Fc'), '/files/a%20b?at=%2F..%2Fc');
    for (const path of ['/apix', '/apix/auth/session', '/API/auth/session', '/x/api/auth']) {
      const answer = await ask(CLINIC, path);
      assert.equal(answer.seen, undefined, path);
      assert.match(answer.text, /<title>clinic</, path);
    }
  });

  it('lets a body of 1 MB through', async () => {
    const answer = await ask(
      ADMIN,
      '/api/platform/voice-packs/uploads/1',
      {},
      Buffer.alloc(2 ** 20),
    );
    assert.equal(answer.seen?.method, 'PUT');
  });

  it('keeps health, webhooks and test routes inside', async () => {
    const inside = ['/health', '/health/live', '/health/ready', '/webhooks/whatsapp/platform'];
    const disguised = ['//health/live', '/%68ealth/live', '/x/../health/live', '/./health/live'];
    for (const path of [...inside, ...disguised, '/HEALTH/live', '/health%2Flive', '/_test/fail']) {
      for (const [host, at] of [
        [CLINIC, `/api${path}`],
        [ADMIN, `/api${path}`],
        [APP, path],
      ]) {
        const answer = await ask(host, at);
        assert.equal(answer.status, 404, `${host}${at}`);
        assert.equal(answer.seen, undefined, `${host}${at}`);
      }
    }
    // Cleaned, these are another path; sent on as they are, the API would read a webhook in them.
    for (const path of [
      '/webhooks/whatsapp/%2e%2e%2f%2e%2e',
      '/webhooks/whatsapp/..%2f..%2fzz',
      '/webhooks/whatsapp/platform%2f..%2f..%2f..%2fzz',
      '/%77ebhooks/whatsapp/..%5C..',
      '/webhooks/whatsapp/../../zz',
    ]) {
      for (const [host, at] of [
        [CLINIC, `/api${path}`],
        [APP, path],
      ]) {
        assert.equal((await ask(host, at, {}, Buffer.from('{}'))).seen, undefined, `${host}${at}`);
      }
    }
    // A patient's own answers are another route that ends in the same word.
    const theirs = await ask(APP, '/patient/file/health');
    assert.equal(theirs.seen?.name, 'api');
  });

  it('gives Centrifugo its one path', async () => {
    for (const host of [CLINIC, ADMIN, APP]) {
      assert.equal((await ask(host, '/connection/websocket')).seen?.name, 'centrifugo');
      for (const path of ['/connection', '/connection/websocket/x', '/connection/uni_sse']) {
        assert.notEqual((await ask(host, path)).seen?.name, 'centrifugo', `${host}${path}`);
      }
    }
  });

  it('serves each app’s files, and the page for its addresses', async () => {
    for (const [host, title] of [
      [CLINIC, 'clinic'],
      [ADMIN, 'admin'],
    ]) {
      for (const path of ['/', '/queue', `/q/${TOKEN}`]) {
        const page = await ask(host, path);
        assert.equal(page.status, 200);
        assert.match(page.text, new RegExp(`<title>${title}<`));
        assert.equal(page.headers['cache-control'], 'no-cache');
      }
      assert.equal((await ask(host, '/sw.js')).headers['cache-control'], 'no-cache');
      const script = await ask(host, '/assets/index-AbC1.js');
      assert.equal(script.headers['cache-control'], 'public, max-age=31536000, immutable');
      // `nosniff` refuses a script or a worker of any other type.
      for (const path of ['/assets/index-AbC1.js', '/assets/worker-AbC1.mjs', '/sw.js']) {
        assert.match((await ask(host, path)).headers['content-type'], /^text\/javascript/, path);
      }
      const gone = await ask(host, '/assets/index-Gone.js');
      assert.equal(gone.status, 404);
      assert.notEqual(gone.headers['cache-control'], 'public, max-age=31536000, immutable');
    }
  });

  it('sends the security headers with every file and every answer of the API', async () => {
    for (const host of [CLINIC, ADMIN]) {
      for (const path of ['/', '/queue', '/sw.js', '/assets/index-AbC1.js', '/assets/gone.js']) {
        const { headers } = await ask(host, path);
        assert.match(headers['content-security-policy'], /frame-ancestors 'none'$/, path);
        assert.equal(headers['x-content-type-options'], 'nosniff', path);
        assert.equal(headers['referrer-policy'], 'no-referrer', path);
      }
      const answer = await ask(host, '/api/auth/session');
      assert.equal(answer.headers['x-content-type-options'], 'nosniff');
      assert.equal(
        answer.headers['content-security-policy'],
        "default-src 'none'; frame-ancestors 'none'",
      );
      // A file's own policy is the API's to say.
      const file = await ask(host, '/api/files/content/x');
      assert.equal(file.headers['content-security-policy'], "frame-ancestors 'self'");
    }
  });

  // Last: it stops the API.
  it('never writes an address, a header or a visitor to its log, not even of an error', async () => {
    api.server.closeAllConnections();
    await new Promise((resolve) => api.server.close(resolve));
    for (const [host, path] of [
      [CLINIC, `/api/public/queue/${TOKEN}?t=${TOKEN}`],
      [CLINIC, `/api/files/content/${TOKEN}`],
      [APP, `/files/content/${TOKEN}`],
    ]) {
      const answer = await ask(host, path, { cookie: `s=${TOKEN}`, referer: `http://x/${TOKEN}` });
      assert.equal(answer.status, 502);
      assert.ok(!answer.text.includes(TOKEN));
    }
    const { stdout, stderr } = run('logs', '--no-log-prefix');
    const log = `${stdout}${stderr}`;
    assert.match(log, /connection refused/, 'the error itself is told');
    for (const secret of [TOKEN, 'remote_ip', 'client_ip', '"uri"', '"headers"']) {
      assert.ok(!log.includes(secret), secret === TOKEN ? 'a token is in the log' : secret);
    }
  });
});
