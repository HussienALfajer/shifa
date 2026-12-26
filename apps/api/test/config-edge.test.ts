// What stands around a deployed API (docs/process/edge.md, ADR-0030): the proxies it believes and
// the PgBouncer it checks. Optional in development, required once deployed; errors name keys only.
import { describe, expect, it } from 'vitest';
import { loadTrustedProxies } from '../src/config/edge.ts';
import { ConfigError, loadConfig } from '../src/config/env.ts';
import { loadPoolerConfig } from '../src/config/pooler.ts';

// A name nobody foresaw is a deployment too: the rules fail closed.
const DEPLOYED = ['staging', 'production', 'prod', ' Production ', 'live', 'pilot-1'];
const at = (user: string, place = 'pooler.internal:6432', database = 'shifa') =>
  `postgres://${user}:synthetic-secret@${place}/${database}`;
const DATABASES = {
  DATABASE_URL: at('shifa_app'),
  DATABASE_URL_AUTH: at('shifa_auth'),
  DATABASE_URL_PLATFORM: at('shifa_platform'),
  DATABASE_URL_PATIENT: at('shifa_patient'),
};
const PGBOUNCER_STATS_URL = at('stats', undefined, 'pgbouncer');

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(ConfigError);
    return (err as Error).message;
  }
  throw new Error('expected a ConfigError');
}

describe('API_TRUSTED_PROXIES', () => {
  it('is read as a list, and names nobody when unset in development', () => {
    expect(loadTrustedProxies({ API_TRUSTED_PROXIES: '172.30.0.0/24, 10.0.0.5' })).toEqual([
      '172.30.0.0/24',
      '10.0.0.5',
    ]);
    expect(loadTrustedProxies({})).toEqual([]);
    expect(loadTrustedProxies({ API_TRUSTED_PROXIES: '' })).toEqual([]);
  });

  it.each(DEPLOYED)('is required in %j', (DEPLOYMENT_ENVIRONMENT) => {
    const said = 'missing or invalid configuration: API_TRUSTED_PROXIES';
    expect(messageOf(() => loadTrustedProxies({ DEPLOYMENT_ENVIRONMENT }))).toBe(said);
    const everyone = { DEPLOYMENT_ENVIRONMENT, API_TRUSTED_PROXIES: '0.0.0.0/0' };
    expect(messageOf(() => loadTrustedProxies(everyone))).toBe(said);
  });

  it('is refused by name in development too', () => {
    expect(messageOf(() => loadTrustedProxies({ API_TRUSTED_PROXIES: 'edge.internal' }))).toBe(
      'missing or invalid configuration: API_TRUSTED_PROXIES',
    );
  });
});

describe('PGBOUNCER_STATS_URL', () => {
  it('gives the console and the four database addresses', () => {
    expect(loadPoolerConfig({ ...DATABASES, PGBOUNCER_STATS_URL })).toEqual({
      consoleUrl: PGBOUNCER_STATS_URL,
      databaseUrls: Object.values(DATABASES),
    });
    expect(loadPoolerConfig(DATABASES)).toBeUndefined();
  });

  it.each(DEPLOYED)('is required in %j', (DEPLOYMENT_ENVIRONMENT) => {
    expect(messageOf(() => loadPoolerConfig({ ...DATABASES, DEPLOYMENT_ENVIRONMENT }))).toBe(
      'missing or invalid configuration: PGBOUNCER_STATS_URL',
    );
  });

  it.each([
    ['another protocol', 'http://pooler.internal:6432/pgbouncer'],
    ['another database', at('stats')],
    ['a parameter that leads elsewhere', `${PGBOUNCER_STATS_URL}?host=other.internal`],
    ['no address at all', 'pooler'],
  ])('refuses %s', (_what, value) => {
    const said = messageOf(() => loadPoolerConfig({ ...DATABASES, PGBOUNCER_STATS_URL: value }));
    expect(said).toBe('missing or invalid configuration: PGBOUNCER_STATS_URL');
  });

  it('refuses a database address that does not go through that PgBouncer', () => {
    const said = messageOf(() =>
      loadPoolerConfig({
        ...DATABASES,
        PGBOUNCER_STATS_URL,
        DATABASE_URL_AUTH: at('shifa_auth', 'postgres.internal:5432'),
        DATABASE_URL_PATIENT: `${DATABASES.DATABASE_URL_PATIENT}?host=postgres.internal`,
      }),
    );
    expect(said).toBe(
      'not the PgBouncer of PGBOUNCER_STATS_URL: DATABASE_URL_AUTH, DATABASE_URL_PATIENT',
    );
    expect(said).not.toContain('synthetic-secret');
  });
});

it('both keys are known, so a near miss is refused', () => {
  const base = { ...DATABASES, PGBOUNCER_STATS_URL, API_TRUSTED_PROXIES: '10.0.0.5' };
  expect(() => loadConfig(base)).not.toThrow();
  expect(messageOf(() => loadConfig({ ...base, API_TRUSTED_PROXIS: 'x' }))).toBe(
    'unknown configuration key(s): API_TRUSTED_PROXIS',
  );
  expect(messageOf(() => loadConfig({ ...base, PGBOUNCER_STAT_URL: 'x' }))).toBe(
    'unknown configuration key(s): PGBOUNCER_STAT_URL',
  );
});
