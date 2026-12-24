// ADR-0036, MSG-32, spec A-09 criterion 19: calls to a WAHA container. A send whose outcome is
// unknown is never repeated, WhatsApp's own refusals are told from a fault, and outside production
// only the phones of the allowlist ever receive anything.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WhatsAppGateway } from '../../src/modules/messaging/gateway.ts';
import { FakeWaha } from './fake-waha/index.ts';

const KEYS = { apiKey: `api-${'k'.repeat(40)}`, hmacKey: `hmac-${'k'.repeat(40)}` };
const SESSION = 'clinic_test';
const PHONE = '+963980077050';
const CHAT = '963980077050@c.us';
let fake: FakeWaha;

const gatewayOf = (allowlist: ReadonlySet<string> | null = null, url = fake.url, timeoutMs = 300) =>
  new WhatsAppGateway(
    {
      containers: { platform: { url, ...KEYS }, clinics: { url, ...KEYS } },
      webhookHost: 'api.internal',
      allowlist,
    },
    { timeoutMs, typingMsPerChar: 0, qrPollMs: 1 },
  );

beforeEach(async () => {
  fake = await FakeWaha.start({ ...KEYS, now: Date.now, deliver: () => Promise.resolve(204) });
  await gatewayOf().startFresh('clinics', SESSION);
  fake.calls.length = 0;
});
afterEach(async () => {
  await fake.close();
});

const send = (
  gateway = gatewayOf(),
  to: { phoneE164: string; chat?: string } = { phoneE164: PHONE },
) => gateway.send('clinics', SESSION, to, 'مرحبا');

describe('sending', () => {
  it('is seen, typed and sent once, without a link preview', async () => {
    expect(await send()).toEqual({ kind: 'sent', key: expect.any(String) as unknown });
    expect(fake.calls.map((c) => c.path)).toEqual([
      '/api/sendSeen',
      '/api/startTyping',
      '/api/stopTyping',
      '/api/sendText',
    ]);
    expect(fake.sent()[0]?.body).toEqual({
      session: SESSION,
      chatId: CHAT,
      text: 'مرحبا',
      linkPreview: false,
    });
  });

  it.each([
    ['error463', { kind: 'refused_by_whatsapp', cause: 'restricted' }],
    ['error475', { kind: 'refused_by_whatsapp', cause: 'capped' }],
    // A fault that only mentions the number is no refusal.
    ['fault', { kind: 'failed' }],
  ] as const)('tells %s for what it is', async (mode, outcome) => {
    fake.sendMode = mode;
    expect(await send()).toEqual(outcome);
    expect(fake.sent()).toHaveLength(1);
  });

  it('calls a send that timed out unknown, and does not repeat it', async () => {
    fake.sendMode = 'hang';
    expect(await send()).toEqual({ kind: 'unknown' });
    expect(fake.sent()).toHaveLength(1);
  });

  it('calls a send that reached nobody failed, and says that nothing left (A-09-03)', async () => {
    const { url } = fake;
    await fake.close();
    expect(await send(gatewayOf(null, url))).toEqual({ kind: 'failed', notSent: true });
  });

  it('sends nothing to a phone outside the allowlist, whatever its chat', async () => {
    const gateway = gatewayOf(new Set(['+963980077051']));
    expect(await send(gateway)).toEqual({ kind: 'failed' });
    expect(await send(gateway, { phoneE164: PHONE, chat: '1@lid' })).toEqual({ kind: 'failed' });
    expect(fake.calls).toEqual([]);
    expect(await send(gatewayOf(new Set()))).toEqual({ kind: 'failed' });
    expect((await send(gateway, { phoneE164: '+963980077051' })).kind).toBe('sent');
  });
});

describe('sessions', () => {
  it('starts afresh, reads the QR and removes; twice is no failure', async () => {
    const gateway = gatewayOf();
    expect(await gateway.startFresh('clinics', SESSION)).toBe(true);
    expect(await gateway.qr('clinics', SESSION)).toMatchObject({ kind: 'value' });
    expect(await gateway.info('clinics', SESSION)).toMatchObject({ status: 'SCAN_QR_CODE' });
    await fake.scan(SESSION, PHONE);
    expect(await gateway.qr('clinics', SESSION)).toEqual({ kind: 'waiting' });
    expect(await gateway.remove('clinics', SESSION)).toBe(true);
    expect(await gateway.remove('clinics', SESSION)).toBe(true);
    expect(await gateway.info('clinics', SESSION)).toEqual({ kind: 'missing' });
  });

  it('is down, never missing, when nobody answers', async () => {
    const gateway = gatewayOf();
    fake.down = true;
    expect(await gateway.info('clinics', SESSION)).toEqual({ kind: 'down' });
    expect(await gateway.qr('clinics', SESSION)).toEqual({ kind: 'down' });
    expect(await gateway.remove('clinics', SESSION)).toBe(false);
    expect(await gateway.startFresh('clinics', SESSION)).toBe(false);
    expect(await gateway.phoneChatOf('clinics', SESSION, '1@lid')).toEqual({ kind: 'down' });
  });

  it('gives the phone behind a lid, or none; an unknown person is hidden, not a fault', async () => {
    const gateway = gatewayOf();
    fake.lids.set('1@lid', CHAT);
    fake.lids.set('2@lid', null);
    const chat = (lid: string, session = SESSION) => gateway.phoneChatOf('clinics', session, lid);
    expect(await chat('1@lid')).toEqual({ kind: 'answer', chat: CHAT });
    expect(await chat('2@lid')).toEqual({ kind: 'answer', chat: null });
    expect(await chat('1@lid', 'clinic_none')).toEqual({ kind: 'answer', chat: null });
  });
});
