// `node scripts/database.mjs rehearse`: a deployment's database from nothing to a lost computer and
// back, with synthetic rows, on containers, volumes and an .env of its own. It runs the commands an
// operator runs and stops at the first that does not do what docs/process/production-database.md says.
import { join } from 'node:path';
import { compose, pgbackrest, readEnv, writeEnv } from './backup-env.mjs';
import { bootstrapGarage, readCa } from './backup-stack.mjs';
import { databaseCommand, prepareState, runSql } from './database.mjs';
import { apiEnv, DATABASE, deploymentStack, inState, LOGINS, STATS } from './database-env.mjs';

const PROJECT = 'shifa-database-rehearsal';
const QUIET = { capture: true, captureErr: true };
const REPOS = [
  { n: 1, tls: 'near', garage: 'near-garage' },
  { n: 2, tls: 'far', garage: 'far-garage' },
];

class Failed extends Error {}

export async function rehearse(io, argv) {
  if (argv.some((arg) => arg !== '--keep')) {
    io.out('usage: node scripts/database.mjs rehearse [--keep]');
    return 2;
  }
  const dir = join(io.root, '.verify', 'database-rehearsal');
  io.stack = deploymentStack({
    project: PROJECT,
    envPath: join('.verify', 'database-rehearsal', '.env'),
    stateDir: join(dir, 'state'),
    composeFiles: [join('infra', 'database', 'rehearsal', 'compose.yml')],
  });
  const started = io.now().getTime();
  const took = () => `${Math.round((io.now().getTime() - started) / 1000)} s`;
  try {
    await clean(io, dir);
    await scenes(io, (line) => io.out(`\n== ${line} (${took()})`));
    io.out(`\nrehearsal: passed in ${took()}`);
    return 0;
  } catch (err) {
    if (!(err instanceof Failed)) throw err;
    io.out(`\nrehearsal: FAILED: ${err.message}`);
    return 1;
  } finally {
    if (!argv.includes('--keep')) await clean(io, dir);
  }
}

/** Containers, networks and labelled volumes of the rehearsal's own project, and its folder. */
async function clean(io, dir) {
  const env = readEnv(io);
  if (env) {
    const down = ['down', '-v', '--timeout', '1', '--remove-orphans'];
    await io.run('docker', compose(io, ...down), QUIET);
    for (const volume of (env.REHEARSAL_VOLUMES ?? '').split(',').filter(Boolean)) {
      await io.run('docker', ['volume', 'rm', '-f', volume], QUIET);
    }
  }
  io.removeDir(dir);
}

/** One operator's command; `expected` is its exit code, `says` a text it must print. */
async function command(io, argv, { expected = 0, says } = {}) {
  const lines = [];
  const code = await databaseCommand(argv, {
    ...io,
    out: (line) => {
      lines.push(line);
      io.out(line);
    },
  });
  // Every volume a command names is this rehearsal's, and is removed at the end.
  const env = readEnv(io);
  const known = new Set((env.REHEARSAL_VOLUMES ?? '').split(',').filter(Boolean));
  if (!known.has(env.DATABASE_VOLUME)) {
    writeEnv(io, { ...env, REHEARSAL_VOLUMES: [...known, env.DATABASE_VOLUME].join(',') });
  }
  const what = argv.join(' ');
  if (code !== expected) throw new Failed(`\`${what}\` ended with ${code}, not ${expected}`);
  if (says && !lines.some((line) => line.includes(says))) {
    throw new Failed(`\`${what}\` did not say "${says}"`);
  }
}

async function sql(io, text, database = DATABASE) {
  const result = await runSql(io, text, database);
  if (result.code !== 0) throw new Failed(`SQL refused: ${result.stderr.trim().split('\n')[0]}`);
  return result.stdout.trim();
}

const write = (io, batch, count) =>
  sql(
    io,
    `insert into rehearsal.rows select gen_random_uuid(), '${batch}', md5(n::text) from generate_series(1, ${count}) n;`,
  );
const DIGEST =
  "select count(*) || ' ' || coalesce(md5(string_agg(id::text || batch || payload, ',' order by id)), '-') from rehearsal.rows;";

/** Ends the segment and waits until the server knows it is in every repository. */
async function archived(io) {
  const segment = await sql(io, 'select pg_walfile_name(pg_switch_wal());');
  const query = `select coalesce(last_archived_wal >= '${segment}', false) from pg_stat_archiver;`;
  for (let i = 0; i < 90; i += 1) {
    if ((await sql(io, query)) === 't') return;
    await io.sleep(1000);
  }
  throw new Failed('WAL did not reach both repositories within 90 s');
}

/** The newest segment in the archive of one repository. */
async function newestIn(io, repo) {
  const args = pgbackrest(io, `--repo=${repo}`, 'info', '--output=json');
  const { stdout } = await io.run('docker', args, QUIET);
  const maxima = JSON.parse(stdout)[0]?.archive?.map((a) => a.max) ?? [];
  return maxima.filter(Boolean).sort().at(-1) ?? '';
}

const stop = (io, ...services) => io.run('docker', compose(io, 'stop', ...services), QUIET);
const start = (io, ...services) =>
  io.run('docker', compose(io, 'up', '-d', '--wait', '--no-deps', ...services), QUIET);

async function repositories(io) {
  await databaseCommand(['init'], { ...io, out: () => undefined });
  let env = {
    ...readEnv(io),
    DATABASE_STATE_DIR: io.stack.stateDir,
    REHEARSAL_RPC_SECRET: io.randomBytes(32).toString('hex'),
    REHEARSAL_ADMIN_TOKEN: io.randomBytes(32).toString('hex'),
  };
  for (const { n, tls } of REPOS) {
    env[`PGBACKREST_REPO${n}_S3_ENDPOINT`] = tls;
    env[`PGBACKREST_REPO${n}_S3_BUCKET`] = 'shifa-backup';
    env[`PGBACKREST_REPO${n}_S3_REGION`] = 'garage';
    env[`PGBACKREST_REPO${n}_S3_KEY`] = 'unused';
    env[`PGBACKREST_REPO${n}_S3_KEY_SECRET`] = 'unused';
    env[`PGBACKREST_REPO${n}_STORAGE_CA_FILE`] = `/etc/pgbackrest/ca/${tls}.crt`;
  }
  env.REHEARSAL_VOLUMES = env.DATABASE_VOLUME;
  writeEnv(io, env);
  prepareState(io);
  const services = REPOS.flatMap(({ tls, garage }) => [tls, garage]);
  if ((await start(io, ...services)).code !== 0) throw new Failed('the two Garages did not start');
  for (const { n, tls, garage } of REPOS) {
    const key = await bootstrapGarage(io, env, garage);
    const ca = await readCa(io, tls);
    if (!key || !ca) throw new Failed(`${garage} could not be set up`);
    env = {
      ...env,
      [`PGBACKREST_REPO${n}_S3_KEY`]: key.id,
      [`PGBACKREST_REPO${n}_S3_KEY_SECRET`]: key.secret,
    };
    io.writeFile(inState(io, join('ca', `${tls}.crt`)), ca, 0o644);
  }
  writeEnv(io, env);
}

/** The API's own start-up check of PgBouncer and one transaction of each role, on api.env. */
async function asTheApi(io) {
  const id = (await io.run('docker', compose(io, 'ps', '-q', 'pgbouncer'), QUIET)).stdout.trim();
  const format = `{{(index .NetworkSettings.Networks "${PROJECT}_clients").IPAddress}}`;
  const address = (await io.run('docker', ['inspect', '-f', format, id], QUIET)).stdout.trim();
  const lines = apiEnv(readEnv(io)).replaceAll('@pgbouncer:', `@${address}:`).split('\n');
  const env = Object.fromEntries(
    [...LOGINS, STATS].map(({ api }) => [
      api,
      lines.find((line) => line.startsWith(`${api}=`)).slice(api.length + 1),
    ]),
  );
  const script = join('packages', 'db', 'scripts', 'rehearsal-client.ts');
  if ((await io.run('node', [script], { env })).code !== 0) {
    throw new Failed('the API could not work with this database');
  }
}

async function scenes(io, scene) {
  scene('two repositories, a new database');
  await repositories(io);
  await command(io, ['up']);
  await command(io, ['migrate']);
  await command(io, ['check'], { expected: 1, says: 'repository 2: no backup' });
  await command(io, ['full']);
  await command(io, ['check'], { says: 'check: ok' });
  await asTheApi(io);
  await sql(
    io,
    'create schema rehearsal; create table rehearsal.rows (id uuid primary key, batch text not null, payload text not null);',
  );
  await write(io, 'first', 500);
  await archived(io);

  scene('a role given too much is found, and put right');
  await sql(
    io,
    `grant temporary on database ${DATABASE} to public; alter role shifa_app bypassrls;`,
  );
  await command(io, ['check'], { expected: 1, says: 'role shifa_app may use TEMPORARY' });
  await command(io, ['roles']);
  await command(io, ['check'], { says: 'roles and settings: ok' });

  scene('the off-site repository is away: the near one still gets everything');
  await stop(io, 'far');
  const before = await newestIn(io, 1);
  for (let i = 0; i < 4; i += 1) {
    await write(io, `away-${i}`, 50);
    await sql(io, 'select pg_switch_wal();');
  }
  const wanted = await sql(io, "select pg_walfile_name(pg_current_wal_lsn() - '16MB'::numeric);");
  let near = before;
  for (let i = 0; i < 90 && near < wanted; i += 1) {
    await io.sleep(1000);
    near = await newestIn(io, 1);
  }
  if (near < wanted) throw new Failed(`the near repository stopped at ${near}, before ${wanted}`);
  await command(io, ['check'], { expected: 1, says: 'repository 2:' });
  await start(io, 'far');
  await archived(io);
  await command(io, ['diff']);
  await command(io, ['check'], { says: 'check: ok' });

  scene('the computer and the near repository are lost');
  await write(io, 'last', 100);
  await archived(io);
  const lost = await sql(io, DIGEST);
  await io.run('docker', compose(io, 'rm', '-sfv', 'postgres', 'pgbouncer'), QUIET);
  const gone = readEnv(io);
  await io.run('docker', ['volume', 'rm', gone.DATABASE_VOLUME], QUIET);
  io.removeFile(inState(io, 'userlist.txt'));
  io.removeFile(inState(io, 'api.env'));
  // What a hurried operator does first must not write over the backups.
  await command(io, ['up'], { expected: 1, says: 'the backups of another database' });
  await stop(io, 'near');
  await command(io, ['recover'], { expected: 1, says: 'with --yes' });
  await command(io, ['recover', '--yes'], { expected: 1, says: 'open again after' });
  if ((await sql(io, DIGEST)) !== lost) throw new Failed('rows differ after the recovery');
  await asTheApi(io);
  await start(io, 'near');
  await archived(io);
  await command(io, ['full']);
  await command(io, ['check'], { says: 'check: ok' });

  scene('rows are deleted by mistake: back to the moment before');
  await archived(io);
  const right = await sql(io, DIGEST);
  await io.sleep(2000);
  const time = await sql(
    io,
    `select to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');`,
  );
  await io.sleep(1000);
  await sql(io, 'delete from rehearsal.rows;');
  await archived(io);
  const mistaken = readEnv(io).DATABASE_VOLUME;
  await command(io, ['recover', '--target-time', time, '--yes'], { says: 'open again after' });
  if ((await sql(io, DIGEST)) !== right) throw new Failed('rows differ after going back');
  if ((await io.run('docker', ['volume', 'inspect', mistaken], QUIET)).code !== 0) {
    throw new Failed('the old database was not kept');
  }
  await asTheApi(io);
  await command(io, ['check'], { says: 'check: ok' });

  scene('a recovery that cannot finish goes back to the old database');
  const kept = readEnv(io).DATABASE_VOLUME;
  await command(io, ['recover', '--target-timeline', '99', '--yes'], {
    expected: 1,
    says: 'the old database runs again',
  });
  if (readEnv(io).DATABASE_VOLUME !== kept) throw new Failed('the .env names another volume');
  if ((await sql(io, DIGEST)) !== right) throw new Failed('rows differ in the old database');
  await command(io, ['check'], { says: 'check: ok' });

  scene('nothing secret or personal was written to a log');
  const logs = await io.run('docker', compose(io, 'logs', '--no-color'), QUIET);
  const text = `${logs.stdout}${logs.stderr}`;
  for (const [key, value] of Object.entries(readEnv(io))) {
    if (/PASS|SECRET|TOKEN/.test(key) && text.includes(value))
      throw new Failed(`${key} is in a log`);
  }
  if (/STATEMENT:|SCRAM-SHA-256\$/.test(text)) throw new Failed('a statement is in a log');
}
