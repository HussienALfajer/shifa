// PgBouncer in front of the harness PostgreSQL (0.3-S2a, spec 0.3-S2 criterion 1). Transaction
// mode with a server pool small enough that server connections are reused all the time. Config
// and userlist are built here per run and copied into the container: nothing is written to disk
// on the host, and nothing here is logged.
import { GenericContainer, type StartedTestContainer, Wait } from 'testcontainers';
import { type HarnessInfo, POOLER_STATS_USER } from './context.ts';
import type { ContainerAddress } from './guard.ts';
import { PGBOUNCER_IMAGE } from './image.ts';

/** Network alias of the PostgreSQL container; PgBouncer reaches it on its internal port. */
export const POSTGRES_ALIAS = 'shifa-postgres';
/** Clone with a server pool of exactly 1, so tests can force reuse of one server connection. */
export const POOLING_DATABASE = 'shifa_test_9994';

const LISTEN_PORT = 6432;
const CONFIG_DIR = '/etc/pgbouncer';
const INI = `${CONFIG_DIR}/pgbouncer.ini`;
const USERLIST = `${CONFIG_DIR}/userlist.txt`;

const RESET_ALWAYS = `server_reset_query = DISCARD ALL
server_reset_query_always = 1
`;

export interface PoolerOptions {
  /**
   * `server_reset_query_always = 1`: run `DISCARD ALL` after every transaction even in
   * transaction mode (0.3-S2b measures whether production needs it). Off by default.
   */
  resetAlways?: boolean;
  /**
   * Extra `[user, password]` userlist entries, for a script that creates the matching role in
   * its own throw-away container (the RLS bench's BYPASSRLS role, 0.3-S2c). Never a harness role.
   */
  extraUsers?: readonly (readonly [user: string, secret: string])[];
  /**
   * What a wrong deployment would say, for the start-up check and the reload tests (their own
   * PgBouncer only): settings written after the right ones, the end of the pooling database's entry
   * and of the entry of every other (` user=…`, ` pool_mode=…`), and what is said of one user.
   */
  wrong?: {
    settings?: Readonly<Record<string, string>>;
    entry?: string;
    others?: string;
    users?: string;
  };
}

/**
 * pgbouncer.ini for the harness. Without `resetAlways`, `server_reset_query` stays at its default
 * (`DISCARD ALL`), unused in transaction mode.
 */
export function pgbouncerIni({ resetAlways = false, wrong = {} }: PoolerOptions = {}): string {
  const server = `host=${POSTGRES_ALIAS} port=5432`;
  return `[databases]
${POOLING_DATABASE} = ${server} dbname=${POOLING_DATABASE} pool_size=1${wrong.entry ?? ''}
* = ${server}${wrong.others ?? ''}

[users]
${wrong.users ?? ''}

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = ${String(LISTEN_PORT)}
unix_socket_dir =
auth_type = scram-sha-256
auth_file = ${USERLIST}
stats_users = ${POOLER_STATS_USER}
max_client_conn = 1000
pool_mode = transaction
default_pool_size = 2
min_pool_size = 0
reserve_pool_size = 0
max_prepared_statements = 200
${resetAlways ? RESET_ALWAYS : ''}${Object.entries(wrong.settings ?? {})
  .map(([key, value]) => `${key} = ${value}\n`)
  .join('')}`;
}

/** `"user" "secret"` lines; every value is checked so none can break out of its quotes. */
export function pgbouncerUserlist(
  entries: readonly (readonly [user: string, secret: string])[],
): string {
  return entries
    .map(([user, secret]) => {
      if (!/^[a-z_]+$/.test(user) || /["\s]/.test(secret) || secret === '') {
        throw new Error('refusing a userlist entry with an unexpected user or secret');
      }
      return `"${user}" "${secret}"\n`;
    })
    .join('');
}

export interface StartedPooler {
  address: ContainerAddress;
  /** Writes the config anew and has the running PgBouncer read it, as an operator's reload does. */
  reload(options: PoolerOptions): Promise<void>;
  stop(): Promise<void>;
}

/**
 * Starts PgBouncer on the containers' own network once roles exist; the caller stores the address
 * in `info.pooler` (or `info.resetPooler` for the `resetAlways` variant).
 */
export async function startPooler(
  info: HarnessInfo,
  options: PoolerOptions = {},
): Promise<StartedPooler> {
  if (info.network === undefined) throw new Error('the harness containers have not started');
  // The random per-run passwords, not PostgreSQL's SCRAM secrets: applyRolesSql() re-sets the
  // passwords, which re-salts the stored secret, and a copied secret would then stop matching.
  // PgBouncer runs SCRAM with the client and, separately, with PostgreSQL. The owner is listed
  // only so that tests can prove createDb() refuses it behind the pooler.
  const reserved = new Set([
    'postgres',
    'shifa_app',
    'shifa_auth',
    'shifa_platform',
    'shifa_patient',
    'shifa_owner',
    POOLER_STATS_USER,
  ]);
  if ((options.extraUsers ?? []).some(([user]) => reserved.has(user))) {
    throw new Error('extraUsers must not redefine a harness role');
  }
  const userlist = pgbouncerUserlist([
    ['shifa_app', info.appPassword],
    ['shifa_auth', info.authPassword],
    ['shifa_platform', info.platformPassword],
    ['shifa_patient', info.patientPassword],
    ['shifa_owner', info.ownerPassword],
    [POOLER_STATS_USER, info.poolerStatsPassword],
    ...(options.extraUsers ?? []),
  ]);
  const container: StartedTestContainer = await new GenericContainer(PGBOUNCER_IMAGE)
    .withNetworkMode(info.network)
    // Only the binary is used: no entrypoint script, no image-specific environment variables.
    .withEntrypoint(['pgbouncer'])
    .withCommand([INI])
    .withCopyContentToContainer([
      { content: pgbouncerIni(options), target: INI, mode: 0o644 },
      // Readable by the image's unprivileged user; the container is throw-away and private.
      { content: userlist, target: USERLIST, mode: 0o644 },
    ])
    .withExposedPorts(LISTEN_PORT)
    .withWaitStrategy(Wait.forLogMessage(/process up/))
    .start();
  return {
    address: { host: container.getHost(), port: container.getMappedPort(LISTEN_PORT) },
    reload: async (next) => {
      await container.copyContentToContainer([
        { content: pgbouncerIni(next), target: INI, mode: 0o644 },
      ]);
      await container.exec(['kill', '-HUP', '1']);
    },
    stop: async () => {
      await container.stop();
    },
  };
}
