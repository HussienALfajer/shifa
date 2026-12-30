// A member's device in the hands of a patient (spec B-02c criterion 7; slice B-02-09): the session itself
// is locked by the server, so another tab, the address bar or a request written by hand opens nothing.
// It opens again with the member's own password alone, or ends as any session does.
import { Inject, Injectable } from '@nestjs/common';
import { type AuthDb, session } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type AttemptMeta, PasswordCheck } from './password-check.ts';
import { AUTH_DB } from './tokens.ts';

@Injectable()
export class PatientLock {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(PasswordCheck) private readonly passwords: PasswordCheck,
  ) {}

  /** Locks the session by this hand-over; it throws unless it did. */
  async lock({ sessionId, userId }: Principal, handOverId: string, at: Date): Promise<void> {
    if (sessionId === null) throw new Error('a device handed over without a session');
    const locked = await this.authDb.withAuth((tx) =>
      tx
        .update(session)
        .set({ withPatientId: handOverId, withPatientAt: at })
        .where(
          and(
            eq(session.id, sessionId),
            eq(session.userId, userId),
            isNull(session.supportGrantId),
            isNull(session.withPatientId),
          ),
        )
        .returning({ id: session.id }),
    );
    if (locked.length !== 1) throw new ApiError(423, 'with_patient');
  }

  /** 401 `wrong_password`, or 429 while the sign-in's own lock stands: the session stays as it is. */
  async prove(principal: Principal, password: string, meta: AttemptMeta): Promise<void> {
    const failed = { event: 'auth.proof_failed', data: { factor: 'password' } } as const;
    try {
      await this.passwords.verify(principal, password, failed, meta);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'invalid_credentials') {
        throw new ApiError(401, 'wrong_password');
      }
      throw err;
    }
  }

  /** Opens it again; `prove` came before. */
  async unlock({ sessionId, userId }: Principal, handOverId: string): Promise<void> {
    if (sessionId === null) return;
    await this.authDb.withAuth((tx) =>
      tx
        .update(session)
        .set({ withPatientId: null, withPatientAt: null })
        .where(
          and(
            eq(session.id, sessionId),
            eq(session.userId, userId),
            eq(session.withPatientId, handOverId),
          ),
        ),
    );
  }
}
