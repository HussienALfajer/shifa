// The journeys' backend (slice A-01-06), run with plain Node by global-setup.ts (Playwright's own
// loader does not run the API's start script): the stack of stack.ts with the built apps on free
// ports, then the journeys' people (seed.ts). When everything answers it writes
// one READY line (URLs and seed, to the parent's pipe only) and runs until its stdin closes; then,
// or when a step of the start fails, it stops all of it.
import { MESSAGING_OWNER_PHONE, READY_PREFIX, REMINDED_PATIENT_PHONE } from '../support/run.ts';
import { seed } from './seed.ts';
import { Stops, startStack } from './stack.ts';

const say = (line: string) => process.stderr.write(`e2e backend: ${line}\n`);
const stops = new Stops();

try {
  const stack = await startStack({
    apps: 'built',
    allowed: [MESSAGING_OWNER_PHONE, REMINDED_PATIENT_PHONE],
    say,
    stops,
  });
  const ready = { run: stack.run, seeded: await seed(stack.seed) };
  process.stdout.write(`${READY_PREFIX}${JSON.stringify(ready)}\n`);
  process.stdin.resume();
  await new Promise((resolve) => process.stdin.once('end', resolve));
} catch (err) {
  say(err instanceof Error ? `${err.name}: ${err.message}` : 'start failed');
  process.exitCode = 1;
} finally {
  await stops.all();
  say('stopped');
}
