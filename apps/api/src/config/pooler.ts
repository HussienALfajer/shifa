// PgBouncer's console, for the check at the start (ADR-0030, docs/process/edge.md). Required once
// deployed; in development the API may reach PostgreSQL directly, and nothing is checked. When it is
// set, every database address must go through that same PgBouncer: a check of one while the
// application uses another would prove nothing.
import type { PoolerCheck } from '@shifa/db';
import { ConfigError, isDeployed } from './env.ts';

const KEY = 'PGBOUNCER_STATS_URL';
const DATABASES = [
  'DATABASE_URL',
  'DATABASE_URL_AUTH',
  'DATABASE_URL_PLATFORM',
  'DATABASE_URL_PATIENT',
] as const;
const CONSOLE = '/pgbouncer';

/** `host:port` of a PostgreSQL address; undefined when a parameter could lead somewhere else. */
function placeOf(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (!/^postgres(?:ql)?:$/.test(url.protocol) || url.hostname === '') return undefined;
    if (['host', 'hostaddr', 'port'].some((name) => url.searchParams.has(name))) return undefined;
    return `${url.hostname.toLowerCase()}:${url.port === '' ? '5432' : url.port}`;
  } catch {
    return undefined;
  }
}

export function loadPoolerConfig(
  env: Readonly<Record<string, string | undefined>>,
): PoolerCheck | undefined {
  const consoleUrl = env[KEY] ?? '';
  if (consoleUrl === '' && !isDeployed(env)) return undefined;
  const place = placeOf(consoleUrl);
  if (place === undefined || new URL(consoleUrl).pathname !== CONSOLE) {
    throw new ConfigError(`missing or invalid configuration: ${KEY}`);
  }
  const elsewhere = DATABASES.filter((key) => placeOf(env[key] ?? '') !== place);
  if (elsewhere.length > 0) {
    throw new ConfigError(`not the PgBouncer of ${KEY}: ${elsewhere.join(', ')}`);
  }
  return { consoleUrl, databaseUrls: DATABASES.map((key) => env[key] ?? '') };
}
