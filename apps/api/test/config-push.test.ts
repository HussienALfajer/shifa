// A-09-03 configuration (ADR-0038): the push service's three keys are set together or not at all, and
// a bad one is named, never quoted.
import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config/env.ts';
import { loadPushConfig, PUSH_KEYS } from '../src/config/push.ts';

const pem = (type: 'rsa' | 'ed25519'): string => {
  const { privateKey } =
    type === 'rsa'
      ? generateKeyPairSync('rsa', { modulusLength: 2048 })
      : generateKeyPairSync('ed25519');
  return privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
};
const KEY = pem('rsa');
const VALID = {
  FCM_PROJECT_ID: 'shifa-test',
  FCM_CLIENT_EMAIL: 'push@shifa-test.example.com',
  FCM_PRIVATE_KEY: KEY.replaceAll('\n', '\\n'),
};

function refused(change: Record<string, string | undefined>): string {
  try {
    loadPushConfig({ ...VALID, ...change });
  } catch (err) {
    expect(err).toBeInstanceOf(ConfigError);
    return (err as Error).message;
  }
  throw new Error('expected a ConfigError');
}

describe('push configuration', () => {
  it('reads the three keys, the private one from a single line, and is off without any', () => {
    expect(loadPushConfig(VALID)).toEqual({
      projectId: 'shifa-test',
      clientEmail: 'push@shifa-test.example.com',
      privateKey: KEY,
    });
    expect(loadPushConfig({})).toBeUndefined();
    expect(loadPushConfig(Object.fromEntries(PUSH_KEYS.map((k) => [k, ''])))).toBeUndefined();
  });

  it('refuses a missing key and a bad value by name, never quoting it', () => {
    for (const key of PUSH_KEYS) {
      expect(refused({ [key]: undefined })).toBe(`missing or invalid configuration: ${key}`);
    }
    for (const [key, bad] of [
      ['FCM_PROJECT_ID', '../secret-word'],
      ['FCM_CLIENT_EMAIL', 'secret-word'],
      ['FCM_PRIVATE_KEY', 'secret-word'],
      ['FCM_PRIVATE_KEY', pem('ed25519')],
    ] as const) {
      expect(refused({ [key]: bad })).toBe(`missing or invalid configuration: ${key}`);
    }
  });

  it('is known to the main configuration, which refuses names it does not know', () => {
    const base = { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/shifa', NODE_ENV: 'test' };
    expect(() => loadConfig({ ...base, ...VALID })).not.toThrow();
  });
});
