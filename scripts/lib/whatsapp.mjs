// Pure core of `pnpm whatsapp:*` (scripts/whatsapp.mjs): the local WhatsApp gateway of
// infra/whatsapp (slice A-09-02, ADR-0036, docs/process/whatsapp-gateway.md). Every effect goes
// through `io`, so the tests run it with a fake runner and an in-memory file system.
//
// Its secrets are generated once into the git-ignored infra/whatsapp/.env (owner-only), never
// printed and never on a command line; `up` prints the names of the API's keys and where they are.
// `down` keeps the databases: they hold the linked sessions.
import { join } from 'node:path';
import { parseEnv } from './realtime.mjs';

const STACK_DIR = join('infra', 'whatsapp');
export const ENV_PATH = join(STACK_DIR, '.env');
const COMPOSE_PATH = join(STACK_DIR, 'compose.yml');

/** The API's own keys, copied into apps/api/.env. */
export const API_SECRETS = [
  'WHATSAPP_PLATFORM_API_KEY',
  'WHATSAPP_PLATFORM_HMAC_KEY',
  'WHATSAPP_CLINICS_API_KEY',
  'WHATSAPP_CLINICS_HMAC_KEY',
];
/** Known to the stack alone. */
export const STACK_SECRETS = [
  'WAHA_PLATFORM_ADMIN_PASSWORD',
  'WAHA_PLATFORM_DB_PASSWORD',
  'WAHA_CLINICS_ADMIN_PASSWORD',
  'WAHA_CLINICS_DB_PASSWORD',
  'WAHA_UNUSED_PASSWORD',
];
const SECRETS = [...API_SECRETS, ...STACK_SECRETS];
const SECRET_BYTES = 32;
const HOST_KEY = 'WHATSAPP_WEBHOOK_HOST';
/** The API on this machine, as the containers name it. */
export const WEBHOOK_HOST = 'host.docker.internal:3000';
export const URLS = {
  WHATSAPP_PLATFORM_URL: 'http://127.0.0.1:3321',
  WHATSAPP_CLINICS_URL: 'http://127.0.0.1:3322',
};

const HEADER =
  '# Local WhatsApp gateway (pnpm whatsapp:up). Generated; never commit or share this file.\n';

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
    env = Object.fromEntries([
      ...SECRETS.map((key) => [key, io.randomBytes(SECRET_BYTES).toString('hex')]),
      [HOST_KEY, WEBHOOK_HOST],
    ]);
    const lines = Object.entries(env).map(([key, value]) => `${key}=${value}\n`);
    io.writeFile(join(io.root, ENV_PATH), HEADER + lines.join(''), 0o600);
    io.out(`whatsapp: generated ${ENV_PATH} (secrets stay in that file)`);
  }
  const missing = [...SECRETS, HOST_KEY].filter((key) => !env[key]);
  if (missing.length > 0) {
    // Not "delete it": the databases were made with these passwords.
    io.out(`whatsapp: ${ENV_PATH} lacks ${missing.join(', ')}`);
    return 1;
  }
  const started = await io.run('docker', compose(io, 'up', '-d', '--wait'));
  if (started.code !== 0) {
    io.out('whatsapp: docker compose up failed');
    return 1;
  }
  io.out('whatsapp: the platform’s and the clinics’ gateways are up; no number is linked yet');
  io.out('whatsapp: add to apps/api/.env:');
  for (const [key, url] of Object.entries(URLS)) io.out(`  ${key}=${url}`);
  io.out(`  ${HOST_KEY}=${env[HOST_KEY]}`);
  io.out(`  ${API_SECRETS.join(', ')}: copy the values from ${ENV_PATH}`);
  io.out('  WHATSAPP_ALLOWLIST: the test phones that may receive a message; empty: nobody');
  return 0;
}

async function down(io) {
  // Without the .env, Compose refuses the `${VAR:?}` references even to stop: fill placeholders.
  const result =
    readEnv(io) === undefined
      ? await io.run('docker', ['compose', '-f', join(io.root, COMPOSE_PATH), 'down'], {
          env: Object.fromEntries([...SECRETS, HOST_KEY].map((key) => [key, 'unused'])),
        })
      : await io.run('docker', compose(io, 'down'));
  return result.code === 0 ? 0 : 1;
}

/** Runs one `whatsapp` command; resolves to the process exit code. */
export async function whatsapp(argv, io) {
  switch (argv[0]) {
    case 'up':
      return up(io);
    case 'down':
      return down(io);
    default:
      io.out('usage: pnpm whatsapp:up | whatsapp:down');
      return 1;
  }
}
