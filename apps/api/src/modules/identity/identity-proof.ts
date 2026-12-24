// The signed-in person proves again that it is they (spec A-12 criterion 31): their password, then a
// code of their authenticator that was never used, both under the sign-in's own locks. An open
// session is not enough to take a clinic's data away. A recovery code does not do.
import { Inject, Injectable } from '@nestjs/common';
import type { AuthDb } from '@shifa/db';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { IdentityAudit } from './identity-audit.ts';
import { lockError, lockRow, MfaAttempts } from './mfa-attempts.ts';
import { type AttemptMeta, PasswordCheck } from './password-check.ts';
import { AUTH_DB } from './tokens.ts';

@Injectable()
export class IdentityProof {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PasswordCheck) private readonly passwords: PasswordCheck,
    @Inject(MfaAttempts) private readonly attempts: MfaAttempts,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {}

  /** 401 `invalid_credentials` or `invalid_code`, 403 `mfa_required`, 429 while a lock stands. */
  async require(
    principal: Principal,
    { password, code }: { password: string; code: string },
    meta: AttemptMeta,
  ): Promise<void> {
    if (principal.mfa !== 'verified') throw new ApiError(403, 'mfa_required');
    const of = (factor: 'password' | 'code') =>
      ({ event: 'auth.proof_failed', data: { factor } }) as const;
    await this.passwords.verify(principal, password, of('password'), meta);
    const now = this.clock.now();
    // The failure is committed before it is answered.
    const refused = await this.authDb.withAuth(async (tx): Promise<ApiError | null> => {
      const row = await lockRow(tx, principal.userId);
      if (!row?.verified) return new ApiError(403, 'mfa_required');
      const locked = lockError(row, now);
      if (locked) return locked;
      if (await this.attempts.useTotp(tx, row, code, now)) return null;
      const ids = {
        actorId: principal.userId,
        targetId: principal.userId,
        requestId: meta.requestId,
      };
      await this.audit.record(of('code'), ids, tx);
      const counted = await this.attempts.failure(tx, row, now, meta.requestId);
      if ('locked' in counted) return counted.locked;
      const error = new ApiError(401, 'invalid_code');
      error.attemptsLeft = counted.left;
      return error;
    });
    if (refused) throw refused;
  }
}
