// Connection info shared by globalSetup (main process) and the workers (via Vitest provide).
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { ROLES_SQL } from '../src/migrate.ts';
import { assertTestTarget, type ContainerAddress, type HarnessAddress } from './guard.ts';

/** `pooler` (PgBouncer in front of PostgreSQL, 0.3-S2a) is set once PgBouncer has started. */
export interface HarnessInfo extends HarnessAddress {
  /** Name of the private Docker network of these containers, once they run. */
  network?: string;
  superuserPassword: string;
  ownerPassword: string;
  appPassword: string;
  authPassword: string;
  platformPassword: string;
  patientPassword: string;
  /** PgBouncer-only read-only console login (`stats_users`: SHOW only); not a PostgreSQL role. */
  poolerStatsPassword: string;
}

/** PgBouncer `stats_users` login; exists only in the generated userlist. */
export const POOLER_STATS_USER = 'shifa_pooler_stats';

/**
 * How a URL reaches PostgreSQL: straight to the container, through the shared PgBouncer, or
 * through the `server_reset_query_always = 1` PgBouncer (0.3-S2b).
 */
export type Via = 'direct' | 'pooler' | 'reset-pooler';

declare module 'vitest' {
  export interface ProvidedContext {
    shifaDb: HarnessInfo;
  }
}

export type HarnessRole = 'superuser' | 'owner' | 'app' | 'auth' | 'platform' | 'patient';

const USERS: Record<HarnessRole, string> = {
  superuser: 'postgres',
  owner: 'shifa_owner',
  app: 'shifa_app',
  auth: 'shifa_auth',
  platform: 'shifa_platform',
  patient: 'shifa_patient',
};

const passwordOf = (info: HarnessInfo, role: HarnessRole): string =>
  ({
    superuser: info.superuserPassword,
    owner: info.ownerPassword,
    app: info.appPassword,
    auth: info.authPassword,
    platform: info.platformPassword,
    patient: info.patientPassword,
  })[role];

function guardedUrl(
  info: HarnessInfo,
  address: ContainerAddress,
  user: string,
  password: string,
  database: string,
): string {
  const url = `postgres://${user}:${encodeURIComponent(password)}@${address.host}:${String(address.port)}/${encodeURIComponent(database)}`;
  assertTestTarget(url, info);
  return url;
}

/** Builds a guarded URL; throws UnsafeDatabaseError for anything outside the containers. */
export function urlFor(
  info: HarnessInfo,
  role: HarnessRole,
  database: string,
  { via = 'direct' }: { via?: Via } = {},
): string {
  const address = via === 'direct' ? info : pooler(info, via);
  return guardedUrl(info, address, USERS[role], passwordOf(info, role), database);
}

/**
 * Guarded URL for a login that is not a harness role (the RLS bench's own role, 0.3-S2c): the
 * caller created it in the container and, for `via` a pooler, listed it in that PgBouncer.
 */
export function urlForLogin(
  info: HarnessInfo,
  login: { user: string; password: string },
  database: string,
  { via = 'direct' }: { via?: Via } = {},
): string {
  if (!/^[a-z_]+$/.test(login.user) || Object.values(USERS).includes(login.user)) {
    throw new Error('urlForLogin() is for logins outside the harness roles');
  }
  const address = via === 'direct' ? info : pooler(info, via);
  return guardedUrl(info, address, login.user, login.password, database);
}

/** Guarded URL of a PgBouncer console as the read-only stats user. */
export function poolerStatsUrl(info: HarnessInfo, via: Exclude<Via, 'direct'> = 'pooler'): string {
  return guardedUrl(
    info,
    pooler(info, via),
    POOLER_STATS_USER,
    info.poolerStatsPassword,
    'pgbouncer',
  );
}

function pooler(info: HarnessInfo, via: Exclude<Via, 'direct'>): ContainerAddress {
  const address = via === 'pooler' ? info.pooler : info.resetPooler;
  if (!address) throw new Error(`PgBouncer (${via}) has not been started by this harness`);
  return address;
}

/** Runs `fn` with a short-lived single connection. */
export async function withPool<T>(url: string, fn: (pool: Pool) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}

/** Clones `shifa_template` into `name` (a superuser pool on `postgres`). */
export async function cloneTemplate(pool: Pool, name: string): Promise<void> {
  if (!/^shifa_test_\d+$/.test(name)) throw new Error(`refusing to clone into "${name}"`);
  await pool.query(`CREATE DATABASE ${name} TEMPLATE shifa_template OWNER shifa_owner`);
  // A clone does not inherit the template's database ACL; repeat the baseline's revoke.
  await pool.query(`REVOKE TEMPORARY ON DATABASE ${name} FROM PUBLIC`);
}

/** sql/roles.sql, then test-only logins (passwords are random hex, generated per run). */
export async function applyRoles(info: HarnessInfo): Promise<void> {
  const logins = ['owner', 'app', 'auth', 'platform', 'patient'] as const;
  for (const role of logins) {
    if (!/^[0-9a-f]{32}$/.test(passwordOf(info, role))) {
      throw new Error('harness passwords must be 32 hex chars');
    }
  }
  await withPool(urlFor(info, 'superuser', 'postgres'), async (pool) => {
    await pool.query(readFileSync(ROLES_SQL, 'utf8'));
    await pool.query(`ALTER ROLE shifa_owner LOGIN PASSWORD '${info.ownerPassword}'`);
    for (const role of ['app', 'auth', 'platform', 'patient'] as const) {
      await pool.query(`ALTER ROLE ${USERS[role]} PASSWORD '${passwordOf(info, role)}'`);
    }
  });
}
