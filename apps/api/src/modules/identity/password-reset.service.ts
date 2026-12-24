// A forgotten password set after proving the phone (spec A-09 criteria 29, 45; OD-267; slice
// A-09-02). The start answers the same for every number. Once the phone is proven, an owner's, a
// super admin's and an unknown number end on one answer (`not_here`), told to the asking device
// alone. Setting the password ends every session of the person and starts none: the second factor
// is still asked at sign-in.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { normalisePhone, type PasswordResetStatus, type PhoneProof } from '@shifa/contracts';
import { type AuthDb, phoneProof, session, user } from '@shifa/db';
import { hashPassword } from 'better-auth/crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { setPassword } from './accounts.ts';
import { IdentityAudit } from './identity-audit.ts';
import { checkPasswordRules, passwordError } from './password-rules.ts';
import { PhoneProofs, type ProofRequest, type ProofRow, usableUntil } from './phone-proofs.ts';
import { ThrottleService } from './throttle.service.ts';
import { AUTH_DB } from './tokens.ts';

const PURPOSE = 'staff_password';
const expired = () => new ApiError(410, 'proof_expired');

@Injectable()
export class PasswordResets {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(ThrottleService) private readonly throttle: ThrottleService,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {}

  start(phone: string, request: ProofRequest): Promise<{ proof: PhoneProof; cookie: string }> {
    const e164 = normalisePhone(phone);
    if (!e164.ok) {
      throw new RequestValidationError([{ path: 'body.phone', code: 'invalid_format' }]);
    }
    return this.proofs.start({ purpose: PURPOSE, phoneE164: e164.e164, userId: null }, request);
  }

  async read(id: string, cookie: string | undefined): Promise<PasswordResetStatus> {
    const proof = await this.#own(id, cookie);
    if (proof.state !== 'verified') {
      return {
        state: this.proofs.stateOf(proof),
        expiresAt: proof.expiresAt.toISOString(),
        result: null,
      };
    }
    const until = usableUntil(proof);
    const open = proof.usedAt === null && until > this.clock.now();
    return {
      state: open ? 'verified' : 'expired',
      expiresAt: until.toISOString(),
      result: open ? ((await this.#userOf(proof)) === null ? 'not_here' : 'can_set') : null,
    };
  }

  async complete(
    id: string,
    password: string,
    { cookie, requestId }: Pick<ProofRequest, 'cookie' | 'requestId'>,
  ): Promise<void> {
    const proof = await this.#own(id, cookie);
    const now = this.clock.now();
    if (proof.state !== 'verified' || proof.usedAt !== null || usableUntil(proof) <= now) {
      throw expired();
    }
    const userId = await this.#userOf(proof);
    if (userId === null) throw expired();
    const phone = await this.#phoneOf(userId);
    // The account's number changed since the proof: it proves nothing about the account now.
    if (phone === null || !this.proofs.provesPhone(proof, phone)) throw expired();
    const problem = checkPasswordRules(password, phone);
    if (problem) throw passwordError(problem);
    const hash = await hashPassword(password);
    await this.authDb.withAuth(async (tx) => {
      // The lock of a password change (AccountService): the two run one after the other.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended('shifa.password:' || ${userId}, 0))`,
      );
      const used = await tx
        .update(phoneProof)
        .set({ usedAt: now })
        .where(and(eq(phoneProof.id, proof.id), isNull(phoneProof.usedAt)))
        .returning({ id: phoneProof.id });
      if (used.length === 0) throw expired();
      await setPassword(tx, userId, hash, now);
      await this.throttle.releasePhone(tx, phone);
      const ended = await tx
        .delete(session)
        .where(eq(session.userId, userId))
        .returning({ id: session.id });
      for (const row of ended) {
        await this.audit.record(
          { event: 'auth.session_ended', data: { reason: 'password_changed' } },
          { actorId: userId, targetId: row.id, requestId },
          tx,
        );
      }
      await this.audit.record(
        { event: 'auth.password_changed', data: { by: 'phone' } },
        { actorId: userId, targetId: userId, requestId },
        tx,
      );
    });
  }

  async #own(id: string, cookie: string | undefined): Promise<ProofRow> {
    const proof = await this.proofs.find(id, PURPOSE, cookie);
    if (!proof) throw new NotFoundException();
    return proof;
  }

  /** The member whose password this proof may set; null: nobody's here. */
  async #userOf(proof: ProofRow): Promise<string | null> {
    if (proof.userId === null) return null;
    return (await this.proofs.maySetPassword(proof.userId)) ? proof.userId : null;
  }

  async #phoneOf(userId: string): Promise<string | null> {
    const [row] = await this.authDb.withAuth((tx) =>
      tx.select({ phone: user.phoneNumber }).from(user).where(eq(user.id, userId)),
    );
    return row?.phone ?? null;
  }
}
