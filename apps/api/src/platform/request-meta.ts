// What a handler may know about the request beyond its validated params, query and body: the
// generated request id, the visitor's address (trusted-proxies.ts), the user agent and cookies, and a
// way to set a cookie on the reply. One parameter decorator, so handlers never take `@Req()`; the
// contract check knows it (routes.ts) and refuses every other own decorator.
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { PATIENT_DEVICE_HEADER, PATIENT_DEVICE_SECRET } from '@shifa/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';

export interface RequestMeta {
  /** The id the API generated for this request (never the client's). */
  requestId: string;
  /** What a trusted proxy says it saw, else the socket's address (docs/process/edge.md). */
  ip: string;
  userAgent: string | undefined;
  /**
   * The credential of `Authorization: Screen <token>` (a waiting-room screen's device token,
   * A-05-06), or undefined. Never logged.
   */
  screenToken: string | undefined;
  /** The Host header, as sent (the webhook's private host, A-09-02). */
  host: string | undefined;
  /** The signature of a gateway's webhook (`X-Webhook-Hmac`, A-09-02). Never logged. */
  webhookSignature: string | undefined;
  /** The patient app's session, of `Authorization: Patient <token>` (A-11b-04). Never logged. */
  patientToken: string | undefined;
  /** The secret of the app's phone that proves a number, in place of the cookie. Never logged. */
  patientDevice: string | undefined;
  /** `Range` and `If-Range`, as sent (a download that goes on, A-12-04). */
  range: { asked: string | undefined; ifRange: string | undefined };
  /** Value of one cookie, or undefined. */
  cookie(name: string): string | undefined;
  /** Adds one Set-Cookie line to the reply. */
  setCookie(line: string): void;
  /**
   * Names what a GET answers with. The same name in `If-None-Match` turns the 200 into a 304 without
   * its body (answers.ts, A-10-02).
   */
  setEtag(value: string): void;
  /** The answer is these bytes (both in it) of `size`: its 200 leaves as 206 (answers.ts). */
  setContentRange(from: number, to: number, size: number): void;
  /** The name a browser saves the answer under: ASCII, never personal data. */
  setDownloadName(name: string): void;
  /** An info line on the request's logger (ids and enum words only; never values from input). */
  logInfo(fields: Record<string, string | number | boolean | null>, message: string): void;
}

/** Cookies of a Cookie header (first value wins; malformed encodings are kept as sent). */
export function parseCookies(header: string | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const part of (header ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at <= 0) continue;
    const name = part.slice(0, at).trim();
    if (cookies.has(name)) continue;
    const raw = part.slice(at + 1).trim();
    try {
      cookies.set(name, decodeURIComponent(raw));
    } catch {
      cookies.set(name, raw);
    }
  }
  return cookies;
}

/** The token of `Authorization: Patient <token>`, or undefined. */
export const patientTokenOf = (authorization: string | undefined): string | undefined =>
  /^Patient ([^\s]{1,512})$/.exec(authorization ?? '')?.[1];

/** Factory of @ClientRequest(); exported so the contract check can recognise it. */
export function requestMetaFactory(_data: unknown, context: ExecutionContext): RequestMeta {
  const http = context.switchToHttp();
  const request = http.getRequest<FastifyRequest>();
  const reply = http.getResponse<FastifyReply>();
  const cookieHeader = request.headers.cookie;
  const userAgent = request.headers['user-agent'];
  const authorization = request.headers.authorization;
  const screen =
    typeof authorization === 'string' ? /^Screen ([^\s]{1,512})$/.exec(authorization) : null;
  const signature = request.headers['x-webhook-hmac'];
  const device = request.headers[PATIENT_DEVICE_HEADER];
  return {
    requestId: request.id,
    ip: request.ip,
    userAgent: typeof userAgent === 'string' ? userAgent : undefined,
    screenToken: screen?.[1],
    host: request.headers.host,
    webhookSignature: typeof signature === 'string' ? signature : undefined,
    patientToken: patientTokenOf(authorization),
    patientDevice:
      typeof device === 'string' && PATIENT_DEVICE_SECRET.test(device) ? device : undefined,
    range: { asked: request.headers.range, ifRange: request.headers['if-range']?.toString() },
    cookie: (name) => parseCookies(cookieHeader).get(name),
    setCookie: (line) => {
      void reply.header('set-cookie', line);
    },
    setEtag: (value) => {
      void reply.header('etag', `"${value}"`);
    },
    setContentRange: (from, to, size) => {
      void reply.header('content-range', `bytes ${String(from)}-${String(to)}/${String(size)}`);
    },
    setDownloadName: (name) => {
      if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new Error('a download has a plain name');
      void reply.header('content-disposition', `attachment; filename="${name}"`);
    },
    logInfo: (fields, message) => {
      request.log.info(fields, message);
    },
  };
}

/** Handler parameter: request id, address, user agent, cookies and setCookie(). */
export const ClientRequest = createParamDecorator(requestMetaFactory);
