// Pure core of `pnpm pdf:*` (scripts/pdf.mjs): the local Gotenberg of infra/pdf that makes the PDFs
// kept with issued documents (slice A-08-04, ADR-0058, docs/process/pdf-service.md). Every effect
// goes through `io`, so the tests run it with a fake runner and an in-memory file system.
//
// The service's password is generated once into the git-ignored infra/pdf/.env (owner-only), never
// printed and never on a command line; `up` prints the names of the API's keys and where it is.
import { join } from 'node:path';
import { parseEnv } from './realtime.mjs';

const STACK_DIR = join('infra', 'pdf');
export const ENV_PATH = join(STACK_DIR, '.env');
const COMPOSE_PATH = join(STACK_DIR, 'compose.yml');
const SECRET = 'PDF_PASSWORD';
const SECRET_BYTES = 32;
/** The user name of infra/pdf/compose.yml. */
export const USERNAME = 'shifa';
export const LOCAL_URL = 'http://127.0.0.1:3310';

const HEADER = '# Local PDF service (pnpm pdf:up). Generated; never commit or share this file.\n';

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
    env = { [SECRET]: io.randomBytes(SECRET_BYTES).toString('hex') };
    io.writeFile(join(io.root, ENV_PATH), `${HEADER}${SECRET}=${env[SECRET]}\n`, 0o600);
    io.out(`pdf: generated ${ENV_PATH} (the password stays in that file)`);
  }
  if (!env[SECRET]) {
    io.out(`pdf: ${ENV_PATH} lacks ${SECRET}; delete it and run up again`);
    return 1;
  }
  const started = await io.run('docker', compose(io, 'up', '-d', '--wait'));
  if (started.code !== 0) {
    io.out('pdf: docker compose up failed');
    return 1;
  }
  io.out(`pdf: Gotenberg on ${LOCAL_URL}`);
  io.out('pdf: add to apps/api/.env:');
  io.out(`  PDF_URL=${LOCAL_URL}`);
  io.out(`  PDF_USERNAME=${USERNAME}`);
  io.out(`  ${SECRET}: copy the value from ${ENV_PATH}`);
  return 0;
}

async function down(io) {
  // Without the .env, Compose refuses the `${VAR:?}` reference even to stop: fill a placeholder.
  const result =
    readEnv(io) === undefined
      ? await io.run('docker', ['compose', '-f', join(io.root, COMPOSE_PATH), 'down'], {
          env: { [SECRET]: 'unused' },
        })
      : await io.run('docker', compose(io, 'down'));
  return result.code === 0 ? 0 : 1;
}

/** Runs one `pdf` command; resolves to the process exit code. */
export async function pdf(argv, io) {
  switch (argv[0]) {
    case 'up':
      return up(io);
    case 'down':
      return down(io);
    default:
      io.out('usage: pnpm pdf:up | pdf:down');
      return 1;
  }
}
