// Calls to the WAHA containers (ADR-0036): one per role, over the private network with the
// container's key. Every call has a time limit and one of four outcomes; a send whose outcome is
// unknown is never repeated. Nothing of a request or an answer is logged or thrown.
import type { WhatsAppContainer } from '@shifa/contracts';
import type { WhatsAppConfig } from '../../config/whatsapp.ts';
import { chatOfPhone, messageKeyOf, refusalCode } from './gateway-events.ts';

export const PLATFORM_SESSION = 'platform';

/** The gateway's name of a clinic's session, made from its id: no lookup across clinics. */
export const sessionOf = (tenantId: string): string => `clinic_${tenantId.replaceAll('-', '')}`;

/** The clinic a session's name stands for; null for any other name. */
export function tenantOfSession(session: string): string | null {
  const m = /^clinic_([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/.exec(
    session,
  );
  return m ? m.slice(1).join('-') : null;
}

type Answer =
  | { kind: 'ok'; json: Record<string, unknown> }
  | { kind: 'http'; status: number; text: string }
  /** Nothing was sent. */
  | { kind: 'refused' }
  /** Cut or timed out: what happened is unknown. */
  | { kind: 'unknown' };

export type SessionInfo =
  | { kind: 'found'; status: string; me: unknown }
  | { kind: 'missing' }
  | { kind: 'down' };

export type SendOutcome =
  | { kind: 'sent'; key: string | null }
  | { kind: 'refused_by_whatsapp'; cause: 'restricted' | 'capped' }
  /** `notSent`: nobody answers at the gateway, so nothing left. */
  | { kind: 'failed'; notSent?: true }
  /** May have been sent: never sent again. */
  | { kind: 'unknown' };

export interface GatewayOptions {
  timeoutMs?: number;
  /** Typing shown before a message, per character and at most. */
  typingMsPerChar?: number;
  typingMsMax?: number;
  /** Between two tries while the gateway prepares a QR. */
  qrPollMs?: number;
}

const enc = encodeURIComponent;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class WhatsAppGateway {
  readonly #timeoutMs: number;
  readonly #typing: { perChar: number; max: number };
  readonly #qrPollMs: number;

  constructor(
    private readonly config: WhatsAppConfig,
    options: GatewayOptions = {},
  ) {
    this.#timeoutMs = options.timeoutMs ?? 10_000;
    this.#typing = { perChar: options.typingMsPerChar ?? 40, max: options.typingMsMax ?? 4000 };
    this.#qrPollMs = options.qrPollMs ?? 500;
  }

  async #call(
    container: WhatsAppContainer,
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    body?: Record<string, unknown>,
  ): Promise<Answer> {
    const { url, apiKey } = this.config.containers[container];
    try {
      const res = await fetch(`${url}${path}`, {
        method,
        headers: {
          'x-api-key': apiKey,
          accept: 'application/json',
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : null,
        redirect: 'error',
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
      const text = await res.text();
      if (!res.ok) return { kind: 'http', status: res.status, text };
      const parsed: unknown = text === '' ? {} : JSON.parse(text);
      const json =
        parsed !== null && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      return { kind: 'ok', json };
    } catch (err) {
      const cause = (err as { cause?: { code?: unknown } } | null)?.cause?.code;
      return cause === 'ECONNREFUSED' || cause === 'ENOTFOUND'
        ? { kind: 'refused' }
        : { kind: 'unknown' };
    }
  }

  async info(container: WhatsAppContainer, session: string): Promise<SessionInfo> {
    const answer = await this.#call(container, 'GET', `/api/sessions/${enc(session)}`);
    if (answer.kind === 'http' && answer.status === 404) return { kind: 'missing' };
    if (answer.kind !== 'ok' || typeof answer.json['status'] !== 'string') return { kind: 'down' };
    return { kind: 'found', status: answer.json['status'], me: answer.json['me'] ?? null };
  }

  /** Logs the session out and forgets it; true also when there was none. */
  async remove(container: WhatsAppContainer, session: string): Promise<boolean> {
    const answer = await this.#call(container, 'DELETE', `/api/sessions/${enc(session)}`);
    return answer.kind === 'ok' || (answer.kind === 'http' && answer.status === 404);
  }

  /** A new session that waits for a phone, in place of any earlier one of that name. */
  async startFresh(container: WhatsAppContainer, session: string): Promise<boolean> {
    if (!(await this.remove(container, session))) return false;
    const made = await this.#call(container, 'POST', '/api/sessions', {
      name: session,
      start: true,
    });
    return made.kind === 'ok';
  }

  /** The QR's text now; `waiting` while there is none (just started, or just scanned). */
  async qr(
    container: WhatsAppContainer,
    session: string,
  ): Promise<{ kind: 'value'; value: string } | { kind: 'waiting' } | { kind: 'down' }> {
    for (let attempt = 0; ; attempt += 1) {
      const answer = await this.#call(container, 'GET', `/api/${enc(session)}/auth/qr?format=raw`);
      if (answer.kind === 'ok') {
        const value = answer.json['value'];
        if (typeof value === 'string' && value !== '') return { kind: 'value', value };
      } else if (answer.kind !== 'http' || answer.status >= 500) {
        return { kind: 'down' };
      }
      if (attempt >= 5) return { kind: 'waiting' };
      await pause(this.#qrPollMs);
    }
  }

  /** The phone behind a `@lid` chat: null when WhatsApp hides it; `down` when nobody answered. */
  async phoneChatOf(
    container: WhatsAppContainer,
    session: string,
    lid: string,
  ): Promise<{ kind: 'answer'; chat: string | null } | { kind: 'down' }> {
    const answer = await this.#call(container, 'GET', `/api/${enc(session)}/lids/${enc(lid)}`);
    if (answer.kind === 'ok') {
      const pn = answer.json['pn'];
      return { kind: 'answer', chat: typeof pn === 'string' && pn !== '' ? pn : null };
    }
    // Only an answer that says "no such person" is one: a key or a route at fault must be retried.
    if (answer.kind === 'http' && answer.status === 404) return { kind: 'answer', chat: null };
    return { kind: 'down' };
  }

  /** Whether this phone may receive a message here (outside production: the allowlist, MSG-32). */
  mayReceive(phoneE164: string): boolean {
    return this.config.allowlist === null || this.config.allowlist.has(phoneE164);
  }

  /**
   * One message (ADR-0036): seen, typing for a time that grows with its length, then the send.
   * `replyTo` quotes the message it answers, in the chat that message came from.
   */
  async send(
    container: WhatsAppContainer,
    session: string,
    to: { phoneE164: string; chat?: string; replyTo?: string },
    text: string,
  ): Promise<SendOutcome> {
    if (!this.mayReceive(to.phoneE164)) return { kind: 'failed' };
    const chatId = to.chat ?? chatOfPhone(to.phoneE164);
    const chat = { session, chatId };
    const seen = await this.#call(container, 'POST', '/api/sendSeen', chat);
    // Nobody there: the message itself was never handed over.
    if (seen.kind === 'refused' || seen.kind === 'unknown')
      return { kind: 'failed', notSent: true };
    await this.#call(container, 'POST', '/api/startTyping', chat);
    await pause(Math.min(text.length * this.#typing.perChar, this.#typing.max));
    await this.#call(container, 'POST', '/api/stopTyping', chat);
    const answer = await this.#call(container, 'POST', '/api/sendText', {
      ...chat,
      text,
      linkPreview: false,
      ...(to.replyTo === undefined ? {} : { reply_to: to.replyTo }),
    });
    if (answer.kind === 'ok') {
      const id = answer.json['id'];
      return { kind: 'sent', key: typeof id === 'string' ? messageKeyOf(id) : null };
    }
    if (answer.kind === 'http') {
      const cause = refusalCode(answer.text);
      return cause === null ? { kind: 'failed' } : { kind: 'refused_by_whatsapp', cause };
    }
    return answer.kind === 'refused' ? { kind: 'failed', notSent: true } : { kind: 'unknown' };
  }
}
