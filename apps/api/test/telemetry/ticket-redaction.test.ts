// Slice A-05-07 (the public read; A-01a "Money, abuse and privacy"): a ticket's token is the key
// to its page, so it is never written down. Tickets are printed and reprinted, then read over a
// real socket (so the http instrumentation sees each request) as found, unknown, expired and in
// the offline format; no token appears in a local log line, an exported log record or span (name
// or attribute), or an error event. Request lines carry the route template only.
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { queueTicketToken } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { type PublicWorld, publicWorld, sha256, tokenOf } from '../queue/public-support.ts';
import { DAY, type DayWorld, dayWorld, get } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

let test: TestTelemetry;
let errors: ErrorSink;
let w: DayWorld;
let p: PublicWorld;
const tokens: string[] = [];
const statuses: number[] = [];

beforeAll(async () => {
  test = startTestTelemetry();
  errors = errorSink();
  startErrorReporting({
    dsn: TEST_DSN,
    release: 'shifa-api@0.0.0-test',
    environment: 'test',
    transport: errors.transport,
  });
  w = await dayWorld(2026_12_07_06, { forwardLogs: true });
  p = await publicWorld(w);
  tokens.push(...p.tickets.map((t) => tokenOf(t.url)));
  await get(w.world.app, `/queue/entries/${p.ids[0] ?? ''}/ticket`, w.desk.cookie);
  const base = await listen(w.world.app.app);
  const read = async (token: string) => {
    const res = await fetch(`${base}/public/queue/${token}`);
    await res.text();
    statuses.push(res.status);
  };
  const unknown = 'R'.repeat(22);
  const offline = `p${DAY.replaceAll('-', '')}${'S'.repeat(22)}`;
  tokens.push(unknown, offline);
  for (const token of tokens) await read(token);
  await superuserDb(workerDatabaseName())
    .update(queueTicketToken)
    .set({ expiresAt: new Date(w.clock.now().getTime() - 60_000) });
  await read(tokens[0] ?? '');
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('a ticket token in telemetry', () => {
  it('read found, unknown, offline and expired tokens', () => {
    expect(new Set(statuses)).toEqual(new Set([200, 404, 410]));
    expect(tokens.length).toBe(5);
  });

  it('appears in no log line, log record, span or error event', async () => {
    const spans = new TextDecoder().decode(
      JsonTraceSerializer.serializeRequest(await test.spans()) ?? new Uint8Array(),
    );
    const logs = new TextDecoder().decode(
      JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords()) ??
        new Uint8Array(),
    );
    expect(spans).toContain('/public/queue/:token');
    const stores = {
      'local logs': w.world.app.logs.text(),
      'exported spans': spans,
      'exported logs': logs,
      'error events': errors.text(),
    };
    for (const [store, text] of Object.entries(stores)) {
      for (const token of tokens) {
        expect(text.includes(token), `${store} holds a token`).toBe(false);
        expect(text.includes(sha256(token)), `${store} holds a token's hash`).toBe(false);
      }
    }
  });
});
