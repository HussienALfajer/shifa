// Patients' sessions (spec A-11a criteria 18, 27; ADR-0063; slice A-11a-04): opened in the transaction
// that uses a proof, 30 days on that device, and ended by its patient or by a new holder of the
// number. Read on the auth path; the guard asks here on @PatientOnly routes only.
import { Inject, Injectable } from '@nestjs/common';
import { PATIENT_RULES } from '@shifa/contracts';
import { type AuthDb, patientSession, type Tx } from '@shifa/db';
import { and, eq, gt, lte } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { PatientPort, PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { parseCookies } from '../../platform/request-meta.ts';
import { AUTH_DB, IdentityAudit } from '../identity/index.ts';
import {
  newPatientToken,
  PATIENT_COOKIE,
  patientCookieFor,
  tokenHashOf,
} from './session-cookie.ts';

const DAY = 86_400_000;

@Injectable()
export class PatientSessions implements PatientPort {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {}

  authenticate(request: FastifyRequest): Promise<PatientPrincipal | null> {
    return this.find(parseCookies(request.headers.cookie).get(PATIENT_COOKIE));
  }

  /** The account open under this cookie now, or null. */
  async find(cookie: string | undefined): Promise<PatientPrincipal | null> {
    const hash = tokenHashOf(cookie);
    if (hash === null) return null;
    const [row] = await this.authDb.withAuth((tx) =>
      tx
        .select({
          accountId: patientSession.accountId,
          sessionId: patientSession.id,
          expiresAt: patientSession.expiresAt,
        })
        .from(patientSession)
        .where(
          and(eq(patientSession.tokenHash, hash), gt(patientSession.expiresAt, this.clock.now())),
        ),
    );
    return row ?? null;
  }

  /** A new session in `tx`; the cookie to set. */
  async open(tx: Tx, accountId: string): Promise<string> {
    const now = this.clock.now();
    await tx.delete(patientSession).where(lte(patientSession.expiresAt, now));
    const token = newPatientToken();
    const tokenHash = tokenHashOf(token);
    if (tokenHash === null) throw new Error('patient token malformed');
    await tx.insert(patientSession).values({
      accountId,
      tokenHash,
      createdAt: now,
      expiresAt: new Date(now.getTime() + PATIENT_RULES.sessionDays * DAY),
    });
    return patientCookieFor(token);
  }

  async end(patient: PatientPrincipal, requestId: string): Promise<void> {
    await this.authDb.withAuth(async (tx) => {
      const ended = await tx
        .delete(patientSession)
        .where(eq(patientSession.id, patient.sessionId))
        .returning({ id: patientSession.id });
      if (ended.length === 0) return;
      await this.audit.record(
        { event: 'auth.patient_signed_out' },
        { actorId: null, targetId: patient.accountId, requestId },
        tx,
      );
    });
  }
}
