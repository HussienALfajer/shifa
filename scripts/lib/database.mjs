// Pure core of `node scripts/database.mjs` (docs/process/production-database.md): the database of a
// deployment, its roles, its backups and the move to a new primary. Every effect goes through `io`
// (lib/stack-io.mjs), so the tests run it with a fake runner. The rehearsal runs the same code on
// containers of its own (lib/database-rehearsal.mjs).
import { join } from 'node:path';
import { check as backupCheck } from './backup-check.mjs';
import { compose, pgbackrest, psql, readEnv, writeEnv } from './backup-env.mjs';
import { restore, stamp } from './backup-restore.mjs';
import { backup } from './backup-stack.mjs';
import {
  apiEnv,
  DATABASE,
  deploymentStack,
  envProblems,
  GENERATED,
  inState,
  LOGINS,
  STATS,
  scramVerifier,
  TO_FILL,
  VOLUME_LABEL,
} from './database-env.mjs';
import { recover } from './database-recover.mjs';

const SQL_DIR = join('packages', 'db', 'sql');
const QUIET = { capture: true, captureErr: true };
/** How long the owner's login for a migration lives if this command is cut off. */
const OWNER_LOGIN_MINUTES = 60;

const say = (io, line) => io.out(`database: ${line}`);

/** The .env, complete; undefined after saying what is missing. */
export function settings(io) {
  const env = readEnv(io);
  const problem =
    env === undefined
      ? `no ${io.stack.envPath}; run node scripts/database.mjs init first`
      : envProblems(env);
  if (problem === undefined) return env;
  say(io, env === undefined ? problem : `${io.stack.envPath}: ${problem}`);
  return undefined;
}

/** `docker compose exec` of psql as the superuser, reading `sql` from its input. */
export function runSql(io, sql, database = 'postgres', options = []) {
  const args = ['exec', '-T', '-u', 'postgres', 'postgres', 'psql', '-XAtq'];
  const command = compose(io, ...args, '-v', 'ON_ERROR_STOP=1', ...options, '-d', database);
  return io.run('docker', command, { ...QUIET, input: sql });
}

function init(io) {
  if (readEnv(io) !== undefined) {
    say(io, `${io.stack.envPath} is there already; it is never overwritten`);
    return settings(io) ? 0 : 1;
  }
  const env = {
    DATABASE_VOLUME: `shifa-database-${stamp(io.now())}`,
    ...Object.fromEntries(GENERATED.map((key) => [key, io.randomBytes(32).toString('hex')])),
    ...Object.fromEntries(TO_FILL.map((key) => [key, ''])),
  };
  writeEnv(io, env);
  say(io, `wrote ${io.stack.envPath} with new secrets; fill in the two repositories:`);
  for (const key of TO_FILL) io.out(`  ${key}`);
  say(io, 'then keep a copy of the file off this computer: without it no backup can be read');
  return 0;
}

/** Folders and the files compose mounts, there before the containers. */
export function prepareState(io) {
  io.makeDir(inState(io, 'ca'));
  // The folder is closed, so what a container's own user must read can be open inside it.
  io.closeDir(inState(io, ''));
  const userlist = inState(io, 'userlist.txt');
  if (io.readFile(userlist) === undefined) io.writeFile(userlist, '', 0o644);
}

/**
 * The roles with their passwords, the database and its settings; then PgBouncer's list and the API's
 * addresses. May be repeated, and after a change of a password in the .env it must be. PgBouncer is
 * started anew, which cuts the API's connections for a moment.
 */
export async function applyRoles(io, env) {
  const verifiers = [...LOGINS, STATS].map(({ role, secret }) => ({
    role,
    verifier: scramVerifier(env[secret], io.randomBytes(16)),
  }));
  const passwords = verifiers
    .filter(({ role }) => role !== STATS.role)
    .map(({ role, verifier }) => `ALTER ROLE ${role} PASSWORD '${verifier}';\n`);
  const superuser = scramVerifier(env.DATABASE_SUPERUSER_PASSWORD, io.randomBytes(16));
  const roles =
    `${io.readFile(join(io.root, SQL_DIR, 'roles.sql'))}\n${passwords.join('')}` +
    `ALTER ROLE shifa_owner NOLOGIN PASSWORD NULL;\nALTER ROLE postgres PASSWORD '${superuser}';\n`;
  const exists = `SELECT 1 FROM pg_database WHERE datname = '${DATABASE}'`;
  const steps = [
    ['the roles', () => runSql(io, roles, 'postgres', ['--single-transaction'])],
    [
      'the database',
      () =>
        runSql(
          io,
          `SELECT 'CREATE DATABASE ${DATABASE} OWNER shifa_owner' WHERE NOT EXISTS (${exists}) \\gexec\n`,
        ),
    ],
    [
      'the settings of the database',
      () =>
        runSql(
          io,
          `ALTER DATABASE ${DATABASE} OWNER TO shifa_owner;
REVOKE ALL ON DATABASE ${DATABASE} FROM PUBLIC;
GRANT CONNECT ON DATABASE ${DATABASE} TO ${LOGINS.map((login) => login.role).join(', ')};
ALTER DATABASE ${DATABASE} SET idle_in_transaction_session_timeout = '30s';
`,
          'postgres',
          ['--single-transaction'],
        ),
    ],
  ];
  for (const [what, step] of steps) {
    const result = await step();
    if (result.code === 0) continue;
    // psql names the line and the error; never the statement (it holds the verifier).
    say(io, `could not set up ${what}: ${firstError(result.stderr)}`);
    return false;
  }
  const list = verifiers.map(({ role, verifier }) => `"${role}" "${verifier}"\n`).join('');
  io.writeFile(inState(io, 'userlist.txt'), list, 0o644);
  io.writeFile(inState(io, 'api.env'), apiEnv(env), 0o600);
  return true;
}

const firstError = (stderr) =>
  /ERROR:\s+([^\n]*)/.exec(stderr)?.[1]?.slice(0, 200) ?? 'PostgreSQL did not answer';

export async function openPooler(io) {
  const args = ['up', '-d', '--wait', '--force-recreate', '--no-deps', 'pgbouncer'];
  const started = await io.run('docker', compose(io, ...args), QUIET);
  if (started.code !== 0) say(io, 'PgBouncer did not start (docker compose logs pgbouncer)');
  return started.code === 0;
}

async function roles(io, env) {
  if (!(await applyRoles(io, env)) || !(await openPooler(io))) return 1;
  say(io, `roles and passwords set; the API's addresses are in ${inState(io, 'api.env')}`);
  return 0;
}

/** Idempotent; refuses a database that is not the one the repositories hold. */
export async function createStanza(io) {
  const stanza = await io.run('docker', pgbackrest(io, 'stanza-create'), QUIET);
  if (stanza.code === 0) return true;
  if (/do not match the database|\[028\]/.test(`${stanza.stdout}${stanza.stderr}`)) {
    say(io, 'the repositories hold the backups of another database.');
    say(io, 'To bring that one back here: node scripts/database.mjs recover');
  } else {
    say(io, 'a repository is not ready (check its endpoint, bucket and key in the .env)');
  }
  return false;
}

async function up(io, env) {
  prepareState(io);
  const volume = ['volume', 'create', '--label', VOLUME_LABEL, env.DATABASE_VOLUME];
  if ((await io.run('docker', volume, QUIET)).code !== 0) {
    say(io, 'Docker could not make the volume');
    return 1;
  }
  const started = await io.run('docker', compose(io, 'up', '-d', '--wait', '--build', 'postgres'));
  if (started.code !== 0) {
    say(io, 'PostgreSQL did not start (docker compose logs postgres)');
    return 1;
  }
  if (!(await createStanza(io))) return 1;
  const code = await roles(io, env);
  if (code === 0) say(io, 'up; next: migrate, full, check');
  return code;
}

/** Runs `packages/db`'s migrations as the owner, who can log in only while they run. */
export async function migrate(io, env) {
  const container = await io.run('docker', compose(io, 'ps', '-q', 'postgres'), QUIET);
  const network = `${io.stack.project}_server`;
  const format = `{{(index .NetworkSettings.Networks "${network}").IPAddress}}`;
  const inspect = ['inspect', '-f', format, container.stdout.trim()];
  const address = (await io.run('docker', inspect, QUIET)).stdout.trim();
  if (!/^[0-9a-f.:]+$/.test(address)) {
    say(io, 'PostgreSQL is not running');
    return 1;
  }
  const password = io.randomBytes(32).toString('hex');
  const until = new Date(io.now().getTime() + OWNER_LOGIN_MINUTES * 60_000).toISOString();
  const verifier = scramVerifier(password, io.randomBytes(16));
  const open = `ALTER ROLE shifa_owner LOGIN PASSWORD '${verifier}' VALID UNTIL '${until}';\n`;
  const close = "ALTER ROLE shifa_owner NOLOGIN PASSWORD NULL VALID UNTIL 'infinity';\n";
  let code = 1;
  try {
    if ((await runSql(io, open)).code !== 0) say(io, 'PostgreSQL did not answer');
    else {
      const host = address.includes(':') ? `[${address}]` : address;
      const url = `postgres://shifa_owner:${password}@${host}:5432/${DATABASE}`;
      const script = join('packages', 'db', 'scripts', 'migrate-deployment.ts');
      ({ code } = await io.run('node', [script], { env: { DATABASE_OWNER_URL: url } }));
    }
  } finally {
    if ((await runSql(io, close)).code !== 0) {
      say(io, 'the owner can still log in: run node scripts/database.mjs roles');
      code = 1;
    }
  }
  return code === 0 ? 0 : 1;
}

/** Problems of roles and settings, by deployment-check.sql; undefined when nobody answered. */
export async function databaseProblems(io) {
  const sql = String(io.readFile(join(io.root, SQL_DIR, 'deployment-check.sql')));
  const result = await runSql(io, sql, DATABASE);
  return result.code === 0 ? result.stdout.split(/\r?\n/).filter(Boolean) : undefined;
}

/** Logs in as each role with its own password, the way the API does; names of those refused. */
export async function refusedLogins(io, env) {
  const container = await io.run('docker', compose(io, 'ps', '-q', 'postgres'), QUIET);
  const refused = [];
  for (const { role, secret } of LOGINS) {
    const args = ['exec', '-u', 'postgres', '-e', 'PGPASSWORD', container.stdout.trim(), 'psql'];
    const to = ['-XAtqw', '-h', 'pgbouncer', '-p', '6432', '-U', role, '-d', DATABASE];
    const asked = await io.run('docker', [...args, ...to, '-c', 'select current_user'], {
      ...QUIET,
      env: { PGPASSWORD: env[secret] },
    });
    if (asked.code !== 0 || asked.stdout.trim() !== role) refused.push(role);
  }
  return refused;
}

/** WAL that waits on this disk for a repository that is away, in MiB. */
const WAITING =
  "select count(*) * 16 from pg_ls_archive_statusdir() where name like '%.ready' and pg_is_in_recovery() = false";
const WAITING_LIMIT_MIB = 1024;

async function check(io, env) {
  let code = 0;
  const fail = (line) => {
    io.out(`check failed: ${line}`);
    code = 1;
  };
  const problems = await databaseProblems(io);
  if (problems === undefined) fail('the database did not answer');
  for (const problem of problems ?? []) fail(problem);
  if (problems !== undefined) {
    for (const role of await refusedLogins(io, env)) fail(`${role} cannot log in by PgBouncer`);
    const waiting = Number((await io.run('docker', psql(io, WAITING), QUIET)).stdout.trim());
    if (waiting > WAITING_LIMIT_MIB) {
      fail(`${waiting} MiB of WAL wait on this disk; a repository is away or too slow`);
    }
  }
  if (code === 0) io.out('roles and settings: ok');
  return Math.max(code, await backupCheck(io));
}

const USAGE =
  'usage: node scripts/database.mjs init | up | down | roles | migrate | check | full | diff |\n' +
  '  restore [--target-time <ISO time>] [--keep]   a copy beside the database, to look at\n' +
  '  recover [--target-time <ISO time>] --yes      a new database in place of this one\n' +
  '  rehearse                                      all of it, on containers of its own';

/** Runs one command; resolves to the process exit code. */
export async function databaseCommand(argv, io) {
  io.stack ??= deploymentStack();
  const [command, ...rest] = argv;
  if (command === 'init') return init(io);
  const known = ['up', 'down', 'roles', 'migrate', 'check', 'full', 'diff', 'restore', 'recover'];
  if (!known.includes(command)) {
    io.out(USAGE);
    return 2;
  }
  const env = settings(io);
  if (env === undefined) return 1;
  switch (command) {
    case 'up':
      return up(io, env);
    case 'down':
      return (await io.run('docker', compose(io, 'stop'))).code === 0 ? 0 : 1;
    case 'roles':
      return roles(io, env);
    case 'migrate':
      return migrate(io, env);
    case 'check':
      return check(io, env);
    case 'restore':
      return restore(io, rest);
    case 'recover':
      return recover(io, env, rest, {
        prepareState,
        applyRoles,
        openPooler,
        createStanza,
        databaseProblems,
      });
    default:
      return backup(io, command);
  }
}
