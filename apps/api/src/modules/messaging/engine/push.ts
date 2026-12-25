// Firebase Cloud Messaging, HTTP v1 (spec A-09 criterion 11; ADR-0038): one visible notification per
// device, at high priority on the "مواعيد" channel, collapsed per appointment, gone once what it says
// is over. It says only which kind of news waits in the app: no name, time or place passes through
// the push service. An answer of 200 is not delivery: only the app's receipt is. A send whose
// outcome is unknown is not repeated. Nothing of a request or an answer is logged or thrown.
import { createSign } from 'node:crypto';
import type { MessageEventKey } from '@shifa/db';
import type { PushConfig } from '../../../config/push.ts';

export type PushOutcome = 'sent' | 'dead' | 'failed';

export interface PushMessage {
  token: string;
  messageId: string;
  event: MessageEventKey;
  /** What it is about: an offline phone keeps only the newest of it. */
  subjectId: string;
  /** Nothing arrives after it. */
  endsAt: Date;
}

export interface PushOptions {
  timeoutMs?: number;
  /** Tests point these at their fake. */
  tokenUrl?: string;
  sendUrl?: string;
}

/** The Android channel "مواعيد", which the app creates (A-11). */
export const PUSH_CHANNEL = 'appointments';

const TITLES: Record<MessageEventKey, string> = {
  booked: 'تم حجز موعد',
  moved: 'تغيّر وقت موعد',
  cancelled: 'أُلغي موعد',
  reminder: 'تذكير بموعد',
  reminder_soon: 'اقترب موعد',
  delay: 'تأخر موعد اليوم',
  delay_cleared: 'موعد اليوم في وقته',
  follow_up: 'حان وقت المتابعة',
  installment: 'تذكير بقسط',
  request_accepted: 'قُبل طلب الموعد',
  request_declined: 'لم يُقبل طلب الموعد',
  request_unanswered: 'لم يصل جواب العيادة',
};
const BODY = 'افتح التطبيق لقراءة رسالة العيادة.';

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const DAY_S = 86_400;

/** The body of one send. */
export function pushBody(message: PushMessage, now: Date) {
  const left = Math.floor((message.endsAt.getTime() - now.getTime()) / 1000);
  return {
    message: {
      token: message.token,
      notification: { title: TITLES[message.event], body: BODY },
      data: { messageId: message.messageId },
      android: {
        priority: 'HIGH',
        collapse_key: `appt_${message.subjectId}`,
        ttl: `${String(Math.min(Math.max(left, 0), 28 * DAY_S))}s`,
        notification: { channel_id: PUSH_CHANNEL },
      },
      fcm_options: { analytics_label: message.event },
    },
  };
}

const b64 = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
const record = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {};

export class PushService {
  #access: { token: string; until: number } | null = null;
  readonly #timeoutMs: number;
  readonly #tokenUrl: string;
  readonly #sendUrl: string;

  constructor(
    private readonly config: PushConfig,
    options: PushOptions = {},
  ) {
    this.#timeoutMs = options.timeoutMs ?? 10_000;
    this.#tokenUrl = options.tokenUrl ?? 'https://oauth2.googleapis.com/token';
    this.#sendUrl =
      options.sendUrl ?? `https://fcm.googleapis.com/v1/projects/${config.projectId}/messages:send`;
  }

  async send(message: PushMessage, now: Date): Promise<PushOutcome> {
    const access = await this.#token();
    if (access === null) return 'failed';
    const answer = await this.#post(this.#sendUrl, JSON.stringify(pushBody(message, now)), {
      authorization: `Bearer ${access}`,
      'content-type': 'application/json; charset=utf-8',
    });
    if (answer === null) return 'failed';
    if (answer.ok) return 'sent';
    const details = record(record(answer.json)['error'])['details'];
    const gone = (Array.isArray(details) ? details : []).some(
      (d) => record(d)['errorCode'] === 'UNREGISTERED',
    );
    return gone ? 'dead' : 'failed';
  }

  /** The service account's access token, renewed a minute before its end. */
  async #token(): Promise<string | null> {
    const now = Date.now();
    if (this.#access !== null && this.#access.until > now) return this.#access.token;
    const iat = Math.floor(now / 1000);
    const claims = { iss: this.config.clientEmail, scope: SCOPE, aud: this.#tokenUrl, iat };
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ ...claims, exp: iat + 3600 })}`;
    const signature = createSign('RSA-SHA256').update(unsigned).sign(this.config.privateKey);
    const answer = await this.#post(
      this.#tokenUrl,
      new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${unsigned}.${signature.toString('base64url')}`,
      }).toString(),
      { 'content-type': 'application/x-www-form-urlencoded' },
    );
    const { access_token: token, expires_in: seconds } = record(answer?.ok ? answer.json : null);
    if (typeof token !== 'string' || typeof seconds !== 'number') return null;
    this.#access = { token, until: now + (seconds - 60) * 1000 };
    return token;
  }

  async #post(
    url: string,
    body: string,
    headers: Record<string, string>,
  ): Promise<{ ok: boolean; json: unknown } | null> {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
      const json: unknown = await res.json().catch(() => null);
      return { ok: res.ok, json };
    } catch {
      return null;
    }
  }
}
