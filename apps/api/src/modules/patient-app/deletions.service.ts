// Deleting the account from the app (spec A-11b criteria 6, 51; slice A-11b-04): its own number is proven
// again, by the message or at a reception, then the account closes for fourteen days. A lost answer is
// asked for again with the same command, as long as the session that asked is known; after that the
// sign-in says the day.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AccountDeletion,
  DeleteAccountRequest,
  DeletionPlan,
  DeletionProof,
  PhoneProof,
  ProofWay,
  ReceptionCode,
} from '@shifa/contracts';
import { type AuthDb, patientAccount } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { AUTH_DB, type ProofRequest } from '../identity/index.ts';
import { AccountEndings } from './account-endings.ts';
import { DeletionProofs, type OwnProof, type ProofDevice } from './deletion-proofs.ts';

const PURPOSE = 'patient_deletion';

@Injectable()
export class Deletions {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(DeletionProofs) private readonly proofs: DeletionProofs,
    @Inject(AccountEndings) private readonly endings: AccountEndings,
  ) {}

  /** Of what this session sees, as is what it cancels (ADR-0069). */
  plan(patient: PatientPrincipal): Promise<DeletionPlan> {
    return this.endings.plan(patient);
  }

  async prove(
    { accountId }: PatientPrincipal,
    way: ProofWay | undefined,
    request: ProofRequest,
  ): Promise<{ proof: PhoneProof; cookie: string }> {
    const [account] = await this.authDb.withAuth((tx) =>
      tx
        .select({ phoneE164: patientAccount.phoneE164 })
        .from(patientAccount)
        .where(eq(patientAccount.id, accountId)),
    );
    // An account without a number has no session either.
    if (!account?.phoneE164) throw new ApiError(409, 'proof_needed');
    return this.proofs.start(PURPOSE, { accountId, phoneE164: account.phoneE164, way }, request);
  }

  async proof(patient: PatientPrincipal, id: string, device: ProofDevice): Promise<DeletionProof> {
    const { state, expiresAt } = this.proofs.stateOf(await this.#own(patient, id, device));
    return { state, expiresAt: expiresAt.toISOString() };
  }

  async claim(patient: PatientPrincipal, id: string, device: ProofDevice): Promise<ReceptionCode> {
    return this.proofs.claim(await this.#own(patient, id, device), device);
  }

  async ask(
    patient: PatientPrincipal,
    { commandId, proofId, appointments }: DeleteAccountRequest,
    device: ProofDevice,
  ): Promise<AccountDeletion> {
    const needed = () => new ApiError(409, 'proof_needed');
    const own = await this.#own(patient, proofId, device).catch((err: unknown) => {
      throw err instanceof NotFoundException ? needed() : err;
    });
    if (own.ask.commandId === commandId) {
      const standing = await this.endings.standing(patient);
      if (standing) return standing;
    }
    if (own.proof.usedAt !== null || this.proofs.stateOf(own).state !== 'verified') throw needed();
    const { requestId } = device;
    const { ask } = own;
    const source = patient.client;
    return this.endings.end({ patient, ask, commandId, appointments, source, requestId });
  }

  async #own({ accountId }: PatientPrincipal, id: string, device: ProofDevice): Promise<OwnProof> {
    const own = await this.proofs.own(PURPOSE, id, device);
    if (own.ask.accountId !== accountId) throw new NotFoundException();
    return own;
  }
}
