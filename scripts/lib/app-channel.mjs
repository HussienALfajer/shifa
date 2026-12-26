// How `pnpm app:*` talks to the running stack (e2e/scripts/dev-stack.ts): a named pipe on Windows,
// a socket in the owner-only state folder elsewhere, one JSON line each way. It lives as long as
// the process that opened it, so an answer proves the stack is ours and running, whatever a file
// says; a second `up` cannot open it, so two never start.
import { createHash } from 'node:crypto';
import { chmodSync, rmSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

/** The record, the log and the pictures: outside the repository. */
export const stateFolder = (env = process.env) =>
  resolve(env.SHIFA_APP_STATE ?? join(homedir(), '.shifa', 'app'));

export function channelPath(state, platform = process.platform) {
  if (platform !== 'win32') return join(state, 'app.sock');
  const id = createHash('sha256').update(state.toLowerCase()).digest('hex').slice(0, 16);
  return `\\\\.\\pipe\\shifa-app-${id}`;
}

function line(socket) {
  return new Promise((done, fail) => {
    let text = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      text += chunk;
      if (text.includes('\n')) done(JSON.parse(text.slice(0, text.indexOf('\n'))));
    });
    socket.once('error', fail);
    socket.once('close', () => fail(new Error('the app closed the connection')));
  });
}

/** The answer, or null when nothing listens. An answer `{error}` is thrown. */
export async function ask(path, request) {
  const socket = connect(path);
  const open = await new Promise((done, fail) => {
    socket.once('connect', () => done(true));
    socket.once('error', (err) =>
      ['ENOENT', 'ECONNREFUSED'].includes(err.code) ? done(false) : fail(err),
    );
  });
  if (!open) return null;
  try {
    const answer = line(socket);
    socket.write(`${JSON.stringify(request)}\n`);
    const value = await answer;
    if (value.error) throw new Error(value.error);
    return value;
  } finally {
    socket.destroy();
  }
}

/** Opens the channel; fails with EADDRINUSE when another stack holds it. */
export async function serve(path, answer) {
  const server = createServer((socket) => {
    socket.on('error', () => undefined);
    void (async () => {
      let reply;
      try {
        reply = await answer(await line(socket));
      } catch (err) {
        reply = { error: err instanceof Error ? err.message : 'failed' };
      }
      socket.end(`${JSON.stringify(reply)}\n`);
    })();
  });
  const listen = () =>
    new Promise((done, fail) => {
      server.once('error', fail);
      server.listen(path, () => {
        server.off('error', fail);
        done();
      });
    });
  try {
    await listen();
  } catch (err) {
    // On Linux the file of a killed stack stays: it is free when nobody answers there.
    if (err.code !== 'EADDRINUSE' || process.platform === 'win32') throw err;
    if ((await ask(path, { do: 'state' }).catch(() => ({}))) !== null) throw err;
    rmSync(path, { force: true });
    await listen();
  }
  if (process.platform !== 'win32') chmodSync(path, 0o600);
  return { close: () => new Promise((done) => server.close(() => done())) };
}
