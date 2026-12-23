// Pure core of `pnpm storage:*` (scripts/storage.mjs): the local Garage of infra/storage for the
// clinics' files (slice A-07-08, ADR-0054, docs/process/file-storage.md). Every effect goes through
// `io`, so the tests run it with a fake runner and an in-memory file system.
//
// Secrets: Garage's two and the root key of file encryption are generated once into the git-ignored
// infra/storage/.env (owner-only), never printed and never on a command line; `up` prints the names
// of the API's keys and where their values are.
import { join } from 'node:path';
import { parseEnv } from './realtime.mjs';

export const STACK_DIR = join('infra', 'storage');
export const ENV_PATH = join(STACK_DIR, '.env');
const COMPOSE_PATH = join(STACK_DIR, 'compose.yml');

const SECRET_BYTES = 32;
/** Generated on the first `up`; the last one encrypts files and is not Garage's to know. */
export const SECRETS = {
  STORAGE_RPC_SECRET: (io) => io.randomBytes(SECRET_BYTES).toString('hex'),
  STORAGE_ADMIN_TOKEN: (io) => io.randomBytes(SECRET_BYTES).toString('hex'),
  STORAGE_ROOT_KEYS: (io) => `dev-1:${io.randomBytes(SECRET_BYTES).toString('base64')}`,
};
export const LOCAL_S3_URL = 'http://127.0.0.1:3900';
export const LOCAL_ADMIN_URL = 'http://127.0.0.1:3903';
/** Capacity Garage may use on this node (a layout needs one; the volume grows as needed). */
const CAPACITY = '10G';

const HEADER =
  '# Local file storage (pnpm storage:up). Generated; never commit or share this file.\n';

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

/** The node's layout, once: Garage stores nothing without one. False after saying what failed. */
async function applyLayout(io) {
  const step = async (what, ...args) => {
    const command = compose(io, 'exec', '-T', 'garage', '/garage', ...args);
    const result = await io.run('docker', command, { capture: true, captureErr: true });
    if (result.code === 0) return result.stdout;
    io.out(`storage: Garage refused ${what}`);
    return undefined;
  };
  const layout = await step('its layout', 'layout', 'show');
  if (layout === undefined) return false;
  if (!/Current cluster layout version:\s*0\b/.test(layout)) return true;
  const id = (await step('its node id', 'node', 'id', '-q'))?.trim().slice(0, 16);
  if (!id) return false;
  const assigned = await step('the role', 'layout', 'assign', '-z', 'local', '-c', CAPACITY, id);
  if (assigned === undefined) return false;
  return (await step('the layout', 'layout', 'apply', '--version', '1')) !== undefined;
}

async function up(io) {
  let env = readEnv(io);
  if (env === undefined) {
    env = Object.fromEntries(Object.entries(SECRETS).map(([key, make]) => [key, make(io)]));
    const lines = Object.entries(env).map(([key, value]) => `${key}=${value}\n`);
    io.writeFile(join(io.root, ENV_PATH), HEADER + lines.join(''), 0o600);
    io.out(`storage: generated ${ENV_PATH} (secrets stay in that file)`);
  }
  const missing = Object.keys(SECRETS).filter((key) => !env[key]);
  if (missing.length > 0) {
    io.out(`storage: ${ENV_PATH} lacks ${missing.join(', ')}; delete it and run up again`);
    return 1;
  }
  const started = await io.run('docker', compose(io, 'up', '-d', '--wait'));
  if (started.code !== 0) {
    io.out('storage: docker compose up failed');
    return 1;
  }
  if (!(await applyLayout(io))) return 1;
  io.out(`storage: Garage on ${LOCAL_S3_URL} (admin ${LOCAL_ADMIN_URL})`);
  io.out('storage: add to apps/api/.env:');
  io.out(`  STORAGE_S3_URL=${LOCAL_S3_URL}`);
  io.out(`  STORAGE_ADMIN_URL=${LOCAL_ADMIN_URL}`);
  io.out(`  STORAGE_ADMIN_TOKEN and STORAGE_ROOT_KEYS: copy the values from ${ENV_PATH}`);
  return 0;
}

async function down(io) {
  // Without the .env, Compose refuses the `${VAR:?}` references even to stop: fill placeholders.
  const result =
    readEnv(io) === undefined
      ? await io.run('docker', ['compose', '-f', join(io.root, COMPOSE_PATH), 'down'], {
          env: Object.fromEntries(Object.keys(SECRETS).map((k) => [k, 'unused'])),
        })
      : await io.run('docker', compose(io, 'down'));
  return result.code === 0 ? 0 : 1;
}

/** Runs one `storage` command; resolves to the process exit code. */
export async function storage(argv, io) {
  switch (argv[0]) {
    case 'up':
      return up(io);
    case 'down':
      return down(io);
    default:
      io.out('usage: pnpm storage:up | storage:down');
      return 1;
  }
}
