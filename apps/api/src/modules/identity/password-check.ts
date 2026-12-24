// The signed-in person's password, asked for again (OD-92; the full export, spec A-12 criterion 31):
// checked with Better Auth's scrypt as at sign-in, after the attempt is reserved in the sign-in
// throttle, so wrong passwords count toward the phone lock of A-01a criterion 7 wherever they are
// typed, and a lock blocks them all.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type AuthDb, account, user } from '@shifa/db';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { type Principal, SessionExpiredError } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { IdentityAudit, type IdentityEvent } from './identity-audit.ts';
import { type Lock, ThrottleService } from './throttle.service.ts';
import { AUTH_DB } from './tokens.ts';

export interface AttemptMeta {
  requestId: string;
  ip: string;
}

@Injectable()
export class PasswordCheck implements OnModuleInit {
  /** A scrypt hash of a random value: verified when no hash is stored, so scrypt always runs. */
  #dummyHash = '';

  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ThrottleService) private readonly throttle: ThrottleService,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {}

  async onModuleInit(): Promise<void> {
    this.#dummyHash = await hashPassword(randomUUID());
  }

  /** The person's phone when `password` is theirs; else 401 or 429, `failed` audited. */
  async verify(
    principal: Principal,
    password: string,
    failed: IdentityEvent,
    meta: AttemptMeta,
  ): Promise<string> {
    const [person] = await this.authDb.withAuth((tx) =>
      tx
        .select({ phone: user.phoneNumber, hash: account.password })
        .from(user)
        .leftJoin(account, and(eq(account.userId, user.id), eq(account.providerId, 'credential')))
        .where(eq(user.id, principal.userId)),
    );
    if (!person?.phone) throw new SessionExpiredError();
    const keys = { phone: person.phone, ip: meta.ip };
    // Reserved before the password is checked, as at sign-in: parallel attempts cannot outrun it.
    const { refused, started } = await this.throttle.reserve(keys, this.clock.now());
    if (refused) {
      await this.#auditLocks(started, principal.userId, meta.requestId);
      throw lockError(refused);
    }
    // Every signed-in person has a password (set through their link); scrypt runs either way.
    const valid = await verifyPassword({ hash: person.hash ?? this.#dummyHash, password });
    if (!valid) {
      await this.audit.record(failed, {
        actorId: principal.userId,
        targetId: principal.userId,
        requestId: meta.requestId,
      });
      await this.#auditLocks(started, principal.userId, meta.requestId);
      const lock = started.find((l) => l.kind === 'phone') ?? started[0];
      if (lock) throw lockError(lock);
      throw new ApiError(401, 'invalid_credentials');
    }
    await this.throttle.succeeded(keys, started);
    return person.phone;
  }

  /** One auth.locked row per lock this attempt started; the person as target of a phone lock. */
  async #auditLocks(started: Lock[], userId: string, requestId: string): Promise<void> {
    for (const lock of started) {
      await this.audit.record(
        { event: 'auth.locked', data: { kind: lock.kind } },
        { actorId: null, targetId: lock.kind === 'phone' ? userId : null, requestId },
      );
    }
  }
}

function lockError(lock: Lock): ApiError {
  return new ApiError(429, lock.kind === 'ip' ? 'ip_blocked' : 'phone_locked', lock.until);
}
