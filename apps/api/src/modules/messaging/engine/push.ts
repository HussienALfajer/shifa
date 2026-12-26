// Firebase Cloud Messaging, HTTP v1 (spec A-09 criterion 11, spec A-11b criteria 16 to 18, 29, 58; ADR-0038):
// one visible notification per device, at high priority on the "مواعيد" channel, collapsed per subject,
// gone once what it says is over; or a silent one, which only tells the app to look again. It says only
// which kind of news waits in the app, and ids to open: no name, time or place passes through the push
// service. An answer of 200 is not delivery: only the app's receipt is. A send whose outcome is unknown
// is not repeated. Nothing of a request or an answer is logged or thrown.
import { createSign } from 'node:crypto';
import type { AppNewsKind, MessageEventKey } from '@shifa/db';
import type { PushConfig } from '../../../config/push.ts';
import { derivedId } from '../../../platform/derived-id.ts';

export type PushOutcome = 'sent' | 'dead' | 'failed';

/** What a push may tell: a clinic's message, news of the app's own, or a try. */
export type VisiblePush =
  | MessageEventKey
  | Exclude<AppNewsKind, 'turn' | 'turn_over'>
  | 'new_device'
  | 'opening_asked'
  | 'deletion_asked'
  | 'test';
/** `turn`: the live turn moved; `turn_over`: take its notifications away. */
export type SilentPush = 'turn' | 'turn_over';

export interface PushAbout {
  /** What it is about: an offline phone keeps only the newest of it. */
  subject: string;
  /** Nothing arrives after it. */
  endsAt: Date;
  appointmentId?: string | undefined;
  /** The release of a new paper, which is the paper's id in the app. */
  paperId?: string | undefined;
  /** The appointment's version when a reminder was written: «تأكيد» sends it back. */
  updatedAt?: string | undefined;
  /** Of `deletion_asked`: it waits no more, and opening the app stops nothing. */
  hasBegun?: boolean | undefined;
}

export type PushMessage = PushAbout &
  (
    | {
        event: VisiblePush;
        /** The line's id in the account's inbox. */
        messageId: string;
      }
    | { event: SilentPush }
  );

export interface PushOptions {
  timeoutMs?: number;
  /** Tests point these at their fake. */
  tokenUrl?: string;
  sendUrl?: string;
}

/** The Android channel "مواعيد", which the app creates (A-11). */
export const PUSH_CHANNEL = 'appointments';

/** The app writes better words from its inbox; these show when it could not. */
const TITLES: Record<VisiblePush, string> = {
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
  turn_near: 'اقترب الدور',
  turn_called: 'حان الدور، تفضّل',
  turn_back: 'عاد الدور إلى السير',
  leave_now: 'حان وقت الانطلاق',
  paper_ready: 'ورقة جديدة من العيادة',
  access_changed: 'تغيّر الاطلاع على ملف',
  chart_phone_changed: 'تغيّر رقم ملف لدى العيادة',
  new_device: 'دخول من جهاز جديد',
  opening_asked: 'هاتف جديد يطلب فتح حسابك',
  deletion_asked: 'طُلب حذف حسابك',
  test: 'إشعار تجريبي',
};
const BODY = 'افتح التطبيق لقراءة التفاصيل.';
const BODIES: Partial<Record<VisiblePush, string>> = {
  opening_asked:
    'إن لم تطلب ذلك فافتح التطبيق ليتوقف الطلب. وإن طلبته فلا تفتح التطبيق على هذا الهاتف قبل أن يُفتح الحساب على الآخر.',
  deletion_asked:
    'إن لم تطلب ذلك فافتح التطبيق ليتوقف الطلب. وإن طلبته فلا تفتح التطبيق على هذا الهاتف قبل أن تؤكد الحذف.',
  test: 'وصل الإشعار إلى هاتفك.',
};
/** A deletion that waits for nothing: the phone is signed out, so the app cannot write better words. */
const DELETION_BEGUN = {
  title: 'بدأ حذف حسابك',
  body: 'إن لم تطلب ذلك فسجّل الدخول من جديد لتسترجعه.',
};

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const DAY_S = 86_400;

/** The line of a message or a piece of news in one account's inbox: the same id, always. */
export const inboxLineId = (accountId: string, sourceId: string): string =>
  derivedId(`inbox:${accountId}:${sourceId}`);

/** The body of one send. */
export function pushBody(token: string, message: PushMessage, now: Date) {
  const left = Math.floor((message.endsAt.getTime() - now.getTime()) / 1000);
  const { event, appointmentId, paperId, updatedAt } = message;
  const data = {
    event,
    ...('messageId' in message ? { messageId: message.messageId } : {}),
    ...(appointmentId === undefined ? {} : { appointmentId }),
    ...(paperId === undefined ? {} : { paperId }),
    ...(updatedAt === undefined ? {} : { updatedAt }),
  };
  const android = {
    priority: 'HIGH',
    collapse_key: 'messageId' in message ? message.subject : `live_${message.subject}`,
    ttl: `${String(Math.min(Math.max(left, 0), 28 * DAY_S))}s`,
  };
  const fcm_options = { analytics_label: event };
  if (!('messageId' in message)) return { message: { token, data, android, fcm_options } };
  const notification =
    message.event === 'deletion_asked' && message.hasBegun === true
      ? DELETION_BEGUN
      : { title: TITLES[message.event], body: BODIES[message.event] ?? BODY };
  // The app replaces it by its tag, once it has read the line.
  const shown = { channel_id: PUSH_CHANNEL, tag: message.messageId };
  return {
    message: {
      token,
      notification,
      data,
      android: { ...android, notification: shown },
      fcm_options,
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

  /** `to`: the device's token, never logged. */
  async send(to: string, message: PushMessage, now: Date): Promise<PushOutcome> {
    const access = await this.#token();
    if (access === null) return 'failed';
    const answer = await this.#post(this.#sendUrl, JSON.stringify(pushBody(to, message, now)), {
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
