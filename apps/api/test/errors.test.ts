// The global filter answers with a minimal envelope and logs database errors as SQLSTATE,
// constraint, table and column only: PostgreSQL messages and `detail` can echo patient data.
import { Body, Controller, Get, HttpException, Inject, Param, Post } from '@nestjs/common';
import { defineContract, ErrorEnvelope, STATUS_ERRORS } from '@shifa/contracts';
import { DatabaseUnavailableError, type ShifaDb } from '@shifa/db';
import { testDb } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Public } from '../src/access/index.ts';
import { Contract } from '../src/platform/contract/index.ts';
import { SHIFA_DB } from '../src/platform/database.module.ts';
import { isUnavailable } from '../src/platform/errors.ts';
import { buildTestApp, type TestApp, testContract } from './support.ts';

// Recognisable synthetic values standing in for patient data.
const MARKER = 'synthetic-value-5521';
/** Any tenant context: the cast fails before a row is read. */
const PROBE_CONTEXT = {
  tenantId: '5e5e5e5e-0000-4000-8000-000000000001',
  userId: '5e5e5e5e-0000-4000-8000-000000000002',
};

const TestStatusParams = z
  .object({ status: z.coerce.number().int() })
  .meta({ id: 'TestStatusParams' });

const throwStatus = defineContract({
  ...testContract('GET', '/test-errors/status/:status'),
  request: { params: TestStatusParams },
});

@Controller('test-errors')
class FailingController {
  constructor(@Inject(SHIFA_DB) private readonly db: ShifaDb) {}

  /** Shaped like pg's DatabaseError for a unique violation whose detail echoes the value. */
  @Public()
  @Contract(testContract('GET', '/test-errors/unique'))
  @Get('unique')
  unique(): never {
    throw Object.assign(
      new Error(`duplicate key value violates unique constraint "patients_phone_key"`),
      {
        name: 'error',
        severity: 'ERROR',
        code: '23505',
        detail: `Key (phone)=(${MARKER}) already exists.`,
        schema: 'public',
        table: 'patients',
        constraint: 'patients_phone_key',
      },
    );
  }

  /** A real 22P02 from PostgreSQL: its message echoes the value that failed to cast. */
  @Public()
  @Contract(testContract('GET', '/test-errors/cast'))
  @Get('cast')
  async cast(): Promise<unknown> {
    return this.db.withTenant(PROBE_CONTEXT, (tx) => tx.execute(sql`select ${MARKER}::int as n`));
  }

  @Public()
  @Contract(testContract('POST', '/test-errors/echo'))
  @Post('echo')
  echo(@Body() body: unknown): unknown {
    return body;
  }

  /** PostgreSQL's own statement timeout, met after 20 ms. */
  @Public()
  @Contract(testContract('GET', '/test-errors/slow'))
  @Get('slow')
  async slow(): Promise<unknown> {
    return this.db.withTenant(PROBE_CONTEXT, async (tx) => {
      await tx.execute(sql`select set_config('statement_timeout', '20', true)`);
      return tx.execute(sql`select pg_sleep(2)`);
    });
  }

  /** The database gone, as @shifa/db names it. */
  @Public()
  @Contract(testContract('GET', '/test-errors/gone'))
  @Get('gone')
  gone(): never {
    throw new DatabaseUnavailableError(new Error(MARKER));
  }

  /** Throws an HttpException with the status from the path. */
  @Public()
  @Contract(throwStatus)
  @Get('status/:status')
  status(@Param() params: z.output<typeof TestStatusParams>): never {
    throw new HttpException(MARKER, params.status);
  }
}

let current: TestApp | undefined;

afterEach(async () => {
  await current?.app.close();
  current = undefined;
});

async function app(): Promise<TestApp> {
  current = await buildTestApp({ db: testDb(), controllers: [FailingController] });
  return current;
}

const INTERNAL = { error: { code: 'internal_error', message: 'Internal server error' } };

describe('database errors', () => {
  it('answer 500 internal_error and log only sqlstate, constraint and table', async () => {
    const { app: nest, logs } = await app();
    const res = await nest.inject({ method: 'GET', url: '/test-errors/unique' });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual(INTERNAL);
    const failure = logs.records().find((r) => r['err'] !== undefined);
    expect(failure?.['err']).toMatchObject({
      sqlstate: '23505',
      constraint: 'patients_phone_key',
      table: 'patients',
    });
    expect(logs.text()).not.toContain(MARKER);
    expect(logs.text()).not.toContain('duplicate key value');
    expect(res.body).not.toContain(MARKER);
  });

  it('never let a 22P02 invalid-input message reach the log', async () => {
    const { app: nest, logs } = await app();
    const res = await nest.inject({ method: 'GET', url: '/test-errors/cast' });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual(INTERNAL);
    expect(logs.text()).toContain('"sqlstate":"22P02"');
    expect(logs.text()).not.toContain(MARKER);
    expect(logs.text()).not.toContain('invalid input syntax');
    expect(res.body).not.toContain(MARKER);
  });
});

describe('a database away, busy or too slow (OD-242)', () => {
  it('knows a host that is gone from any other error', () => {
    for (const code of ['ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ECONNREFUSED']) {
      expect(isUnavailable(Object.assign(new Error('connect'), { code })), code).toBe(true);
    }
    expect(isUnavailable(new TypeError('broken'))).toBe(false);
  });

  it.each(['slow', 'gone'])('answers 503 service_unavailable (%s)', async (path) => {
    const { app: nest, logs } = await app();
    const res = await nest.inject({ method: 'GET', url: `/test-errors/${path}` });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({
      error: { code: 'service_unavailable', message: 'Service unavailable' },
    });
    expect(logs.records().some((r) => r['err'] !== undefined)).toBe(true);
    expect(logs.text()).not.toContain(MARKER);
  });
});

describe('HTTP errors', () => {
  it('an unknown route answers the 404 envelope without echoing the path', async () => {
    const { app: nest } = await app();
    const res = await nest.inject({ method: 'GET', url: `/no-such-route/${MARKER}` });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: 'not_found', message: 'Not found' } });
    expect(res.body).not.toContain(MARKER);
  });

  it('a body over 1 MB answers 413 and is never logged', async () => {
    const { app: nest, logs } = await app();
    const res = await nest.inject({
      method: 'POST',
      url: '/test-errors/echo',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ note: MARKER, pad: 'x'.repeat(1_100_000) }),
    });
    expect(res.statusCode).toBe(413);
    expect(res.json()).toEqual({
      error: { code: 'payload_too_large', message: 'Payload too large' },
    });
    expect(logs.text()).not.toContain(MARKER);
  });

  it('malformed JSON answers 400 without echoing the input', async () => {
    const { app: nest, logs } = await app();
    const res = await nest.inject({
      method: 'POST',
      url: '/test-errors/echo',
      headers: { 'content-type': 'application/json' },
      payload: `{"note": "${MARKER}"`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: { code: 'bad_request', message: 'Bad request' } });
    expect(res.body).not.toContain(MARKER);
    expect(logs.text()).not.toContain(MARKER);
  });
});

describe('error envelope contract', () => {
  it('every known status answers its catalogued code, parsing with ErrorEnvelope', async () => {
    const { app: nest } = await app();
    const statuses = Object.keys(STATUS_ERRORS).map(Number);
    expect(statuses).toContain(400);
    expect(statuses).toContain(500);
    for (const status of statuses) {
      const res = await nest.inject({
        method: 'GET',
        url: `/test-errors/status/${String(status)}`,
      });
      expect(res.statusCode).toBe(status);
      const body = ErrorEnvelope.parse(res.json());
      expect(body.error).toEqual(STATUS_ERRORS[status]);
      expect(res.body).not.toContain(MARKER);
    }
  });

  it('an uncatalogued status falls back to bad_request (4xx) or internal_error (5xx)', async () => {
    const { app: nest } = await app();
    const client = await nest.inject({ method: 'GET', url: '/test-errors/status/418' });
    expect(ErrorEnvelope.parse(client.json()).error.code).toBe('bad_request');
    const server = await nest.inject({ method: 'GET', url: '/test-errors/status/502' });
    expect(ErrorEnvelope.parse(server.json()).error.code).toBe('internal_error');
  });
});
