// Whose X-Forwarded-For the API believes (docs/process/edge.md): only a named proxy's, and of that
// only the entry it wrote itself. Documentation ranges only.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseTrustedProxies } from '../src/platform/trusted-proxies.ts';
import { buildTestApp, offlineDb, type TestApp } from './support.ts';

const EDGE = '10.20.0.2';
const VISITOR = '203.0.113.7';
const FORGED = '198.51.100.1';

let behind: TestApp;
let direct: TestApp;

const appWith = (trustedProxies?: readonly string[]) =>
  buildTestApp({
    db: offlineDb(),
    ...(trustedProxies ? { trustedProxies } : {}),
    beforeInit: (fastify) => {
      fastify.get('/_probe/ip', (request, reply) => reply.send({ ip: request.ip }));
    },
  });

beforeAll(async () => {
  [behind, direct] = await Promise.all([appWith(['10.20.0.0/24', '2001:db8:20::/64']), appWith()]);
});

afterAll(async () => {
  await Promise.all([behind.app.close(), direct.app.close()]);
});

async function seen(app: TestApp, from: string, forwarded?: string): Promise<string> {
  const res = await app.app.inject({
    method: 'GET',
    url: '/_probe/ip',
    remoteAddress: from,
    headers: forwarded === undefined ? {} : { 'x-forwarded-for': forwarded },
  });
  return res.json<{ ip: string }>().ip;
}

describe('the visitor address behind a named proxy', () => {
  it('is what the proxy saw', async () => {
    expect(await seen(behind, EDGE, VISITOR)).toBe(VISITOR);
    expect(await seen(behind, `::ffff:${EDGE}`, VISITOR)).toBe(VISITOR);
    expect(await seen(behind, '2001:db8:20::5', '2001:db8:1::9')).toBe('2001:db8:1::9');
  });

  it('is never what stands before it, even when that names a trusted address', async () => {
    expect(await seen(behind, EDGE, `${FORGED}, ${VISITOR}`)).toBe(VISITOR);
    // The visitor sits in a trusted range themselves: still one hop only.
    expect(await seen(behind, EDGE, `${FORGED}, 10.20.0.9`)).toBe('10.20.0.9');
  });

  it('is the socket’s own without the header', async () => {
    expect(await seen(behind, EDGE)).toBe(EDGE);
  });
});

describe('a forged header', () => {
  it('is ignored from anyone who is not a named proxy', async () => {
    expect(await seen(behind, VISITOR, FORGED)).toBe(VISITOR);
    expect(await seen(behind, '10.20.1.2', FORGED)).toBe('10.20.1.2');
    expect(await seen(behind, '2001:db8:21::5', FORGED)).toBe('2001:db8:21::5');
  });

  it('is ignored from everyone when no proxy is named', async () => {
    expect(await seen(direct, EDGE, FORGED)).toBe(EDGE);
    expect(await seen(direct, '127.0.0.1', FORGED)).toBe('127.0.0.1');
  });
});

describe('parseTrustedProxies()', () => {
  it('reads addresses and ranges', () => {
    expect(parseTrustedProxies('10.20.0.2, 172.30.0.0/24,2001:db8::/32')).toEqual([
      '10.20.0.2',
      '172.30.0.0/24',
      '2001:db8::/32',
    ]);
  });

  it.each([
    '',
    ',',
    '10.20.0.2,',
    'edge',
    'true',
    '1',
    '0.0.0.0/0',
    '10.0.0.0/7',
    '::/0',
    '2001::/16',
    '10.20.0.0/33',
    '10.20.0.0/',
    '10.20.0.0/8/8',
    '10.20.0.0/-8',
  ])('refuses %j', (list) => {
    expect(parseTrustedProxies(list)).toBeUndefined();
  });
});
