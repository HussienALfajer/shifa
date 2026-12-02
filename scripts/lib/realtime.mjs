// Pure core of `pnpm realtime:*` (scripts/realtime.mjs): the local Centrifugo + Valkey stack in
// infra/realtime (slice A-05-05, docs/process/realtime.md). Every effect goes through `io`, so
// the tests run it with a fake runner and an in-memory file system.
//
// Secrets: the HTTP API key and the connection-token secret are generated once into the
// git-ignored infra/realtime/.env (owner-only), never printed and never on a command line;
// `up` prints the names of the API's keys and where their values are, not the values.
import { join } from 'node:path';

export const STACK_DIR = join('infra', 'realtime');
export const ENV_PATH = join(STACK_DIR, '.env');
const COMPOSE_PATH = join(STACK_DIR, 'compose.yml');

/** Generated on the first `up` (32 random bytes each, hex). */
export const SECRET_KEYS = ['REALTIME_API_KEY', 'REALTIME_TOKEN_SECRET'];
const SECRET_BYTES = 32;
export const LOCAL_API_URL = 'http://127.0.0.1:8010';
export const WS_PATH = '/connection/websocket';

/** `KEY=value` lines; blank lines and `#` comments ignored. */
export function parseEnv(text) {
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim());
    if (match) env[match[1]] = match[2];
  }
  return env;
}

function formatEnv(env) {
  const header =
    '# Local realtime stack (pnpm realtime:up). Generated; never commit or share this file.\n';
  return (
    header +
    Object.entries(env)
      .map(([key, value]) => `${key}=${value}\n`)
      .join('')
  );
}

function readEnv(io) {
  const text = io.readFile(join(io.root, ENV_PATH));
  return text === undefined ? undefined : parseEnv(String(text));
}

const compose = (io, ...args) => [
  'compose',
  '-f',
  join(io.root, COMPOSE_PATH),
  '--env-file',
  join(io.root, ENV_PATH),
  ...args,
];

async function up(io) {
  let env = readEnv(io);
  if (env === undefined) {
    env = Object.fromEntries(
      SECRET_KEYS.map((key) => [key, io.randomBytes(SECRET_BYTES).toString('hex')]),
    );
    io.writeFile(join(io.root, ENV_PATH), formatEnv(env), 0o600);
    io.out(`realtime: generated ${ENV_PATH} (secrets stay in that file)`);
  }
  const missing = SECRET_KEYS.filter((key) => !env[key]);
  if (missing.length > 0) {
    io.out(`realtime: ${ENV_PATH} lacks ${missing.join(', ')}; delete it and run up again`);
    return 1;
  }
  const started = await io.run('docker', compose(io, 'up', '-d', '--wait'));
  if (started.code !== 0) {
    io.out('realtime: docker compose up failed');
    return 1;
  }
  io.out(`realtime: Centrifugo on ${LOCAL_API_URL} (WebSocket ${WS_PATH})`);
  io.out('realtime: add to apps/api/.env:');
  io.out(`  REALTIME_API_URL=${LOCAL_API_URL}`);
  io.out(`  REALTIME_WS_PATH=${WS_PATH}`);
  io.out(`  REALTIME_API_KEY and REALTIME_TOKEN_SECRET: copy the values from ${ENV_PATH}`);
  return 0;
}

async function down(io) {
  const env = readEnv(io);
  // Without the .env, Compose refuses the `${VAR:?}` references even to stop: fill placeholders.
  const result =
    env === undefined
      ? await io.run('docker', ['compose', '-f', join(io.root, COMPOSE_PATH), 'down'], {
          env: Object.fromEntries(SECRET_KEYS.map((k) => [k, 'unused'])),
        })
      : await io.run('docker', compose(io, 'down'));
  return result.code === 0 ? 0 : 1;
}

const USAGE = 'usage: pnpm realtime:up | realtime:down';

/** Runs one `realtime` command; resolves to the process exit code. */
export async function realtime(argv, io) {
  switch (argv[0]) {
    case 'up':
      return up(io);
    case 'down':
      return down(io);
    default:
      io.out(USAGE);
      return 1;
  }
}
