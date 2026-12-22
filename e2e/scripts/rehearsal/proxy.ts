// A TCP proxy in front of the throw-away PostgreSQL, in its own process so it does not share the
// load generator's event loop. Modes over IPC: `pass`; `stall` (connections stay open and nothing
// moves); `blackhole` (the open connections go silent for good, new ones work).
import { connect, createServer, type Socket } from 'node:net';

const host = process.argv[2] ?? '127.0.0.1';
const port = Number(process.argv[3]);
let stalled = false;

interface Pair {
  client: Socket;
  server: Socket;
  dead: boolean;
}
const pairs = new Set<Pair>();

const listener = createServer((client) => {
  const server = connect(port, host);
  const pair: Pair = { client, server, dead: false };
  pairs.add(pair);
  const close = () => {
    if (pair.dead) return;
    client.destroy();
    server.destroy();
    pairs.delete(pair);
  };
  for (const socket of [client, server]) socket.on('error', close).on('close', close);
  client.on('data', (data) => {
    if (!pair.dead) server.write(data);
  });
  server.on('data', (data) => {
    if (!pair.dead) client.write(data);
  });
  if (stalled) {
    client.pause();
    server.pause();
  }
});

process.on('message', (mode) => {
  stalled = mode === 'stall';
  for (const pair of pairs) {
    for (const socket of [pair.client, pair.server]) {
      if (stalled) socket.pause();
      else socket.resume();
    }
    if (mode === 'blackhole') pair.dead = true;
  }
  process.send?.({ done: mode });
});

listener.listen(0, '127.0.0.1', () => {
  const address = listener.address();
  if (address && typeof address === 'object') process.send?.({ port: address.port });
});
