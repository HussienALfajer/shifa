// `pnpm backup:check` (spec 0.2-09c criterion 4): `pgbackrest check`, `pgbackrest info` and the
// archiver statistics. Exit 1 when archiving is broken, there is no backup, or the newest backup
// is older than the schedule allows. Prints the backup labels and the newest archived WAL only.
import { pgbackrest, psql, readEnv, readSchedule, stackOf } from './backup-env.mjs';
import { classifyFailure as classify } from './backup-faults.mjs';

/** The fault line without the restore wording (`check` restores nothing). */
const classifyFailure = (output, several = false) =>
  classify(output, several ? '' : undefined)?.replace(/^restore failed: /, '');

/** Newest archived WAL, its time and the last failure's time, as ISO UTC (seconds). */
export const ARCHIVER_QUERY =
  "select coalesce(last_archived_wal, ''), coalesce(to_char(last_archived_time at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"'), ''), " +
  "coalesce(to_char(last_failed_time at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"'), '') from pg_stat_archiver";

const iso = (seconds) => new Date(seconds * 1000).toISOString().replace('.000Z', 'Z');

/** Backups of the stanza from `pgbackrest info --output=json`, oldest first; of one repository. */
export function backupsOf(info, repo) {
  const stanza = Array.isArray(info) ? info[0] : undefined;
  return (stanza?.backup ?? [])
    .filter((b) => repo === undefined || b.database?.['repo-key'] === repo)
    .map((b) => ({
      type: b.type,
      label: b.label,
      start: b.timestamp?.start,
      stop: b.timestamp?.stop,
      size: b.info?.size,
    }))
    .filter((b) => typeof b.label === 'string' && Number.isFinite(b.stop))
    .sort((a, b) => a.stop - b.stop);
}

/** `last_archived_wal|last_archived_time|last_failed_time` → object, or undefined. */
export function parseArchiver(stdout) {
  const line =
    String(stdout ?? '')
      .trim()
      .split(/\r?\n/)[0] ?? '';
  const [wal, archived, failed] = line.split('|');
  if (!wal) return undefined;
  return { wal, archived: archived || undefined, failed: failed || undefined };
}

/** What one repository's own answer says is wrong, or undefined. Code 2, "no backup", is told apart. */
function repoProblem(stanza, repo) {
  const status = stanza?.repo?.find((r) => r.key === repo)?.status;
  if (!status) return 'repository missing from the answer';
  if (status.code === 0 || status.code === 2) return undefined;
  return classifyFailure(status.message ?? '', true) ?? 'repository status not ok';
}

/**
 * The verdict from collected facts (pure, for the tests). `check` is the result of
 * `pgbackrest check`; `info` the parsed JSON (or undefined); `archiver` from parseArchiver.
 * With several `repos` each must answer and have a fresh backup of its own: a fresh one in the
 * first says nothing of the copy that is needed when the first is lost.
 */
export function evaluateCheck({
  check,
  info,
  archiver,
  now,
  maxBackupAgeHours,
  repos = [1],
  fullCommand = 'pnpm backup:full',
}) {
  const lines = [];
  const failures = [];
  const several = repos.length > 1;
  if (check.code !== 0) {
    const reason = classifyFailure(check.output, several) ?? 'WAL archiving is broken';
    failures.push(`check failed: ${reason}`);
  }
  const stanza = Array.isArray(info) ? info[0] : undefined;
  if (!several && info !== undefined && ![0, 2].includes(stanza?.status?.code)) {
    // 2 is "no valid backups"; that case is reported below.
    const reason =
      classifyFailure(stanza?.repo?.[0]?.status?.message ?? '') ?? 'repository status not ok';
    failures.push(`check failed: ${reason}`);
  }
  if (several && info === undefined) failures.push('check failed: the repositories did not answer');
  if (archiver) {
    lines.push(`newest WAL ${archiver.wal} archived ${archiver.archived ?? 'at an unknown time'}`);
    if (archiver.failed && (!archiver.archived || archiver.failed > archiver.archived)) {
      failures.push(`check failed: WAL archiving has failed since ${archiver.failed}`);
    }
  } else {
    lines.push('newest WAL: none archived');
  }
  const listed = [];
  for (const repo of repos) {
    const named = several ? `repository ${repo}: ` : '';
    const problem = several && info !== undefined ? repoProblem(stanza, repo) : undefined;
    if (problem) {
      failures.push(`check failed: ${named}${problem}`);
      continue;
    }
    const backups = several ? backupsOf(info, repo) : backupsOf(info);
    for (const b of backups)
      listed.push(`${named}backup ${b.type} ${b.label} stopped ${iso(b.stop)}`);
    const newest = backups.at(-1);
    if (!newest) {
      failures.push(`check failed: ${named}no backup in the repository (run ${fullCommand})`);
      continue;
    }
    const ageHours = (now.getTime() / 1000 - newest.stop) / 3600;
    if (ageHours > maxBackupAgeHours) {
      failures.push(
        `check failed: ${named}newest backup is ${ageHours.toFixed(1)} h old (schedule allows ${maxBackupAgeHours} h)`,
      );
    }
  }
  const unique = [...new Set(failures)];
  return {
    code: unique.length > 0 ? 1 : 0,
    lines: [...listed, ...lines, ...(unique.length > 0 ? unique : ['check: ok'])],
  };
}

export async function check(io) {
  const { envPath, setUp, repos, fullCommand } = stackOf(io);
  if (readEnv(io) === undefined) {
    io.out(`backup: no ${envPath}; run ${setUp} first`);
    return 1;
  }
  const quiet = { capture: true, captureErr: true };
  const checked = await io.run('docker', pgbackrest(io, 'check'), quiet);
  const infoRun = await io.run('docker', pgbackrest(io, 'info', '--output=json'), quiet);
  let info;
  try {
    info = infoRun.code === 0 ? JSON.parse(infoRun.stdout) : undefined;
  } catch {
    info = undefined;
  }
  const archiverRun = await io.run('docker', psql(io, ARCHIVER_QUERY), quiet);
  const verdict = evaluateCheck({
    check: { code: checked.code, output: `${checked.stdout}\n${checked.stderr}` },
    info,
    archiver: archiverRun.code === 0 ? parseArchiver(archiverRun.stdout) : undefined,
    now: io.now(),
    maxBackupAgeHours: readSchedule(io).maxBackupAgeHours,
    repos,
    fullCommand,
  });
  for (const line of verdict.lines) io.out(line);
  return verdict.code;
}
