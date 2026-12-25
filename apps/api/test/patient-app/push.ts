// A fake push service for the A-11b-04 tests, and a phone of an account that push reaches.
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { ThisDevice } from '@shifa/contracts';
import Fastify from 'fastify';
import { Background } from '../../src/modules/messaging/index.ts';
import { NewsSender } from '../../src/modules/patient-app/news-sender.ts';
import type { TestApp } from '../support.ts';
import type { App } from './support.ts';

export interface SentPush {
  token: string;
  notification?: { title: string; body: string };
  data: { event: string; messageId?: string; appointmentId?: string; paperId?: string };
  android: { priority: string; ttl: string; collapse_key?: string; notification?: { tag: string } };
}

export type FakePush = Awaited<ReturnType<typeof startFakePush>>;

export async function startFakePush() {
  const service = Fastify();
  const sent: SentPush[] = [];
  /** Tokens the service forgot. */
  const gone = new Set<string>();
  service.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_req, body, done) => {
      done(null, body);
    },
  );
  service.post('/token', () => ({ access_token: 'fake-access', expires_in: 3600 }));
  service.post<{ Body: { message: SentPush } }>('/send', async ({ body: { message } }, reply) => {
    if (gone.has(message.token)) {
      return reply.code(404).send({ error: { details: [{ errorCode: 'UNREGISTERED' }] } });
    }
    sent.push(message);
    return { name: 'projects/x/messages/1' };
  });
  await service.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${String((service.server.address() as AddressInfo).port)}`;
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    sent,
    gone,
    /** Of one phone, in order. */
    to: (token: string) => sent.filter((m) => m.token === token),
    options: {
      push: {
        projectId: 'shifa-test',
        clientEmail: 'push@shifa-test.example.com',
        privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      },
      pushOptions: { tokenUrl: `${base}/token`, sendUrl: `${base}/send`, timeoutMs: 1500 },
    },
    close: () => service.close(),
  };
}

const DEVICE = {
  permission: 'granted',
  channel: 'high',
  battery: 'free',
  brand: 'Tecno',
  model: 'Spark 10',
  sdk: 33,
  appVersion: '1.0.0',
  liveTurn: true,
  leaveNow: true,
};
export const saveDevice = async (app: App, extra: Record<string, unknown> = {}) =>
  ThisDevice.parse(
    await app.call('PUT', '/patient/devices/current', { pushToken: null, ...DEVICE, ...extra }),
  );

/** This phone gets push; its address. */
export async function reachable(app: App, extra: Record<string, unknown> = {}): Promise<string> {
  const pushToken = `token-${randomUUID()}`;
  await saveDevice(app, { pushToken, ...extra });
  return pushToken;
}

/** One look of the sender, and every push of it out. */
export async function newsRun({ app }: TestApp): Promise<void> {
  await app.get(NewsSender).run();
  await app.get(Background).settled();
}
