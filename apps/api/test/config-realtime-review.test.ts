// A-05-05 security review 4 and 5: the realtime token secret and API key are never one of the
// auth secrets (Centrifugo holds them: whoever reads its environment must not hold the session
// keys), and the WebSocket path is a path on the app's own origin, never `//host`.
import { RealtimeToken } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { ConfigError, loadRealtimeConfig } from '../src/config/env.ts';

const AUTH = 'a'.repeat(40);
const HMAC = 'h'.repeat(40);
const VALID = {
  BETTER_AUTH_SECRET: AUTH,
  AUTH_HMAC_KEY: HMAC,
  REALTIME_API_URL: 'http://centrifugo.internal:8000',
  REALTIME_API_KEY: 'k'.repeat(40),
  REALTIME_TOKEN_SECRET: 't'.repeat(40),
  REALTIME_WS_PATH: '/connection/websocket',
};

describe('realtime configuration (review)', () => {
  it('refuses a realtime secret equal to an auth secret, naming no value', () => {
    for (const reused of [
      { REALTIME_TOKEN_SECRET: AUTH },
      { REALTIME_TOKEN_SECRET: HMAC },
      { REALTIME_API_KEY: AUTH },
    ]) {
      expect(() => loadRealtimeConfig({ ...VALID, ...reused })).toThrow(ConfigError);
      try {
        loadRealtimeConfig({ ...VALID, ...reused });
      } catch (err) {
        expect((err as Error).message).not.toContain(AUTH);
        expect((err as Error).message).not.toContain(HMAC);
      }
    }
    expect(loadRealtimeConfig(VALID)?.wsPath).toBe('/connection/websocket');
  });

  it('refuses a WebSocket path that leaves the origin', () => {
    expect(() =>
      loadRealtimeConfig({ ...VALID, REALTIME_WS_PATH: '//evil.example/connection' }),
    ).toThrow(ConfigError);
    const token = {
      token: 'a.b.c',
      expiresAt: '2026-12-02T09:05:00.000Z',
      channels: ['queue:6f1c1a52-2b8e-4b51-9a0e-6c2d1f0a7e11:0b9d3f6e-8a4c-4f2d-b1e7-3c5a9d8e2f40'],
    };
    expect(RealtimeToken.safeParse({ ...token, url: '//evil.example/x' }).success).toBe(false);
    expect(RealtimeToken.safeParse({ ...token, url: '/connection/websocket' }).success).toBe(true);
  });
});
