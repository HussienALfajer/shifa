// A port for a server that a test starts later, in this process or in a child. Where the server can
// listen on port 0 itself, do that instead.
//
// Asking the system for a free port and giving it back does not keep it: Docker's published ports
// and every outgoing connection come from the same range (32768 and up on Linux, 49152 and up on
// Windows and macOS), so a container or a database connection made in between can take it. CI's
// journeys failed that way («Port 36821 is already in use», 2026-12-26). These ports are below
// both ranges, and test files that start together look in different places first: process ids
// that follow each other are ten ports apart; Windows scatters its ids, so there it is by chance.
import { randomInt } from 'node:crypto';
import { createServer } from 'node:net';
import { threadId } from 'node:worker_threads';

const FIRST = 20_000;
const COUNT = 10_000;

let next =
  process.platform === 'win32' ? randomInt(COUNT) : ((process.pid + threadId) * 10) % COUNT;

const isFree = (port: number, host: string) =>
  new Promise<boolean>((resolve) => {
    const probe = createServer();
    probe.once('error', (err: NodeJS.ErrnoException) => {
      // A computer without IPv6 has nothing on ::1.
      resolve(err.code === 'EADDRNOTAVAIL' || err.code === 'EAFNOSUPPORT');
    });
    probe.listen(port, host, () => {
      probe.close(() => {
        resolve(true);
      });
    });
  });

/** Free on both loopbacks (`localhost` may be either); never the same one twice in a row. */
export async function freePort(): Promise<number> {
  for (let tries = 0; tries < COUNT; tries++) {
    const port = FIRST + next;
    next = (next + 1) % COUNT;
    if ((await isFree(port, '127.0.0.1')) && (await isFree(port, '::1'))) return port;
  }
  throw new Error(`no free port from ${String(FIRST)} to ${String(FIRST + COUNT - 1)}`);
}
