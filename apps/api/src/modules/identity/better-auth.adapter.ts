// The production AuthPort (A-01a criterion 15): the `__Host-shifa.sid` cookie (or a support tab's
// `__Host-shifa.support` first, A-02-05), its signature
// checked before any lookup, the session loaded on the shifa_auth pool with the idle and absolute
// limits, and the principal built from the active tenant's memberships. Contract: access/auth.port.ts.
import { HttpException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  type Authenticating,
  type AuthPort,
  type Principal,
  SessionExpiredError,
} from '../../access/index.ts';
import { errorClass, isUnavailable } from '../../platform/errors.ts';
import { parseCookies } from '../../platform/request-meta.ts';
import {
  CLEAR_SUPPORT_COOKIE,
  SESSION_COOKIE,
  SUPPORT_COOKIE,
  verifySessionCookie,
} from './session-cookie.ts';
import { SessionsService } from './sessions.service.ts';
import { IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

/** Any failure while authenticating: a fixed message, no cause (no token, cookie or phone). */
export class AuthAdapterError extends Error {
  override name = 'AuthAdapterError';
  constructor() {
    super('authentication failed');
  }
}

@Injectable()
export class BetterAuthAdapter implements AuthPort {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
    @Inject(IDENTITY_CONFIG) private readonly secrets: IdentitySecrets,
  ) {}

  async authenticate(
    request: FastifyRequest,
    { background }: Authenticating = { background: false },
  ): Promise<Principal | null> {
    const cookies = parseCookies(request.headers.cookie);
    // A support tab (A-02-05, ADR-0050): its own cookie comes first. Once its session row is gone
    // the cookie is ignored when the browser also holds a clinic session; alone, it answers
    // `session_expired` (`ended`) and is cleared (review 7).
    const support = verifySessionCookie(cookies.get(SUPPORT_COOKIE), this.secrets.betterAuthSecret);
    if (support !== null) {
      const principal = await this.#lookup(request, support, background);
      if (principal !== null) return principal;
    }
    const token = verifySessionCookie(cookies.get(SESSION_COOKIE), this.secrets.betterAuthSecret);
    if (token === null && support !== null) {
      throw new SessionExpiredError('ended', undefined, CLEAR_SUPPORT_COOKIE);
    }
    // A missing or forged cookie is anonymous: 401 `unauthorized`, no reason.
    if (token === null) return null;
    const principal = await this.#lookup(request, token, background);
    // A genuine cookie whose session is gone was ended elsewhere (another device, the owner,
    // the super admin, a change of password) or cleaned after its limit: `ended` (A-01-09).
    if (principal === null) throw new SessionExpiredError('ended');
    return principal;
  }

  async #lookup(
    request: FastifyRequest,
    token: string,
    background: boolean,
  ): Promise<Principal | null> {
    try {
      return await this.sessions.authenticate(token, request.id, background);
    } catch (err) {
      if (err instanceof HttpException) throw err;
      // Class and SQLSTATE only: an error's message or cause may quote the token.
      request.log.error({ err: errorClass(err) }, 'session lookup failed');
      // Every request passes here first: the database away must say so (503, OD-242), or no
      // reception device ever turns offline. Still without a cause.
      if (isUnavailable(err)) throw new ServiceUnavailableException();
      throw new AuthAdapterError();
    }
  }
}
