// A stand-in for one WAHA container (ported from the S5 spike, spikes/s5-whatsapp/fake-waha): it
// answers the endpoints the API calls behind the same key, and emits signed webhooks in the shapes
// captured on the manual day. Its sessions move only as the real ones did: created and started they
// wait for a QR; a scan links them; a start on a failed one changes nothing. Tests drive the faults.
import { createHmac, randomBytes } from 'node:crypto';
import Fastify, { type FastifyReply } from 'fastify';
import {
  ackPayload,
  cappingBlock,
  type Envelope,
  type EventName,
  envelope,
  type InboundInput,
  inboundPayload,
  type Me,
  meOf,
  messageKey,
  type Payload,
  refusal,
  type SessionStatus,
  statusPayload,
} from './events.ts';

export type SendMode = 'ok' | 'error463' | 'error475' | 'hang' | 'fault';

export interface FakeSession {
  name: string;
  status: SessionStatus;
  statuses: { status: SessionStatus; timestamp: number }[];
  /** The account of the phone that scanned; null before a scan. */
  me: Me | null;
}

export interface FakeCall {
  method: string;
  path: string;
  body: Payload;
  /** The id a send returned. */
  messageId?: string;
}

/** Posts one webhook body to the API and returns its status. */
export type Deliver = (raw: string, headers: Record<string, string>) => Promise<number>;

export interface EmitOptions {
  /** Another key signs it; `null` sends no signature. */
  hmacKey?: string | null;
  /** The event's own time in ms; now by default. */
  at?: number;
}

export interface Emitted {
  status: number;
  raw: string;
}

export interface FakeWahaOptions {
  apiKey: string;
  hmacKey: string;
  now: () => number;
  deliver: Deliver;
}

export class FakeWaha {
  readonly calls: FakeCall[] = [];
  readonly sessions = new Map<string, FakeSession>();
  /** The phone chat behind each `@lid`; null when WhatsApp hides it. */
  readonly lids = new Map<string, string | null>();
  sendMode: SendMode = 'ok';
  /** Cuts every connection, as a stopped container does. */
  down = false;
  /** What happens at the gateway just before it forgets a session. */
  beforeRemove: ((name: string) => Promise<unknown>) | null = null;
  url = '';
  readonly #hung: (() => void)[] = [];
  readonly #app = Fastify({ logger: false });

  // Written out: the journeys' backend runs this file with plain Node, which only strips types.
  private readonly options: FakeWahaOptions;

  constructor(options: FakeWahaOptions) {
    this.options = options;
  }

  static async start(options: FakeWahaOptions): Promise<FakeWaha> {
    const fake = new FakeWaha(options);
    fake.#routes();
    fake.url = await fake.#app.listen({ host: '127.0.0.1', port: 0 });
    return fake;
  }

  async close(): Promise<void> {
    this.releaseHung();
    await this.#app.close();
  }

  releaseHung(): void {
    for (const release of this.#hung.splice(0)) release();
  }

  /** Every message sent, oldest first. */
  sent(): FakeCall[] {
    return this.calls.filter((c) => c.path === '/api/sendText');
  }

  session(name: string): FakeSession {
    const s = this.sessions.get(name);
    if (!s) throw new Error(`the fake has no session ${name}`);
    return s;
  }

  /** The phone `number` (E.164) scans the QR and works at once, as on the manual day. */
  scan(name: string, number: string): Promise<Emitted> {
    const s = this.session(name);
    if (s.status !== 'SCAN_QR_CODE' && s.status !== 'PASSKEY_REQUIRED') {
      throw new Error(`no QR to scan: ${s.status}`);
    }
    s.me = meOf(number.slice(1), `${String(this.sessions.size)}0077@lid`, this.#seconds());
    this.#move(s, 'WORKING');
    return this.emitStatus(name);
  }

  /** The phone removes the linked device: a logout, then nothing works until a person links. */
  logOut(name: string, options: EmitOptions = {}): Promise<Emitted> {
    this.#move(this.session(name), 'FAILED');
    return this.emitStatus(name, options);
  }

  /** WhatsApp's standing warning on the account, sent on every event until it is lifted. */
  warn(name: string, capping: 'NONE' | 'FIRST_WARNING' | 'CAPPED', options: EmitOptions = {}) {
    const s = this.session(name);
    if (!s.me) throw new Error('no account to warn');
    s.me = { ...s.me, messageCapping: cappingBlock(capping, this.#seconds()) };
    return this.emitStatus(name, options);
  }

  /** The reach-out lock, as `me` shows it. */
  lock(name: string, active: boolean): Promise<Emitted> {
    const s = this.session(name);
    if (!s.me) throw new Error('no account to lock');
    s.me = {
      ...s.me,
      reachoutTimelock: {
        enforcementType: 'DEFAULT',
        isActive: active,
        timeEnforcementEnds: active ? this.#seconds() + 86_400 : null,
      },
    };
    return this.emitStatus(name);
  }

  setStatus(name: string, status: SessionStatus): void {
    this.#move(this.session(name), status);
  }

  emitStatus(name: string, options: EmitOptions = {}): Promise<Emitted> {
    const s = this.session(name);
    const payload = statusPayload(name, s.status, s.statuses, {
      capping: s.status === 'WORKING',
      loggedOut: s.status === 'FAILED',
      nowSeconds: this.#seconds(),
    });
    return this.emit('session.status', name, payload, options);
  }

  inbound(name: string, input: InboundInput, options: EmitOptions = {}): Promise<Emitted> {
    const { event, payload } = inboundPayload(input, this.#seconds());
    return this.emit(event, name, payload, options);
  }

  /** A tick of one of our sends, naming the recipient's `@lid` chat when there is one. */
  ack(
    name: string,
    messageId: string,
    ack: number,
    of: { error?: number } & EmitOptions = {},
  ): Promise<Emitted> {
    const chat = /^true_(.+)_[0-9A-Za-z]+$/.exec(messageId)?.[1];
    const lidChat = [...this.lids].find(([, pn]) => pn !== null && pn === chat)?.[0];
    return this.emit('message.ack', name, ackPayload(messageId, ack, { ...of, lidChat }), of);
  }

  /** Signs and delivers one event as the container does. */
  async emit(
    event: EventName,
    name: string,
    payload: Payload,
    options: EmitOptions = {},
  ): Promise<Emitted> {
    const me = this.sessions.get(name)?.me ?? null;
    const at = options.at ?? this.options.now();
    const body: Envelope = envelope(event, name, me, payload, at);
    return this.deliver(JSON.stringify(body), options);
  }

  /** Delivers a raw body again, or one a test made. */
  async deliver(raw: string, { hmacKey }: EmitOptions = {}): Promise<Emitted> {
    const key = hmacKey === undefined ? this.options.hmacKey : hmacKey;
    const status = await this.options.deliver(raw, {
      'content-type': 'application/json',
      'x-webhook-request-id': `req_${randomBytes(12).toString('hex')}`,
      'x-webhook-timestamp': String(this.options.now()),
      ...(key === null
        ? {}
        : {
            'x-webhook-hmac': createHmac('sha512', key).update(raw).digest('hex'),
            'x-webhook-hmac-algorithm': 'sha512',
          }),
    });
    return { status, raw };
  }

  #seconds(): number {
    return Math.floor(this.options.now() / 1000);
  }

  #move(s: FakeSession, status: SessionStatus): void {
    s.status = status;
    s.statuses = [...s.statuses, { status, timestamp: this.options.now() }].slice(-3);
  }

  #record(method: string, path: string, body: Payload = {}): FakeCall {
    const call: FakeCall = { method, path, body };
    this.calls.push(call);
    return call;
  }

  #find(name: unknown, reply: FastifyReply): FakeSession | undefined {
    const s = typeof name === 'string' ? this.sessions.get(name) : undefined;
    if (!s) void reply.code(404).send({ message: 'Session not found', statusCode: 404 });
    return s;
  }

  #routes(): void {
    const app = this.#app;
    const info = (s: FakeSession) => ({ name: s.name, status: s.status, config: {}, me: s.me });
    app.addHook('onRequest', async (request, reply) => {
      if (this.down) {
        reply.hijack();
        request.raw.socket.destroy();
        return reply;
      }
      if (request.headers['x-api-key'] !== this.options.apiKey) {
        return reply.code(401).send({ message: 'Unauthorized', statusCode: 401 });
      }
      return undefined;
    });
    app.post<{ Body: { name: string; start: boolean } }>('/api/sessions', (req, reply) => {
      const { name } = req.body;
      this.#record('POST', '/api/sessions', req.body);
      if (this.sessions.has(name)) return reply.code(422).send({ message: 'exists' });
      const s: FakeSession = { name, status: 'STOPPED', statuses: [], me: null };
      this.sessions.set(name, s);
      this.#move(s, 'STARTING');
      this.#move(s, 'SCAN_QR_CODE');
      return reply.code(201).send(info(s));
    });
    app.get<{ Params: { name: string } }>('/api/sessions/:name', (req, reply) => {
      this.#record('GET', '/api/sessions/:name', { session: req.params.name });
      const s = this.#find(req.params.name, reply);
      return s ? reply.send(info(s)) : reply;
    });
    app.delete<{ Params: { name: string } }>('/api/sessions/:name', async (req, reply) => {
      this.#record('DELETE', '/api/sessions/:name', { session: req.params.name });
      await this.beforeRemove?.(req.params.name);
      return this.sessions.delete(req.params.name)
        ? reply.code(200).send()
        : reply.code(404).send({ message: 'Session not found', statusCode: 404 });
    });
    app.get<{ Params: { name: string } }>('/api/:name/auth/qr', (req, reply) => {
      this.#record('GET', '/api/:name/auth/qr', { session: req.params.name });
      const s = this.#find(req.params.name, reply);
      if (!s) return reply;
      return s.status === 'SCAN_QR_CODE'
        ? reply.send({ value: `fake-qr-${randomBytes(8).toString('hex')}` })
        : reply.code(422).send({ message: 'Not in SCAN_QR_CODE' });
    });
    app.get<{ Params: { name: string; lid: string } }>('/api/:name/lids/:lid', (req, reply) => {
      const { name, lid } = req.params;
      this.#record('GET', '/api/:name/lids/:lid', { session: name, lid });
      return this.#find(name, reply) ? reply.send({ lid, pn: this.lids.get(lid) ?? null }) : reply;
    });
    for (const path of ['/api/sendSeen', '/api/startTyping', '/api/stopTyping']) {
      app.post<{ Body: Payload }>(path, (req, reply) => {
        this.#record('POST', path, req.body);
        return this.#find(req.body['session'], reply) ? reply.code(201).send({}) : reply;
      });
    }
    app.post<{ Body: Payload }>('/api/sendText', async (req, reply) => {
      const call = this.#record('POST', '/api/sendText', req.body);
      if (!this.#find(req.body['session'], reply)) return reply;
      if (this.sendMode === 'error463') return reply.code(500).send(refusal(463));
      if (this.sendMode === 'error475') return reply.code(500).send(refusal(475));
      if (this.sendMode === 'fault') return reply.code(500).send({ message: 'oops 463' });
      if (this.sendMode === 'hang') {
        await new Promise<void>((resolve) => {
          this.#hung.push(resolve);
        });
      }
      call.messageId = `true_${String(req.body['chatId'])}_${messageKey()}`;
      return reply.code(201).send({ id: call.messageId, ack: 1 });
    });
  }
}
