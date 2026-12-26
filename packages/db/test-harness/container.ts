// @shifa/db/harness: the throw-away PostgreSQL container with roles applied and migrations in
// `shifa_template`, and PgBouncer in front of it on a private network (0.3-S2a). Used by
// Vitest's globalSetup and by scripts outside Vitest (API boot check, obs smoke). No vitest import
// here, so it runs under plain Node (type stripping).
import { randomBytes } from 'node:crypto';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Network, type StartedNetwork } from 'testcontainers';
import { migrate } from '../src/migrate.ts';
import {
  applyRoles,
  cloneTemplate,
  type HarnessInfo,
  type HarnessRole,
  poolerStatsUrl,
  urlFor,
  urlForLogin,
  type Via,
  withPool,
} from './context.ts';
import { explainStartFailure } from './docker.ts';
import { POSTGRES_IMAGE, RYUK_IMAGE } from './image.ts';
import { POOLING_DATABASE, POSTGRES_ALIAS, startPooler } from './pgbouncer.ts';

export { acquireAllDbTestSlots, acquireDbTestLock } from './guard.ts';
export { POOLING_DATABASE } from './pgbouncer.ts';
export type { HarnessInfo, HarnessRole, Via };

/** The migrated database every harness user starts from. */
export const TEMPLATE_DATABASE = 'shifa_template';

const secret = () => randomBytes(16).toString('hex');

async function startContainer(
  network: StartedNetwork,
  superuserPassword: string,
): Promise<StartedPostgreSqlContainer> {
  try {
    return await new PostgreSqlContainer(POSTGRES_IMAGE)
      .withNetwork(network)
      .withNetworkAliases(POSTGRES_ALIAS)
      .withUsername('postgres')
      .withPassword(superuserPassword)
      .withDatabase('postgres')
      // Throw-away data: skip durability for speed.
      .withTmpFs({ '/var/lib/postgresql': 'rw' })
      // Connections: each Vitest worker (one per core less one) opens several pools, and the default
      // 100 ran out on a 32-core machine (SQLSTATE 53300).
      .withCommand([
        ...['postgres', '-c', 'fsync=off', '-c', 'synchronous_commit=off'],
        ...['-c', 'max_connections=500'],
      ])
      .start();
  } catch (err) {
    throw explainStartFailure(err);
  }
}

export interface HarnessContainer {
  info: HarnessInfo;
  /** Guarded URL of a harness role (throws for anything outside these containers). */
  url(role: HarnessRole, database?: string, options?: { via?: Via }): string;
  /** Guarded URL for one of `poolerUsers` (the caller creates that role in the container). */
  loginUrl(
    login: { user: string; password: string },
    database: string,
    options?: { via?: Via },
  ): string;
  /** Guarded URL of a PgBouncer's read-only console (SHOW only); the shared one by default. */
  poolerConsoleUrl(via?: Exclude<Via, 'direct'>): string;
  stop(): Promise<void>;
}

export interface HarnessOptions {
  /**
   * Extra `[user, password]` entries for the shared PgBouncer's userlist (scripts only, e.g. the
   * RLS bench's BYPASSRLS role, which exists only in that run's container). Fixed at start.
   */
  poolerUsers?: readonly (readonly [user: string, secret: string])[];
}

/**
 * Starts the pinned PostgreSQL image, applies roles.sql and test logins (random passwords),
 * creates `shifa_template` and migrates it as the owner, then starts PgBouncer in front of it.
 * The caller holds a DB test slot (acquireDbTestLock).
 */
export async function startHarnessContainer(
  options: HarnessOptions = {},
): Promise<HarnessContainer> {
  process.env['RYUK_CONTAINER_IMAGE'] ??= RYUK_IMAGE;
  const network = await new Network().start().catch((err: unknown) => {
    throw explainStartFailure(err);
  });
  // Stopped in reverse order: PgBouncer, PostgreSQL, then the network.
  const stops: (() => Promise<unknown>)[] = [() => network.stop()];
  const stopAll = async () => {
    for (const stop of stops.splice(0).reverse()) await stop().catch(() => undefined);
  };
  try {
    const superuserPassword = secret();
    const container = await startContainer(network, superuserPassword);
    stops.push(() => container.stop());
    const info: HarnessInfo = {
      host: container.getHost(),
      port: container.getPort(),
      network: network.getName(),
      superuserPassword,
      ownerPassword: secret(),
      appPassword: secret(),
      authPassword: secret(),
      platformPassword: secret(),
      patientPassword: secret(),
      poolerStatsPassword: secret(),
    };
    await applyRoles(info);
    await withPool(urlFor(info, 'superuser', 'postgres'), (pool) =>
      pool.query(`CREATE DATABASE ${TEMPLATE_DATABASE} OWNER shifa_owner`),
    );
    await migrate(urlFor(info, 'owner', TEMPLATE_DATABASE));
    // The pool-of-1 database exists before PgBouncer routes to it. Shared by every file that
    // uses it and never truncated by setup.ts: those tests clean up after themselves.
    // With the idle limit a deployment sets on its database (ADR-0030), for the API's boot check.
    await withPool(urlFor(info, 'superuser', 'postgres'), async (pool) => {
      await cloneTemplate(pool, POOLING_DATABASE);
      await pool.query(
        `ALTER DATABASE ${POOLING_DATABASE} SET idle_in_transaction_session_timeout = '30s'`,
      );
    });
    // The shared pooler, and a variant with `server_reset_query_always = 1` that only the
    // session-leftover tests use (0.3-S2b). Both are started before either address is published.
    const [pooler, resetPooler] = await Promise.allSettled([
      startPooler(info, { extraUsers: options.poolerUsers ?? [] }),
      startPooler(info, { resetAlways: true }),
    ]);
    for (const started of [pooler, resetPooler]) {
      if (started.status === 'fulfilled') stops.push(() => started.value.stop());
    }
    if (pooler.status === 'rejected') throw pooler.reason;
    if (resetPooler.status === 'rejected') throw resetPooler.reason;
    info.pooler = pooler.value.address;
    info.resetPooler = resetPooler.value.address;
    return {
      info,
      url: (role, database = TEMPLATE_DATABASE, via) => urlFor(info, role, database, via),
      loginUrl: (login, database, via) => urlForLogin(info, login, database, via),
      poolerConsoleUrl: (via) => poolerStatsUrl(info, via),
      stop: stopAll,
    };
  } catch (err) {
    await stopAll();
    throw err;
  }
}
