// A-07-08 configuration (ADR-0054): the file storage keys are optional together: none set runs the
// API without Garage (the file routes answer 503); some set, or a root key that is not 32 bytes of
// base64, stops the start, naming the keys only.
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig, loadStorageConfig } from '../src/config/env.ts';

const TOKEN = 't'.repeat(40);
const ROOT = Buffer.alloc(32, 7).toString('base64');
const VALID = {
  STORAGE_S3_URL: 'http://garage.internal:3900',
  STORAGE_ADMIN_URL: 'http://garage.internal:3903',
  STORAGE_ADMIN_TOKEN: TOKEN,
  STORAGE_ROOT_KEYS: `k1:${ROOT}`,
};

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(ConfigError);
    return (err as Error).message;
  }
  throw new Error('expected a ConfigError');
}

describe('file storage configuration', () => {
  it('reads the four keys', () => {
    expect(loadStorageConfig(VALID)).toEqual({
      s3Url: 'http://garage.internal:3900',
      adminUrl: 'http://garage.internal:3903',
      adminToken: TOKEN,
      rootKeys: `k1:${ROOT}`,
    });
  });

  it('is off without any of them', () => {
    expect(loadStorageConfig({})).toBeUndefined();
    expect(loadStorageConfig({ STORAGE_S3_URL: '', STORAGE_ROOT_KEYS: '' })).toBeUndefined();
  });

  it('refuses a partial set, naming the missing keys only', () => {
    const message = messageOf(() => loadStorageConfig({ STORAGE_ROOT_KEYS: `k1:${ROOT}` }));
    expect(message).toBe(
      'missing or invalid configuration: STORAGE_ADMIN_TOKEN, STORAGE_ADMIN_URL, STORAGE_S3_URL',
    );
  });

  it('refuses a bad URL, a short token and a root key that is none, never quoting them', () => {
    const cases: [Record<string, string>, string][] = [
      [{ STORAGE_S3_URL: 'ftp://garage.internal' }, 'STORAGE_S3_URL'],
      [{ STORAGE_ADMIN_URL: 'garage.internal' }, 'STORAGE_ADMIN_URL'],
      [{ STORAGE_ADMIN_TOKEN: 'short-token' }, 'STORAGE_ADMIN_TOKEN'],
      [{ STORAGE_ROOT_KEYS: ROOT }, 'STORAGE_ROOT_KEYS'],
      [{ STORAGE_ROOT_KEYS: 'k1:c2hvcnQ=' }, 'STORAGE_ROOT_KEYS'],
      [{ STORAGE_ROOT_KEYS: `k1:${ROOT},k2:${ROOT}` }, 'STORAGE_ROOT_KEYS'],
    ];
    for (const [change, key] of cases) {
      const message = messageOf(() => loadStorageConfig({ ...VALID, ...change }));
      expect(message).toBe(`missing or invalid configuration: ${key}`);
      for (const value of Object.values(change)) expect(message).not.toContain(value);
    }
  });

  it('counts the keys as known, so a near miss is refused', () => {
    const base = { DATABASE_URL: 'postgres://shifa_app:pw@db.internal:5432/shifa' };
    expect(() => loadConfig({ ...base, ...VALID })).not.toThrow();
    expect(messageOf(() => loadConfig({ ...base, STORAGE_ROOT_KEY: 'x' }))).toBe(
      'unknown configuration key(s): STORAGE_ROOT_KEY',
    );
  });
});
