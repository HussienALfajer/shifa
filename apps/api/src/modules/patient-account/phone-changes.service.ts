// A new number for a signed-in account (spec A-11b criterion 4; slice A-11b-04): proven by its own words
// (NEW_PHONE_PHRASE), so that nobody is talked into giving a number away. Whether another account has
// it is said only after the proof; then its holder may take it, and the other account loses it as with
// «هذا الرقم جديد لي». Links stay, and each clinic is shown that its number differs. A phone that a
// clinic's reception confirmed changes no number: it would leave that clinic's reach (ADR-0069).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { maskPhone, normalisePhone, type PhoneChange, type PhoneProof } from '@shifa/contracts';
import { type AuthDb, patientAccount, patientAccountProof, phoneProof, type Tx } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  AUTH_DB,
  IdentityAudit,
  PhoneProofs,
  type ProofRequest,
  type ProofRow,
  usableUntil,
} from '../identity/index.ts';
import { accountOfNumber, assertPhoneProven, isErased, loseNumber } from './account-door.ts';
import { AccountPushes } from './account-pushes.ts';
import { PatientSessions } from './patient-sessions.ts';

const PURPOSE = 'patient_phone';

type AskRow = typeof patientAccountProof.$inferSelect;

@Injectable()
export class PhoneChanges {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
    @Inject(AccountPushes) private readonly pushes: AccountPushes,
  ) {}

  async start(
    patient: PatientPrincipal,
    typed: string,
    request: ProofRequest,
  ): Promise<{ proof: PhoneProof; cookie: string }> {
    assertPhoneProven(patient);
    const { accountId } = patient;
    const phone = normalisePhone(typed);
    const bad = () => new RequestValidationError([{ path: 'body.phone', code: 'invalid_format' }]);
    if (!phone.ok) throw bad();
    const [own] = await this.authDb.withAuth((tx) =>
      tx
        .select({ phone: patientAccount.phoneE164 })
        .from(patientAccount)
        .where(eq(patientAccount.id, accountId)),
    );
    if (own?.phone === phone.e164) throw bad();
    const started = await this.proofs.start(
      { purpose: PURPOSE, phoneE164: phone.e164, userId: null },
      request,
    );
    await this.authDb.withAuth((tx) =>
      tx
        .insert(patientAccountProof)
        .values({ proofId: started.proof.id, accountId, phoneE164: phone.e164 }),
    );
    return started;
  }

  async read(
    patient: PatientPrincipal,
    id: string,
    device: string | undefined,
    requestId: string,
  ): Promise<PhoneChange> {
    const { proof, ask } = await this.#own(patient, id, device);
    if (ask.doneAt !== null) return viewOf('verified', usableUntil(proof), ask.phoneE164);
    if (proof.state !== 'verified') {
      return viewOf(this.proofs.stateOf(proof), proof.expiresAt, null);
    }
    if (usableUntil(proof) <= this.clock.now()) {
      return viewOf('expired', usableUntil(proof), null);
    }
    // The first read after the proof is the command.
    await this.#move(patient, proof, ask, { commandId: id, take: false, requestId });
    return viewOf('verified', usableUntil(proof), ask.phoneE164);
  }

  /** «انقل الرقم إليّ»: the other account loses it; repeating it answers the same. */
  async take(
    patient: PatientPrincipal,
    id: string,
    commandId: string,
    device: string | undefined,
    requestId: string,
  ): Promise<PhoneChange> {
    const { proof, ask } = await this.#own(patient, id, device);
    if (ask.doneAt === null) {
      if (proof.state !== 'verified' || usableUntil(proof) <= this.clock.now()) {
        throw new ApiError(410, 'proof_expired');
      }
      await this.#move(patient, proof, ask, { commandId, take: true, requestId });
    }
    return viewOf('verified', usableUntil(proof), ask.phoneE164);
  }

  async #own(
    patient: PatientPrincipal,
    id: string,
    device: string | undefined,
  ): Promise<{ proof: ProofRow; ask: AskRow }> {
    assertPhoneProven(patient);
    const { accountId } = patient;
    const proof = await this.proofs.find(id, PURPOSE, device);
    if (!proof) throw new NotFoundException();
    const [ask] = await this.authDb.withAuth((tx) =>
      tx
        .select()
        .from(patientAccountProof)
        .where(
          and(eq(patientAccountProof.proofId, id), eq(patientAccountProof.accountId, accountId)),
        ),
    );
    if (!ask) throw new NotFoundException();
    return { proof, ask };
  }

  /** Moves it, and tells the account's other phones as of a new one. */
  async #move(
    patient: PatientPrincipal,
    proof: ProofRow,
    ask: AskRow,
    of: { commandId: string; take: boolean; requestId: string },
  ): Promise<void> {
    if (!(await this.#moved(patient, proof, ask, of))) return;
    const others = (await this.sessions.list(patient.accountId)).length > 1;
    if (others) this.pushes.newDevice(patient.accountId, patient.sessionId, proof.id);
  }

  #moved(
    { accountId }: PatientPrincipal,
    proof: ProofRow,
    ask: AskRow,
    of: { commandId: string; take: boolean; requestId: string },
  ): Promise<boolean> {
    const now = this.clock.now();
    const said =
      (event: 'auth.patient_phone_lost' | 'auth.patient_phone_moved', id: string) => (tx: Tx) =>
        this.audit.record({ event }, { actorId: null, targetId: id, requestId: of.requestId }, tx);
    return this.authDb.withAuth(async (tx) => {
      const other = await accountOfNumber(tx, ask.phoneE164);
      if (other?.id === accountId) return false;
      if (other && !of.take && !isErased(other, now)) throw new ApiError(409, 'phone_in_use');
      const used = await tx
        .update(phoneProof)
        .set({ usedAt: now })
        .where(and(eq(phoneProof.id, proof.id), isNull(phoneProof.usedAt)))
        .returning({ id: phoneProof.id });
      if (used.length === 0) return false;
      const [own] = await tx
        .select({ earlierIds: patientAccount.earlierIds })
        .from(patientAccount)
        .where(eq(patientAccount.id, accountId))
        .for('update');
      if (!own) throw new NotFoundException();
      if (other) {
        await loseNumber(tx, this.sessions, other.id, now);
        await said('auth.patient_phone_lost', other.id)(tx);
      }
      const earlier = other ? [other.id, ...other.earlierIds] : [];
      await tx
        .update(patientAccount)
        .set({
          phoneE164: ask.phoneE164,
          earlierIds: [...new Set([...own.earlierIds, ...earlier])].filter((i) => i !== accountId),
        })
        .where(eq(patientAccount.id, accountId));
      await this.sessions.phoneSpoke(tx, accountId);
      await tx
        .update(patientAccountProof)
        .set({ doneAt: now, commandId: of.commandId })
        .where(eq(patientAccountProof.proofId, proof.id));
      await said('auth.patient_phone_moved', accountId)(tx);
      return true;
    });
  }
}

const viewOf = (
  state: PhoneChange['state'],
  expiresAt: Date,
  movedTo: string | null,
): PhoneChange => ({
  state,
  expiresAt: expiresAt.toISOString(),
  moved: movedTo !== null,
  phoneMasked: movedTo === null ? null : maskPhone(movedTo),
});
