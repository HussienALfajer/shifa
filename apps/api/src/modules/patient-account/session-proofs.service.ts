// The account's own number, proven by the phone itself for a session that a clinic's reception opened
// (ADR-0069; spec B-02a criterion 18; slice B-02-11). Such a session reaches that clinic alone and
// answers no plan; the phone's own code makes it whole without signing out, which could cost a day's
// wait. It is the same proof as a sign-in's, with its limits, and gives no more than one: who holds the
// session has passed what a sign-in asks (the birth year, or the wait), and the number is the account's,
// never one that is typed. The first read after the proof is the command, once.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PhoneProof, SessionProof } from '@shifa/contracts';
import { type AuthDb, patientAccount, patientAccountProof } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  AUTH_DB,
  IdentityAudit,
  PhoneProofs,
  type ProofRequest,
  type ProofRow,
  usableUntil,
} from '../identity/index.ts';
import { accountOfNumber, useProof } from './account-door.ts';
import { AccountPushes } from './account-pushes.ts';
import { PatientSessions } from './patient-sessions.ts';

const PURPOSE = 'patient_session';

@Injectable()
export class SessionProofs {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
    @Inject(AccountPushes) private readonly pushes: AccountPushes,
  ) {}

  async start(
    { accountId, provenIn }: PatientPrincipal,
    request: ProofRequest,
  ): Promise<{ proof: PhoneProof; cookie: string }> {
    const already = () => new ApiError(409, 'conflict');
    if (provenIn === null) throw already();
    const [account] = await this.authDb.withAuth((tx) =>
      tx
        .select({ phoneE164: patientAccount.phoneE164 })
        .from(patientAccount)
        .where(eq(patientAccount.id, accountId)),
    );
    // An account without a number has no session either.
    if (!account?.phoneE164) throw already();
    const { phoneE164 } = account;
    const started = await this.proofs.start({ purpose: PURPOSE, phoneE164, userId: null }, request);
    await this.authDb.withAuth((tx) =>
      tx.insert(patientAccountProof).values({ proofId: started.proof.id, accountId, phoneE164 }),
    );
    return started;
  }

  async read(
    patient: PatientPrincipal,
    id: string,
    device: string | undefined,
    requestId: string,
  ): Promise<SessionProof> {
    const { accountId } = patient;
    const proof = await this.proofs.find(id, PURPOSE, device);
    const [ask] = proof
      ? await this.authDb.withAuth((tx) =>
          tx
            .select({ phoneE164: patientAccountProof.phoneE164 })
            .from(patientAccountProof)
            .where(
              and(
                eq(patientAccountProof.proofId, id),
                eq(patientAccountProof.accountId, accountId),
              ),
            ),
        )
      : [];
    if (!proof || !ask) throw new NotFoundException();
    if (proof.state !== 'verified') return viewOf(this.proofs.stateOf(proof), proof.expiresAt);
    // By this proof a moment ago, or by another: there is nothing left to prove.
    if (patient.provenIn === null) return viewOf('verified', usableUntil(proof));
    const isOver = usableUntil(proof) <= this.clock.now();
    const isWhole = !isOver && (await this.#open(patient, proof, ask.phoneE164, requestId));
    return viewOf(isWhole ? 'verified' : 'expired', usableUntil(proof));
  }

  /** Whether the session is whole now; not when it is over, or the number is another account's. */
  async #open(
    { accountId, sessionId }: PatientPrincipal,
    proof: ProofRow,
    phoneE164: string,
    requestId: string,
  ): Promise<boolean> {
    const now = this.clock.now();
    const opened = await this.authDb.withAuth(async (tx) => {
      const account = await accountOfNumber(tx, phoneE164);
      if (account?.id !== accountId) return null;
      const proved = await this.sessions.proved(tx, accountId, sessionId);
      if (!proved) return null;
      // Another read of the same proof was first.
      if (proved.was === null) return proved;
      // Used by an earlier session of this phone: it opens one alone, and nothing is written.
      if (!(await useProof(tx, proof, now))) throw new NotFoundException();
      await tx
        .update(patientAccountProof)
        .set({ doneAt: now, commandId: proof.id })
        .where(eq(patientAccountProof.proofId, proof.id));
      await this.audit.record(
        { event: 'auth.patient_session_proven', data: { sessionId, clinicId: proved.was } },
        { actorId: null, targetId: accountId, requestId },
        tx,
      );
      return proved;
    });
    if (opened === null) return false;
    // The account's other phones hear of it, as of a new one.
    if (opened.was !== null && (await this.sessions.list(accountId)).length > 1) {
      this.pushes.newDevice(accountId, sessionId, proof.id);
    }
    return true;
  }
}

const viewOf = (state: SessionProof['state'], expiresAt: Date): SessionProof => ({
  state,
  expiresAt: expiresAt.toISOString(),
});
