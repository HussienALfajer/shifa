// The journeys' WhatsApp (slice A-09-05): the API tests' stand-ins for the two WAHA containers, whose
// signed webhooks reach the built API by its real route, and a small server on 127.0.0.1 by which
// a journey does what a person does on a phone: scans the QR, writes to a number, removes the
// linked device. It answers states and counts alone: no message's words leave this process.

import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { FakeWaha } from '../../apps/api/test/messaging/fake-waha/index.ts';
import type { OnThePhone } from '../support/phone.ts';

type Container = OnThePhone['container'];

export interface WhatsAppBackend {
  /** What the API is started with. */
  env: Record<string, string>;
  /** Where a journey acts on a phone (support/phone.ts). */
  url: string;
  stop: () => Promise<void>;
}

const chatOf = (phoneE164: string) => `${phoneE164.slice(1)}@c.us`;

async function bodyOf(request: IncomingMessage): Promise<OnThePhone> {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return JSON.parse(Buffer.concat(parts).toString()) as OnThePhone;
}

async function act(fake: FakeWaha, on: OnThePhone): Promise<number> {
  switch (on.does) {
    case 'scans':
      return (await fake.scan(on.session, on.phone)).status;
    case 'writes':
      return (await fake.inbound(on.session, { from: chatOf(on.phone), body: on.words })).status;
    case 'logs-out':
      return (await fake.logOut(on.session)).status;
    case 'is-warned':
      return (await fake.warn(on.session, 'FIRST_WARNING')).status;
    case 'got':
      return fake.sent().filter((c) => c.body['chatId'] === chatOf(on.phone)).length;
  }
}

/** `allowed`: the phones that may receive a message outside production (MSG-32). */
export async function startWhatsApp(
  apiPort: number,
  allowed: readonly string[],
): Promise<WhatsAppBackend> {
  const host = `127.0.0.1:${String(apiPort)}`;
  const key = () => randomBytes(36).toString('base64url');
  const open = async (container: Container) => {
    const keys = { apiKey: key(), hmacKey: key() };
    const fake = await FakeWaha.start({
      ...keys,
      now: () => Date.now(),
      deliver: async (raw, headers) => {
        const url = `http://${host}/webhooks/whatsapp/${container}`;
        return (await fetch(url, { method: 'POST', headers, body: raw })).status;
      },
    });
    return { fake, keys };
  };
  const [platform, clinics] = await Promise.all([open('platform'), open('clinics')]);
  const fakes: Record<Container, FakeWaha> = { platform: platform.fake, clinics: clinics.fake };

  const server = createServer((request, response) => {
    void (async () => {
      const on = await bodyOf(request);
      const result = await act(fakes[on.container], on);
      response.setHeader('content-type', 'application/json').end(JSON.stringify({ result }));
    })().catch((err: unknown) => {
      // The step's own words («no QR to scan»), never what was sent.
      response.statusCode = 500;
      response.end(err instanceof Error ? err.message : 'failed');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    env: {
      WHATSAPP_PLATFORM_URL: platform.fake.url,
      WHATSAPP_PLATFORM_API_KEY: platform.keys.apiKey,
      WHATSAPP_PLATFORM_HMAC_KEY: platform.keys.hmacKey,
      WHATSAPP_CLINICS_URL: clinics.fake.url,
      WHATSAPP_CLINICS_API_KEY: clinics.keys.apiKey,
      WHATSAPP_CLINICS_HMAC_KEY: clinics.keys.hmacKey,
      WHATSAPP_WEBHOOK_HOST: host,
      WHATSAPP_ALLOWLIST: allowed.join(','),
    },
    url: `http://127.0.0.1:${String(port)}`,
    stop: async () => {
      await new Promise((resolve) => server.close(resolve));
      await Promise.all([platform.fake.close(), clinics.fake.close()]);
    },
  };
}
