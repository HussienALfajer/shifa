// A-05-05 configuration: the realtime keys (REALTIME_API_URL, REALTIME_API_KEY,
// REALTIME_TOKEN_SECRET, REALTIME_WS_PATH) are optional together: none set runs the API without
// Centrifugo (the relay drops signals, the token route answers 503, clients poll); some set is a
// mistake that stops the start, naming the keys only; the token secret holds at least 32 bytes and
// differs from the API key; a near-miss key is refused as for every other key.
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig, loadRealtimeConfig } from '../src/config/env.ts';

const KEY = 'k'.repeat(40);
const SECRET = 't'.repeat(40);
const VALID = {
  REALTIME_API_URL: 'http://centrifugo.internal:8000',
  REALTIME_API_KEY: KEY,
  REALTIME_TOKEN_SECRET: SECRET,
  REALTIME_WS_PATH: '/connection/websocket',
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

describe('realtime configuration', () => {
  it('reads the four keys', () => {
    expect(loadRealtimeConfig(VALID)).toEqual({
      apiUrl: 'http://centrifugo.internal:8000',
      apiKey: KEY,
      tokenSecret: SECRET,
      wsPath: '/connection/websocket',
    });
  });

  it('is off without any of them', () => {
    expect(loadRealtimeConfig({})).toBeUndefined();
  });

  it('refuses a partial set, naming the missing keys only', () => {
    const message = messageOf(() =>
      loadRealtimeConfig({ REALTIME_API_URL: VALID.REALTIME_API_URL, REALTIME_API_KEY: KEY }),
    );
    expect(message).toBe(
      'missing or invalid configuration: REALTIME_TOKEN_SECRET, REALTIME_WS_PATH',
    );
    expect(message).not.toContain(KEY);
  });

  it('refuses a short secret, a secret equal to the key, a bad URL or path, never quoting them', () => {
    const cases: [Record<string, string>, string][] = [
      [{ REALTIME_TOKEN_SECRET: 'short-secret' }, 'REALTIME_TOKEN_SECRET'],
      [{ REALTIME_TOKEN_SECRET: KEY }, 'REALTIME_TOKEN_SECRET'],
      [{ REALTIME_API_KEY: 'short' }, 'REALTIME_API_KEY'],
      [{ REALTIME_API_URL: 'ftp://centrifugo.internal' }, 'REALTIME_API_URL'],
      [{ REALTIME_WS_PATH: 'connection/websocket' }, 'REALTIME_WS_PATH'],
      [{ REALTIME_WS_PATH: '/connection?x=1' }, 'REALTIME_WS_PATH'],
    ];
    for (const [change, key] of cases) {
      const message = messageOf(() => loadRealtimeConfig({ ...VALID, ...change }));
      expect(message).toBe(`missing or invalid configuration: ${key}`);
      for (const value of Object.values(change)) expect(message).not.toContain(value);
    }
  });

  it('counts the keys as known, so a near miss is refused', () => {
    const base = { DATABASE_URL: 'postgres://shifa_app:pw@db.internal:5432/shifa' };
    expect(() => loadConfig({ ...base, ...VALID })).not.toThrow();
    expect(messageOf(() => loadConfig({ ...base, REALTIME_API_URLL: 'x' }))).toBe(
      'unknown configuration key(s): REALTIME_API_URLL',
    );
  });
});
