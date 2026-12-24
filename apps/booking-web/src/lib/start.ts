// A deployment that does not name its two addresses stops as it starts, not at the first visitor
// (slice A-11a-03; src/instrumentation.ts).
import { env } from './env.ts';

/** Bound to one of these, Next takes its own rewrites for another server's and asks itself forever. */
const LOOPS = ['127.0.0.1', '::1', 'localhost'];

try {
  env();
  if (process.env.NODE_ENV === 'production' && LOOPS.includes(process.env['HOSTNAME'] ?? '')) {
    throw new Error('invalid configuration: HOSTNAME (use 0.0.0.0, docs/process/public-site.md)');
  }
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'invalid configuration'}\n`);
  process.exit(1);
}
