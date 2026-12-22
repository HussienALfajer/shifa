// The database metrics: the wait for a connection, the pool's state, and each query's time and
// rows by operation and table, with no statement, value or id in any label.
import type { ResourceMetrics } from '@opentelemetry/sdk-metrics';
import { createDb } from '@shifa/db';
import { harnessUrl } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dbObserver } from '../../src/telemetry/db.ts';
import { ALLOWED_METRIC_LABELS } from '../../src/telemetry/scrub.ts';
import { startTestTelemetry, type TestTelemetry } from './support.ts';

const MARKER = 'synthetic-value-8841';
const CTX = {
  tenantId: '5e5e5e5e-0000-4000-8000-000000000001',
  userId: '5e5e5e5e-0000-4000-8000-000000000002',
};

let test: TestTelemetry;

beforeAll(() => {
  test = startTestTelemetry();
});

afterAll(async () => {
  await test.telemetry.shutdown();
});

const points = (metrics: ResourceMetrics, name: string) =>
  metrics.scopeMetrics
    .flatMap((scope) => scope.metrics)
    .filter((metric) => metric.descriptor.name === name)
    .flatMap(
      (metric) => metric.dataPoints as { attributes: Record<string, unknown>; value: unknown }[],
    );

describe('database metrics', () => {
  it('reports the pools of main.ts side by side', async () => {
    for (const [i, pool] of (['app', 'auth', 'platform'] as const).entries()) {
      dbObserver(pool).pool(() => ({ used: i, idle: 0, waiting: 0 }));
    }
    const gauges = points(await test.metrics(), 'db.client.connection.count');
    const used = gauges.filter((p) => p.attributes['db.client.connection.state'] === 'used');
    expect(used.map((p) => [p.attributes['shifa.db.pool'], p.value])).toEqual([
      ['app', 0],
      ['auth', 1],
      ['platform', 2],
    ]);
  });

  it('names the operation and table, the wait and the pool, and nothing else', async () => {
    const db = createDb(harnessUrl('app'), { max: 1, observer: dbObserver('app') });
    try {
      const query = () =>
        db.withTenant(CTX, async (tx) => {
          await tx.execute(sql`select 1 from branch where name = ${MARKER}`);
          await tx.execute(sql`select ${MARKER} as x from (values (1), (2)) as v`);
        });
      // Two at once on one connection: the second waits.
      const both = Promise.all([query(), query()]);
      const during = points(await test.metrics(), 'db.client.connection.count').filter(
        (p) => p.attributes['shifa.db.pool'] === 'app',
      );
      expect(during.map((p) => p.attributes['db.client.connection.state']).sort()).toEqual([
        'idle',
        'used',
        'waiting',
      ]);
      await both;
      const metrics = await test.metrics();
      const durations = points(metrics, 'db.client.operation.duration');
      expect(durations.map((p) => p.attributes)).toContainEqual({
        'shifa.db.pool': 'app',
        'db.operation.name': 'SELECT',
        'db.collection.name': 'branch',
      });
      expect(points(metrics, 'db.client.response.returned_rows').length).toBeGreaterThan(0);
      const [wait] = points(metrics, 'db.client.connection.wait_time');
      expect((wait?.value as { count: number }).count).toBe(2);
      expect(JSON.stringify(metrics.scopeMetrics)).not.toContain(MARKER);
      for (const point of [...durations, ...during]) {
        for (const key of Object.keys(point.attributes)) {
          expect(ALLOWED_METRIC_LABELS.has(key), key).toBe(true);
        }
      }
    } finally {
      await db.close();
    }
  });
});
