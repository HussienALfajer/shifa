// Sign-in limited per address behind the reverse proxy (docs/process/edge.md, A-01a criterion 5):
// every request comes from one socket address, and still one visitor's failures lock only them.
import { testAuthDb, testDb } from '@shifa/db/testing';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildTestApp, type TestApp } from '../support.ts';
import { PASSWORD, resetWithTenants, seedPerson, testClock } from './support.ts';

const EDGE = '10.20.0.2';
const phone = (n: number) => `+96393300${String(n).padStart(4, '0')}`;

let app: TestApp;

beforeAll(async () => {
  await resetWithTenants();
  app = await buildTestApp({
    db: testDb(),
    authDb: testAuthDb(),
    clock: testClock(),
    trustedProxies: [EDGE],
  });
});

afterAll(async () => {
  await app.app.close();
});

const signInFrom = (forwarded: string, who: string, password: string, socket = EDGE) =>
  app.app.inject({
    method: 'POST',
    url: '/auth/sign-in',
    remoteAddress: socket,
    headers: { 'x-forwarded-for': forwarded },
    payload: { phone: who, password },
  });

it('locks one address, not the clinics behind the same proxy, and no forged header opens it', async () => {
  await seedPerson(phone(99));
  const locked = '192.0.2.44';
  for (let i = 0; i < 29; i += 1) {
    // Each with another address before their own, as a client that sends the header itself.
    const res = await signInFrom(`198.51.100.${String(i)}, ${locked}`, phone(i), 'wrong password');
    expect(res.statusCode, `attempt ${String(i + 1)}`).toBe(401);
  }
  const blocking = await signInFrom(locked, phone(29), 'wrong password');
  expect(blocking.statusCode).toBe(429);
  expect(blocking.json<{ error: { code: string } }>().error.code).toBe('ip_blocked');
  expect((await signInFrom(`192.0.2.45, ${locked}`, phone(99), PASSWORD)).statusCode).toBe(429);
  // Past the proxy, straight to the API: the header is nobody's word.
  expect((await signInFrom('192.0.2.46', phone(99), PASSWORD, locked)).statusCode).toBe(429);
  expect((await signInFrom('192.0.2.45', phone(99), PASSWORD)).statusCode).toBe(200);
});
