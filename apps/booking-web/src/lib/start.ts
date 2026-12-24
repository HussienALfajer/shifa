// A deployment that does not name its two addresses stops as it starts, not at the first visitor
// (slice A-11a-03; src/instrumentation.ts).
import { env } from './env.ts';

try {
  env();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'invalid configuration'}\n`);
  process.exit(1);
}
