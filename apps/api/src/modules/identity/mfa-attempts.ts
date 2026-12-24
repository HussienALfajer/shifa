// One attempt with a code of the authenticator (A-01a criterion 12), wherever one is asked for: the
// person's row locked, the lock of 15 minutes after five wrong codes, no code twice. In the
// caller's transaction, which must commit a failure before it answers it.
import { Inject, Injectable } from '@nestjs/common';
import { type Tx, twoFactor } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { IdentityAudit } from './identity-audit.ts';
import { openSecret } from './secret-box.ts';
import { IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';
import { matchStep, TOTP_WINDOW } from './totp.ts';

export const MFA_MAX_FAILURES = 5;
export const MFA_LOCK_MS = 15 * 60_000;

export type FactorRow = typeof twoFactor.$inferSelect;

@Injectable()
export class MfaAttempts {
  constructor(
    @Inject(IDENTITY_CONFIG) private readonly secrets: IdentitySecrets,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {}

  async useTotp(tx: Tx, row: FactorRow, code: string, now: Date): Promise<boolean> {
    if (!/^[0-9]{6}$/.test(code)) return false;
    const secret = openSecret(row.secret, this.secrets.betterAuthSecret);
    const step = matchStep(secret, code, now, TOTP_WINDOW);
    // Never the same code twice, nor an older one (A-01a criterion 12).
    if (step === null || (row.lastUsedStep !== null && step <= row.lastUsedStep)) return false;
    await tx
      .update(twoFactor)
      .set({ lastUsedStep: step, failedVerificationCount: 0 })
      .where(eq(twoFactor.id, row.id));
    return true;
  }

  /**
   * Counts a wrong code: how many are left, or, at the fifth, the 429 of the lock it set for 15
   * minutes (audited).
   */
  async failure(
    tx: Tx,
    row: FactorRow,
    now: Date,
    requestId: string,
  ): Promise<{ left: number } | { locked: ApiError }> {
    const failures = (row.failedVerificationCount ?? 0) + 1;
    if (failures < MFA_MAX_FAILURES) {
      await tx
        .update(twoFactor)
        .set({ failedVerificationCount: failures })
        .where(eq(twoFactor.id, row.id));
      return { left: MFA_MAX_FAILURES - failures };
    }
    const until = new Date(now.getTime() + MFA_LOCK_MS);
    await tx
      .update(twoFactor)
      .set({ failedVerificationCount: 0, lockedUntil: until })
      .where(eq(twoFactor.id, row.id));
    await this.audit.record(
      { event: 'auth.mfa_locked' },
      { actorId: null, targetId: row.userId, requestId },
      tx,
    );
    return { locked: new ApiError(429, 'mfa_locked', until) };
  }
}

/** The person's two_factor row, locked for this transaction. */
export async function lockRow(tx: Tx, userId: string): Promise<FactorRow | undefined> {
  const [row] = await tx.select().from(twoFactor).where(eq(twoFactor.userId, userId)).for('update');
  return row;
}

export function lockError(row: FactorRow, now: Date): ApiError | null {
  return row.lockedUntil && row.lockedUntil > now
    ? new ApiError(429, 'mfa_locked', row.lockedUntil)
    : null;
}
