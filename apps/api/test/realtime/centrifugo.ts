// Centrifugo for the A-05-05 tests, started with Testcontainers like the database harness (CI
// needs no service): the image of infra/realtime/compose.yml and its config.json, the memory engine
// in place of Valkey, fresh secrets per run. Also a connection token signed as the API signs one,
// a WebSocket test client (the `centrifuge` package on Node's WebSocket) and a TCP gate in front
// of the HTTP API that a test closes and opens to stop and restart Centrifugo for the relay.
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { Centrifuge, type PublicationContext, type ServerSubscribedContext } from 'centrifuge';
import { GenericContainer, type StartedTestContainer, Wait } from 'testcontainers';

/** Keep equal to infra/realtime/compose.yml (realtime-infra.test.ts compares). */
export const REALTIME_IMAGE =
  'centrifugo/centrifugo:v6.10.4@sha256:3299e4d3359cba433c563576535ee75b0621248ebaaa2ceff2b7d9258759abf5';

export const CONFIG_PATH = new URL('../../../../infra/realtime/config.json', import.meta.url);

export interface TestCentrifugo {
  container: StartedTestContainer;
  /** HTTP API base URL (straight to the container). */
  apiUrl: string;
  /** ws://host:port/connection/websocket */
  wsUrl: string;
  apiKey: string;
  tokenSecret: string;
}

/** `allowedOrigins`: browsers' origins (the e2e previews, A-05-11); Node clients send none. */
export async function startCentrifugo(allowedOrigins: string[] = []): Promise<TestCentrifugo> {
  const apiKey = randomBytes(32).toString('hex');
  const tokenSecret = randomBytes(32).toString('hex');
  const container = await new GenericContainer(REALTIME_IMAGE)
    .withCommand(['centrifugo', '-c', '/etc/shifa/config.json'])
    .withCopyContentToContainer([
      { content: readFileSync(CONFIG_PATH, 'utf8'), target: '/etc/shifa/config.json' },
    ])
    .withEnvironment({
      CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY: tokenSecret,
      CENTRIFUGO_HTTP_API_KEY: apiKey,
      CENTRIFUGO_ENGINE_TYPE: 'memory',
      ...(allowedOrigins.length > 0
        ? { CENTRIFUGO_CLIENT_ALLOWED_ORIGINS: allowedOrigins.join(' ') }
        : {}),
    })
    .withExposedPorts(8000)
    .withWaitStrategy(Wait.forHttp('/health', 8000))
    .start();
  const base = `${container.getHost()}:${String(container.getMappedPort(8000))}`;
  return {
    container,
    apiUrl: `http://${base}`,
    wsUrl: `ws://${base}/connection/websocket`,
    apiKey,
    tokenSecret,
  };
}

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** An HS256 connection JWT (tests forge them; the API's own come from GET /realtime/token). */
export function connectionToken(
  secret: string,
  claims: { sub: string; channels?: string[]; exp?: number },
): string {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
    exp: Math.floor(Date.now() / 1000) + 300,
    ...claims,
  })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export interface TestClient {
  client: Centrifuge;
  /** Publications received, by channel, in arrival order. */
  received: { channel: string; data: unknown; offset: number | undefined }[];
  subscribed: ServerSubscribedContext[];
  /** Resolves once `n` publications arrived (rejects after `ms`). */
  waitFor(n: number, ms?: number): Promise<void>;
  close(): void;
}

export async function testClient(
  wsUrl: string,
  token: string | (() => Promise<string>),
): Promise<TestClient> {
  const client = new Centrifuge(wsUrl, {
    websocket: WebSocket,
    ...(typeof token === 'string' ? { token } : { getToken: token }),
    minReconnectDelay: 100,
    maxReconnectDelay: 500,
  });
  const received: TestClient['received'] = [];
  const subscribed: ServerSubscribedContext[] = [];
  const waiters: { n: number; resolve: () => void }[] = [];
  client.on('publication', (ctx: PublicationContext) => {
    received.push({ channel: ctx.channel, data: ctx.data, offset: ctx.offset });
    for (const w of waiters) if (received.length >= w.n) w.resolve();
  });
  client.on('subscribed', (ctx: ServerSubscribedContext) => subscribed.push(ctx));
  const connected = new Promise<void>((resolve, reject) => {
    client.once('connected', () => {
      resolve();
    });
    client.once('disconnected', (ctx) => {
      reject(new Error(`disconnected: ${String(ctx.code)}`));
    });
  });
  client.connect();
  await connected;
  return {
    client,
    received,
    subscribed,
    waitFor(n, ms = 5000) {
      if (received.length >= n) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`${String(received.length)} of ${String(n)} publications`));
        }, ms);
        waiters.push({
          n,
          resolve: () => {
            clearTimeout(timer);
            resolve();
          },
        });
      });
    },
    close: () => {
      client.disconnect();
    },
  };
}

/** A TCP gate to `target` on a fixed local port: `close()` refuses connections, `open()` again. */
export async function tcpGate(target: string): Promise<{
  url: string;
  open(): Promise<void>;
  close(): Promise<void>;
}> {
  const [host, port] = target.replace(/^https?:\/\//, '').split(':');
  const sockets = new Set<Socket>();
  let server: Server | undefined;
  let local = 0;
  const open = () =>
    new Promise<void>((resolve) => {
      server = createServer((inbound) => {
        const outbound = connect(Number(port), host);
        sockets.add(inbound).add(outbound);
        inbound.pipe(outbound).pipe(inbound);
        const end = () => {
          inbound.destroy();
          outbound.destroy();
        };
        inbound.on('error', end).on('close', end);
        outbound.on('error', end).on('close', end);
      });
      server.listen(local, '127.0.0.1', () => {
        const address = server?.address();
        if (address && typeof address === 'object') local = address.port;
        resolve();
      });
    });
  await open();
  return {
    url: `http://127.0.0.1:${String(local)}`,
    open,
    close: () =>
      new Promise<void>((resolve) => {
        for (const s of sockets) s.destroy();
        sockets.clear();
        if (server)
          server.close(() => {
            resolve();
          });
        else resolve();
      }),
  };
}
