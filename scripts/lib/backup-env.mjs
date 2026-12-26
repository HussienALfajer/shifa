// Shared constants and helpers of `pnpm backup:*` (spec 0.2-09c): paths, the git-ignored .env
// with the stack's secrets, and the argument arrays for docker compose and pgBackRest.
//
// Secrets: generated once into infra/backup/.env (owner-only), never printed, never on a command
// line. Containers get them from compose (environment); a `docker run` child gets them through
// its own environment and `-e NAME` (name only, the value never appears in argv).
import { join } from 'node:path';
import { parseEnv } from './obs.mjs';

export { parseEnv };

export const STACK_DIR = join('infra', 'backup');
export const ENV_PATH = join(STACK_DIR, '.env');
export const STATE_DIR = join(STACK_DIR, '.state');
export const CA_PATH = join(STATE_DIR, 'ca.crt');
export const COMPOSE_PATH = join(STACK_DIR, 'compose.yml');
export const PGBACKREST_CONF = join(STACK_DIR, 'pgbackrest', 'pgbackrest.conf');
export const SCHEDULE_PATH = join(STACK_DIR, 'schedule.json');

export const PROJECT = 'shifa-backup';
export const NETWORK = `${PROJECT}_default`;
export const STANZA = 'shifa';
export const BUCKET = 'shifa-backup';
export const GARAGE_KEY_NAME = 'shifa-pgbackrest';
/** What pgBackRest connects to (pgbackrest.conf repo1-s3-endpoint), for error messages. */
export const REPO_ENDPOINT = 'garage-tls:443';
export const POSTGRES_PORT = 55432;
/** Built by compose from infra/backup/postgres/Dockerfile (<PostgreSQL>-<pgBackRest>). */
export const POSTGRES_IMAGE_TAG = 'shifa/backup-postgres:18.6-2.60.0';
/** Label on every restore container and volume, so `reset` finds them. */
export const RESTORE_LABEL = 'shifa.backup.restore';

/**
 * The stack a command works on: `io.stack`, or the local one. A deployment's is made by
 * lib/database-env.mjs. `repos` are pgBackRest's repository numbers, nearest first; `repoEnv` gives
 * the settings a separate pgBackRest container needs, by the name pgBackRest reads.
 */
export const LOCAL_STACK = Object.freeze({
  envPath: ENV_PATH,
  composeFiles: [COMPOSE_PATH],
  project: undefined,
  network: NETWORK,
  conf: PGBACKREST_CONF,
  caDir: STATE_DIR,
  repos: [1],
  /** What an unreachable repository is called; several are told by their number. */
  endpoint: REPO_ENDPOINT,
  timeoutMinutes: 15,
  setUp: 'pnpm backup:up',
  fullCommand: 'pnpm backup:full',
  checkCommand: 'pnpm backup:check',
  repoEnv: (env) =>
    Object.fromEntries(Object.entries(PGBACKREST_ENV).map(([name, key]) => [name, env[key]])),
});
export const stackOf = (io) => io.stack ?? LOCAL_STACK;

/** Generated on the first `up` (32 random bytes each, hex); a value in the environment wins. */
export const SECRET_KEYS = [
  'BACKUP_POSTGRES_PASSWORD',
  'BACKUP_CIPHER_PASS',
  'BACKUP_GARAGE_RPC_SECRET',
  'BACKUP_GARAGE_ADMIN_TOKEN',
];
/** Written by the Garage bootstrap (Garage creates the key; the secret is 32 bytes hex). */
export const GARAGE_KEYS = ['BACKUP_S3_KEY_ID', 'BACKUP_S3_KEY_SECRET'];
const SECRET_BYTES = 32;

/** Container env names pgBackRest reads, and the .env key behind each. */
export const PGBACKREST_ENV = {
  PGBACKREST_REPO1_S3_KEY: 'BACKUP_S3_KEY_ID',
  PGBACKREST_REPO1_S3_KEY_SECRET: 'BACKUP_S3_KEY_SECRET',
  PGBACKREST_REPO1_CIPHER_PASS: 'BACKUP_CIPHER_PASS',
};

function formatEnv(env) {
  const header =
    '# Local backup stack (pnpm backup:up). Generated; never commit or share this file.\n' +
    '# Losing BACKUP_CIPHER_PASS makes the backups in this stack unreadable.\n';
  return (
    header +
    Object.entries(env)
      .map(([key, value]) => `${key}=${value}\n`)
      .join('')
  );
}

export function readEnv(io) {
  const text = io.readFile(join(io.root, stackOf(io).envPath));
  return text === undefined ? undefined : parseEnv(String(text));
}

export function writeEnv(io, env) {
  const { envPath, formatEnv: format = formatEnv } = stackOf(io);
  io.writeFile(join(io.root, envPath), format(env), 0o600);
}

/**
 * Reads the .env, or writes it with fresh secrets on first run. A value already in the process
 * environment (CI generates and masks them before the drill) is used instead of a random one;
 * an existing .env is never overwritten.
 */
export function ensureEnv(io) {
  const existing = readEnv(io);
  if (existing !== undefined) return { env: existing, created: false };
  // A provided value must be as strong as a generated one (and cannot inject .env lines).
  const weak = SECRET_KEYS.filter((key) => io.env?.[key] && !STRONG_SECRET.test(io.env[key]));
  if (weak.length > 0) {
    return { error: `${weak.join(', ')} in the environment must be at least 32 bytes in hex` };
  }
  const env = {
    // Marks a disposable local or CI stack: only then may `drill` and `fault` destroy data.
    [STACK_MARKER]: 'local',
    ...Object.fromEntries(
      SECRET_KEYS.map((key) => [
        key,
        io.env?.[key] || io.randomBytes(SECRET_BYTES).toString('hex'),
      ]),
    ),
  };
  writeEnv(io, env);
  return { env, created: true };
}

const STRONG_SECRET = /^[0-9a-f]{64,}$/;
export const STACK_MARKER = 'BACKUP_STACK';

/** True when the .env is missing (nothing to lose) or marks a disposable local stack. */
export function isDisposableStack(env) {
  return env === undefined || env[STACK_MARKER] === 'local';
}

/** `docker compose` arguments for this stack. */
export const compose = (io, ...args) => {
  const { project, composeFiles, envPath } = stackOf(io);
  return [
    'compose',
    ...(project ? ['-p', project] : []),
    ...composeFiles.flatMap((file) => ['-f', join(io.root, file)]),
    '--env-file',
    join(io.root, envPath),
    ...args,
  ];
};

/**
 * Placeholders for keys the .env lacks (before the Garage bootstrap, or a lost .env), so compose
 * can interpolate the whole file for commands that do not use them. The shell value wins over
 * --env-file; real values are never replaced.
 */
export function placeholders(env) {
  const missing = [...SECRET_KEYS, ...GARAGE_KEYS].filter((key) => !env?.[key]);
  return Object.fromEntries(missing.map((key) => [key, 'unused']));
}

/** `docker compose exec` of pgBackRest as postgres in the source container. */
export const pgbackrest = (io, ...args) =>
  compose(
    io,
    'exec',
    '-T',
    '-u',
    'postgres',
    'postgres',
    'pgbackrest',
    `--stanza=${STANZA}`,
    ...args,
  );

/** `docker compose exec` of psql as postgres in the source container (local socket). */
export const psql = (io, query) =>
  compose(io, 'exec', '-T', '-u', 'postgres', 'postgres', 'psql', '-XAtq', '-F', '|', '-c', query);

/** The schedule (infra/backup/schedule.json). */
export function readSchedule(io) {
  return JSON.parse(String(io.readFile(join(io.root, SCHEDULE_PATH))));
}
