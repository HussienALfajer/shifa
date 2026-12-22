// Database metrics (docs/process/observability.md): how long a request waited for a connection, how
// full each pool is, and each query's time and rows returned, by operation and table. No
// statement, value or id. Without the SDK every call here is a no-op of @opentelemetry/api.
import { metrics } from '@opentelemetry/api';
import type { DbObserver } from '@shifa/db';

const METER = 'shifa-api';

/** Seconds, from 1 ms to 10 s. */
const DURATION_BUCKETS = [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
const ROW_BUCKETS = [0, 1, 10, 50, 100, 500, 1_000, 5_000, 10_000];

/** The observer of one pool; `pool` is the short name of its role (`app`, `auth`, `platform`). */
export function dbObserver(pool: 'app' | 'auth' | 'platform'): DbObserver {
  const meter = metrics.getMeter(METER);
  const own = { 'shifa.db.pool': pool };
  const wait = meter.createHistogram('db.client.connection.wait_time', {
    unit: 's',
    description: 'Wait for a connection of the pool',
    advice: { explicitBucketBoundaries: DURATION_BUCKETS },
  });
  const duration = meter.createHistogram('db.client.operation.duration', {
    unit: 's',
    description: 'Duration of database queries',
    advice: { explicitBucketBoundaries: DURATION_BUCKETS },
  });
  const rows = meter.createHistogram('db.client.response.returned_rows', {
    unit: '{row}',
    description: 'Rows a query returned or changed',
    advice: { explicitBucketBoundaries: ROW_BUCKETS },
  });
  return {
    pool: (read) => {
      meter
        .createObservableGauge('db.client.connection.count', {
          unit: '{connection}',
          description: 'Connections in use and idle, and requests waiting for one',
        })
        .addCallback((result) => {
          const now = read();
          for (const state of ['used', 'idle', 'waiting'] as const) {
            result.observe(now[state], { ...own, 'db.client.connection.state': state });
          }
        });
    },
    waited: (ms) => {
      wait.record(ms / 1000, own);
    },
    queried: (query) => {
      const labels = {
        ...own,
        'db.operation.name': query.operation,
        ...(query.table === undefined ? {} : { 'db.collection.name': query.table }),
      };
      duration.record(query.ms / 1000, labels);
      if (query.rows !== undefined) rows.record(query.rows, labels);
    },
  };
}
