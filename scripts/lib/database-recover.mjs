// `node scripts/database.mjs recover`: the database comes back from the repositories and takes the
// old one's place, on this computer or a new one (docs/process/production-database.md). The old
// database is stopped and kept in its own volume; nothing here deletes it.
//
// Until the restored server has promoted, a failure goes back to the old database. After that there
// are two histories in the archive, so it stays closed and says what to do instead.
import { compose, writeEnv } from './backup-env.mjs';
import {
  fillVolume,
  parseRestoreArgs,
  planRestore,
  restoreArgs,
  stamp,
  waitForPromotion,
} from './backup-restore.mjs';
import { backup } from './backup-stack.mjs';
import { VOLUME_LABEL } from './database-env.mjs';

const QUIET = { capture: true, captureErr: true };
const say = (io, line) => io.out(`recover: ${line}`);

const containerOf = async (io, service) =>
  (await io.run('docker', compose(io, 'ps', '-q', service), QUIET)).stdout.trim();

/**
 * @param steps the parts of lib/database.mjs this uses (passed in: that file imports this one)
 */
export async function recover(io, env, argv, steps) {
  const parsed = parseRestoreArgs(argv, io.stack.timeoutMinutes);
  if (parsed.error) {
    say(io, parsed.error);
    return 2;
  }
  const { options } = parsed;
  steps.prepareState(io);
  const built = await io.run('docker', compose(io, 'build', '-q', 'postgres'), QUIET);
  const network = await io.run('docker', ['network', 'inspect', io.stack.network], QUIET);
  // On a new computer there is no network yet: `create` makes it, and starts nothing.
  const ready =
    network.code === 0 ||
    (await io.run('docker', ['network', 'create', ...networkLabels(io), io.stack.network], QUIET))
      .code === 0;
  if (built.code !== 0 || !ready) {
    say(io, 'Docker could not make the image or the network');
    return 1;
  }
  const plan = await planRestore(io, env, options);
  if (plan.code !== 0) {
    say(io, plan.line);
    return plan.code;
  }
  const to = options.targetTime ?? 'the newest change in the repositories';
  if (!options.yes) {
    say(io, `would replace the database with its state at ${to}`);
    say(io, `possible: ${plan.range.from.toISOString()} … ${plan.range.to.toISOString()}`);
    say(io, 'every change after that moment is gone from the new database; look first with');
    say(io, '`restore`, then run this again with --yes. The old database is kept in its volume.');
    return 1;
  }

  const started = io.now();
  const old = env.DATABASE_VOLUME;
  const name = `shifa-database-${stamp(started)}`;
  const wasRunning = (await containerOf(io, 'postgres')) !== '';
  // The API first, so that nothing is written that the last segment would miss.
  const stopped =
    (await io.run('docker', compose(io, 'stop', 'pgbouncer'), QUIET)).code === 0 &&
    (await io.run('docker', compose(io, 'stop', 'postgres'), QUIET)).code === 0;
  if (!stopped) {
    say(io, 'the old database could not be stopped; nothing was changed');
    return 1;
  }
  say(io, `the old database is stopped; restoring ${to}`);

  const goBack = async (line) => {
    say(io, line);
    await io.run('docker', compose(io, 'stop', 'postgres'), QUIET);
    writeEnv(io, { ...env, DATABASE_VOLUME: old });
    if (!wasRunning) return 1;
    const again = await io.run('docker', compose(io, 'up', '-d', '--wait'), QUIET);
    say(io, again.code === 0 ? 'the old database runs again' : 'the old database did not start');
    return 1;
  };
  const args = restoreArgs(plan.target, { primary: true, timeline: options.timeline });
  const filled = await fillVolume(io, env, name, args, VOLUME_LABEL);
  if (filled.code !== 0) return goBack(filled.line);
  say(io, `backup ${filled.label} from repository ${filled.repo ?? '?'}; replaying the changes`);

  const next = { ...env, DATABASE_VOLUME: name };
  writeEnv(io, next);
  const run = await io.run('docker', compose(io, 'up', '-d', '--no-deps', 'postgres'), QUIET);
  const container = await containerOf(io, 'postgres');
  const restart = (policy) => io.run('docker', ['update', `--restart=${policy}`, container], QUIET);
  // A recovery that stops is a failure to report, not a server to start again and again.
  await restart('no');
  const failure =
    run.code === 0
      ? await waitForPromotion(io, container, options.timeoutMinutes)
      : 'the restored PostgreSQL did not start';
  if (failure) return goBack(failure);
  await restart('unless-stopped');

  // The passwords of this .env, which may be newer than the backup, then a look at the result.
  const problems = (await steps.applyRoles(io, next))
    ? await steps.databaseProblems(io)
    : undefined;
  if (problems === undefined || problems.length > 0) {
    for (const problem of problems ?? ['the database did not answer']) say(io, problem);
    say(io, 'restored, but kept closed: PgBouncer is not started. Put this right, then `up`.');
    say(io, `The old database is in the volume ${old}.`);
    return 1;
  }
  if (!(await steps.openPooler(io))) return 1;
  const minutes = Math.round((io.now().getTime() - started.getTime()) / 6000) / 10;
  say(io, `open again after ${minutes} min; restart the API now`);
  say(io, `The old database is in the volume ${old}; delete it when you are sure.`);
  // The new history needs a backup of its own, in both places.
  const kept = (await steps.createStanza(io)) && (await backup(io, 'full')) === 0;
  if (!kept) say(io, 'the first full backup is missing: run `full` until it passes');
  return kept ? 0 : 1;
}

/** So compose takes the network as its own when it starts the services. */
const networkLabels = (io) => [
  '--label',
  `com.docker.compose.project=${io.stack.project}`,
  '--label',
  'com.docker.compose.network=offsite',
];
