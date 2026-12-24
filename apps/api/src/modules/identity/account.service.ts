// The signed-in person's own account (A-01a criteria 10a, 10b; OD-92): their profile, and the
// change of their password. The current password is checked by `PasswordCheck`, under the sign-in's
// locks. On success, in one transaction: the hash replaced, every other session ended
// (`password_changed`) and the change audited; then this session is rotated, keeping its clinic, its
// absolute limit and its second factor.
import { Inject, Injectable } from '@nestjs/common';
import type { MyProfile, SessionView } from '@shifa/contracts';
import { type AuthDb, session, user } from '@shifa/db';
import { hashPassword } from 'better-auth/crypto';
import { and, eq, ne, sql } from 'drizzle-orm';
import { type Principal, SessionExpiredError } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { setPassword } from './accounts.ts';
import { IdentityAudit } from './identity-audit.ts';
import { type AttemptMeta, PasswordCheck } from './password-check.ts';
import { checkPasswordRules, passwordError } from './password-rules.ts';
import { SessionIssuer } from './session-issuer.ts';
import { SessionsService } from './sessions.service.ts';
import { AUTH_DB } from './tokens.ts';

@Injectable()
export class AccountService {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PasswordCheck) private readonly passwords: PasswordCheck,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
    @Inject(SessionsService) private readonly sessions: SessionsService,
    @Inject(SessionIssuer) private readonly issuer: SessionIssuer,
  ) {}

  /** The caller's own row only: the id comes from the principal, never from the request. */
  async profile(principal: Principal): Promise<MyProfile> {
    const [row] = await this.authDb.withAuth((tx) =>
      tx
        .select({ name: user.name, phone: user.phoneNumber, verifiedAt: user.phoneVerifiedAt })
        .from(user)
        .where(eq(user.id, principal.userId)),
    );
    if (!row) throw new SessionExpiredError();
    return {
      userId: principal.userId,
      name: row.name,
      phoneE164: row.phone ?? '',
      phoneVerifiedAt: row.verifiedAt?.toISOString() ?? null,
    };
  }

  async changePassword(
    principal: Principal,
    currentPassword: string,
    newPassword: string,
    meta: AttemptMeta,
  ): Promise<{ view: SessionView; cookie: string }> {
    const ids = {
      actorId: principal.userId,
      targetId: principal.userId,
      requestId: meta.requestId,
    };
    const phone = await this.passwords.verify(
      principal,
      currentPassword,
      { event: 'auth.password_change_failed' },
      meta,
    );

    if (newPassword === currentPassword) throw new ApiError(400, 'password_unchanged');
    const problem = checkPasswordRules(newPassword, phone);
    if (problem) throw passwordError(problem);

    const hash = await hashPassword(newPassword);
    const now = this.clock.now();
    const current = principal.sessionId;
    await this.authDb.withAuth(async (tx) => {
      // Two changes by one person at once run one after the other; the second finds its
      // session ended by the first and changes nothing (review N4).
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended('shifa.password:' || ${principal.userId}, 0))`,
      );
      const [own] = current
        ? await tx.select({ id: session.id }).from(session).where(eq(session.id, current))
        : [];
      if (!own) throw new SessionExpiredError();
      await setPassword(tx, principal.userId, hash, now);
      const ended = await tx
        .delete(session)
        .where(
          and(eq(session.userId, principal.userId), current ? ne(session.id, current) : undefined),
        )
        .returning({ id: session.id });
      for (const row of ended) {
        await this.audit.record(
          { event: 'auth.session_ended', data: { reason: 'password_changed' } },
          { ...ids, targetId: row.id },
          tx,
        );
      }
      await this.audit.record({ event: 'auth.password_changed' }, ids, tx);
    });

    const issued = await this.issuer.rotate(
      principal,
      meta.requestId,
      principal.mfa === 'verified',
    );
    const next = await this.sessions.authenticate(issued.token, meta.requestId);
    if (!next) throw new Error('the rotated session was not found');
    return { view: await this.sessions.view(next), cookie: issued.cookie };
  }
}
