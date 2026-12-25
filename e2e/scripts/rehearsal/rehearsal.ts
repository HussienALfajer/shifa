// The failure rehearsal (docs/process/failure-rehearsal.md): the built API on a throw-away
// PostgreSQL, ten clinics of synthetic people, and one failure at a time under steady load. Each
// scenario checks the invariants (docs/architecture/invariants.md) and the time limits (OD-242,
// OD-243), prints what it measured, and fails the run when one breaks. Local only: it starts its
// own containers and touches no other database.
//   node e2e/scripts/rehearsal/rehearsal.ts <scenario> [<scenario> …]
import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { acquireDbTestLock, startHarnessContainer } from '@shifa/db/harness';
import pg from 'pg';
import {
  freePort,
  MAIN,
  type Running,
  setIdentityEnv,
  startApi,
  waitReady,
} from '../../../apps/api/scripts/api-process.ts';
import { BROWSER_LIMIT_MS, between, type Hit, Load, ok, sleep, summary } from './load.ts';
import { buildWorld } from './world.ts';

const CLINICS = 10;
const DEVICES_PER_CLINIC = 80;
const CLINIC_WEB_URL = 'http://localhost:5173';
/** After the cause is gone, everything answers again within this long. */
const RECOVERY_MS = 5_000;
/** Rows one read may touch in the rehearsal's clinics (20 booked today): far above what it needs. */
const MAX_ROWS = 2_000;

const say = (line: string) =>
  process.stdout.write(`${new Date().toISOString().slice(11, 19)} ${line}\n`);

interface Bench {
  load: Load;
  superuser: pg.Pool;
  setProxy: (mode: 'pass' | 'stall' | 'blackhole') => Promise<void>;
  /** Starts the API again; resolves with the milliseconds until it is ready. */
  restartApi: () => Promise<number>;
  killApi: () => void;
  /** What the API logged as errors since the last call: each kind once, with its count. */
  logged: () => string[];
}

type Scenario = (bench: Bench) => Promise<string[]>;

/** The checks every failure shares; an empty list is a pass. */
function broken(hits: readonly Hit[], recoveredFrom: number): string[] {
  const problems: string[] = [];
  const slowest = Math.max(...hits.map((hit) => hit.ms));
  if (slowest > BROWSER_LIMIT_MS) {
    problems.push(`an answer took ${String(Math.round(slowest))} ms, past the browser's limit`);
  }
  const wrong = hits.filter((hit) => !ok(hit) && hit.status !== 503);
  if (wrong.length > 0) problems.push(`${String(wrong.length)} answers were neither 2xx nor 503`);
  const late = between(hits, recoveredFrom, Number.POSITIVE_INFINITY).filter((hit) => !ok(hit));
  if (late.length > 0) {
    problems.push(`${String(late.length)} requests failed after the ${String(RECOVERY_MS)} ms`);
  }
  return problems;
}

function show(name: string, hits: readonly Hit[]): void {
  say(`${name}: ${JSON.stringify(summary(hits))}`);
}

async function rowsRead(superuser: pg.Pool): Promise<Map<string, number>> {
  await sleep(11_000); // PostgreSQL holds an idle connection's statistics up to 10 s
  const { rows } = await superuser.query<{ relname: string; n: string }>(
    'select relname, coalesce(seq_tup_read, 0) + coalesce(idx_tup_fetch, 0) as n from pg_stat_user_tables',
  );
  return new Map(rows.map((row) => [row.relname, Number(row.n)]));
}

const SCENARIOS: Readonly<Record<string, Scenario>> = {
  /** More and more requests a second, then the transactions and rows each read costs. */
  async load({ load, superuser }) {
    const hits: Hit[] = [];
    for (const rps of [20, 40, 80, 120]) {
      let active = 0;
      let samples = 0;
      const step = await load.run(rps, 7, async () => {
        for (let i = 0; i < 20; i += 1) {
          await sleep(300);
          const { rows } = await superuser.query<{ n: number }>(
            `select count(*)::int as n from pg_stat_activity where state = 'active' and usename like 'shifa\\_%'`,
          );
          active += rows[0]?.n ?? 0;
          samples += 1;
        }
      });
      show(`${String(rps)} requests a second`, step);
      say(`  queries running at once in the database: ${(active / samples).toFixed(1)}`);
      hits.push(...step);
      await sleep(1_000);
    }
    return broken(hits, 0);
  },

  /** The rows each read touches, table by table: a missing index or a wide join shows here. */
  async rows({ load, superuser }) {
    // PostgreSQL scans a table of a few pages whole whatever its indexes; with many people it
    // shows whether a read finds its rows by index.
    await superuser.query(
      `insert into "user" (name, email) select 'شخص تجريبي', 'rehearsal-' || n || '@example.invalid' from generate_series(1, 20000) as n`,
    );
    await superuser.query('vacuum analyze');
    const problems: string[] = [];
    let before = await rowsRead(superuser);
    for (const kind of ['board', 'chart', 'session'] as const) {
      for (let i = 0; i < 40; i += 1) await load.hit(load.device(i), kind, Date.now());
      const after = await rowsRead(superuser);
      const most = [...after]
        .map(([table, n]) => ({ table, rows: Math.round((n - (before.get(table) ?? 0)) / 40) }))
        .filter(({ rows }) => rows > 0)
        .sort((a, b) => b.rows - a.rows);
      before = after;
      say(`rows read per ${kind}: ${most.map((m) => `${m.table} ${String(m.rows)}`).join(', ')}`);
      const total = most.reduce((sum, m) => sum + m.rows, 0);
      if (total > MAX_ROWS) problems.push(`one ${kind} read ${String(total)} rows`);
    }
    return problems;
  },

  /** The power comes back: every device asks for three things at the same instant. */
  async reconnect({ load }) {
    const problems: string[] = [];
    for (const devices of [80, 800]) {
      const start = Date.now();
      const hits = await Promise.all(
        Array.from({ length: devices }, (_, i) => load.device(i * (800 / devices))).flatMap(
          (device) =>
            (['session', 'board', 'chart'] as const).map((kind) => load.hit(device, kind, start)),
        ),
      );
      show(`${String(devices)} devices at once`, hits);
      // 80 is the pilot and must hold; 800 is ten times it, past one API process: measured only.
      if (devices === 80) problems.push(...broken(hits, 0));
      await sleep(3_000);
    }
    return problems;
  },

  /** The database stops answering for 15 s with its connections open. */
  async stall({ load, setProxy }) {
    const live: Hit[] = [];
    const hits = await load.run(60, 35, async () => {
      const start = Date.now();
      await sleep(5_000);
      await setProxy('stall');
      for (let i = 0; i < 5; i += 1) {
        live.push(await load.hit(load.device(0), 'live', start));
        await sleep(3_000);
      }
      await setProxy('pass');
    });
    show('before', between(hits, 0, 5_000));
    show('stalled', between(hits, 5_000, 20_000));
    show('after', between(hits, 20_500 + RECOVERY_MS, 60_000));
    const problems = broken(hits, 20_500 + RECOVERY_MS);
    if (!live.every(ok)) problems.push('/health/live failed while the database was away');
    return problems;
  },

  /** A stuck lock on the patients for 15 s (a migration, a forgotten session). */
  async lock({ load, superuser }) {
    const client = await superuser.connect();
    const hits = await load
      .run(60, 35, async () => {
        await sleep(5_000);
        await client.query('begin');
        await client.query('lock table patient in access exclusive mode');
        await sleep(15_000);
        await client.query('rollback');
      })
      .finally(() => {
        client.release();
      });
    show('locked', between(hits, 5_000, 20_000));
    show(
      '  the session, which reads no patient',
      between(hits, 8_000, 20_000).filter((hit) => hit.kind === 'session'),
    );
    show('after', between(hits, 20_500 + RECOVERY_MS, 60_000));
    return broken(hits, 20_500 + RECOVERY_MS);
  },

  /** Every connection cut at once (a PostgreSQL restart). */
  async cut({ load, superuser }) {
    const hits = await load.run(80, 15, async () => {
      await sleep(5_000);
      await superuser.query(
        `select pg_terminate_backend(pid) from pg_stat_activity where usename like 'shifa\\_%'`,
      );
    });
    show('connections cut', hits);
    return broken(hits, 5_500 + RECOVERY_MS);
  },

  /** The open connections go silent for good (a firewall that forgot them); new ones work. */
  async blackhole({ load, setProxy }) {
    const hits = await load.run(40, 40, async () => {
      await sleep(5_000);
      await setProxy('blackhole');
    });
    show('first 15 s', between(hits, 5_000, 20_000));
    show('after', between(hits, 20_500 + RECOVERY_MS, 60_000));
    return broken(hits, 20_500 + RECOVERY_MS);
  },

  /** The API killed while patients are being saved: every one it answered 201 for is there. */
  async kill({ load, superuser, killApi, restartApi }) {
    const start = Date.now();
    const writes = Array.from({ length: 400 }, async (_, i) => {
      await sleep(i * 5);
      return load.write(load.device(i), start);
    });
    await sleep(1_200);
    killApi();
    const hits = await Promise.all(writes);
    show('writes', hits);
    say(`ready again after ${String(await restartApi())} ms`);
    const count = async (ids: readonly string[]) => {
      const { rows } = await superuser.query<{ n: number }>(
        'select count(*)::int as n from patient where id = any($1::uuid[])',
        [ids],
      );
      return rows[0]?.n ?? 0;
    };
    const kept = await count(load.acknowledged);
    const saved = await count(load.sent);
    say(
      `acknowledged ${String(load.acknowledged.length)}, found ${String(kept)}; saved without an answer ${String(saved - kept)}`,
    );
    const problems: string[] = [];
    if (load.acknowledged.length === 0) problems.push('nothing was acknowledged before the kill');
    if (!hits.some((hit) => hit.status === 0)) problems.push('the kill interrupted nothing');
    if (kept !== load.acknowledged.length) problems.push('an acknowledged write was lost');
    return problems;
  },
};

const stops: (() => unknown)[] = [];

async function start(): Promise<Bench> {
  if (!existsSync(MAIN)) throw new Error('apps/api/dist is missing: build first');
  stops.push(await acquireDbTestLock());
  const harness = await startHarnessContainer();
  stops.push(() => harness.stop());
  const database = new URL(harness.url('app'));
  const proxy = fork(fileURLToPath(new URL('./proxy.ts', import.meta.url)), [
    database.hostname,
    database.port,
  ]);
  stops.push(() => proxy.kill());
  const answer = () => new Promise<unknown>((resolve) => proxy.once('message', resolve));
  const { port: proxyPort } = (await answer()) as { port: number };
  const via = (role: 'app' | 'auth' | 'platform' | 'patient') => {
    const url = new URL(harness.url(role));
    url.hostname = '127.0.0.1';
    url.port = String(proxyPort);
    return url.toString();
  };
  const authSecret = randomBytes(36).toString('base64');
  setIdentityEnv({
    DATABASE_URL_AUTH: via('auth'),
    DATABASE_URL_PLATFORM: via('platform'),
    DATABASE_URL_PATIENT: via('patient'),
    BETTER_AUTH_SECRET: authSecret,
    AUTH_HMAC_KEY: randomBytes(36).toString('base64'),
  });
  const port = await freePort();
  const base = `http://127.0.0.1:${String(port)}`;
  let app: Running;
  const startOne = async () => {
    const began = Date.now();
    app = startApi(via('app'), port, { CLINIC_WEB_URL, LOG_LEVEL: 'error' });
    await waitReady(port, app);
    return Date.now() - began;
  };
  const killApi = () => {
    app.child.kill('SIGKILL');
  };
  let read = 0;
  const logged = () => {
    const output = app.output();
    const kinds = new Map<string, number>();
    for (const line of output.slice(read).split('\n')) {
      let entry: { msg?: string; err?: unknown };
      try {
        entry = JSON.parse(line) as typeof entry;
      } catch {
        continue;
      }
      // Synthetic data only: describeError() keeps the message of an error not from the database.
      const kind = `${entry.msg ?? ''} ${JSON.stringify(entry.err ?? {}).slice(0, 600)}`;
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    }
    read = output.length;
    return [...kinds].map(([kind, count]) => `${String(count)} × ${kind}`);
  };
  stops.push(killApi);
  await startOne();
  const superuser = new pg.Pool({ connectionString: harness.url('superuser'), max: 3 });
  superuser.on('error', () => undefined);
  stops.push(() => superuser.end());
  const devices = await buildWorld({
    base,
    urls: {
      auth: harness.url('auth'),
      platform: harness.url('platform'),
      clinicWebUrl: CLINIC_WEB_URL,
    },
    superuser,
    authSecret,
    clinics: CLINICS,
    devicesPerClinic: DEVICES_PER_CLINIC,
  });
  say(`${String(CLINICS)} clinics, ${String(devices.length)} device sessions`);
  const load = new Load(() => base, devices);
  await load.run(40, 3); // warm-up
  return {
    load,
    superuser,
    killApi,
    logged,
    restartApi: () => {
      read = 0;
      return startOne();
    },
    setProxy: async (mode) => {
      const done = answer();
      proxy.send(mode);
      await done;
    },
  };
}

const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !Object.hasOwn(SCENARIOS, name));
if (wanted.length === 0 || unknown.length > 0) {
  say(`name one or more of: ${Object.keys(SCENARIOS).join(', ')}`);
  process.exit(2);
}
try {
  const bench = await start();
  for (const name of wanted) {
    say(`--- ${name}`);
    const problems = (await SCENARIOS[name]?.(bench)) ?? [];
    say(problems.length === 0 ? `PASS ${name}` : `FAIL ${name}: ${problems.join('; ')}`);
    const errors = bench.logged();
    if (problems.length > 0) {
      process.exitCode = 1;
      for (const line of errors.slice(0, 8)) say(`  logged ${line}`);
    }
  }
} catch (err) {
  say(err instanceof Error ? (err.stack ?? err.message) : 'the rehearsal failed');
  process.exitCode = 1;
} finally {
  for (const stop of stops.reverse()) {
    await Promise.race([
      Promise.resolve()
        .then(stop)
        .catch(() => undefined),
      sleep(20_000),
    ]);
  }
}
process.exit();
