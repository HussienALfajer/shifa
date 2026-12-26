// The phone proven again for a deletion alone (spec A-11b criteria 6, 52, 69; slice A-11b-04), in the app
// and on the web: in words of its own, so that nobody is talked into it, and at reception, which is
// told only that a phone is being confirmed. It opens no session.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PhoneProof, PhoneProofState, ProofWay, ReceptionCode } from '@shifa/contracts';
import { type AuthDb, type ProofPurpose, patientAccountProof, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  AUTH_DB,
  type IdentityClaimRow,
  IdentityClaims,
  PhoneClaims,
  PhoneProofs,
  type ProofRequest,
  type ProofRow,
} from '../identity/index.ts';
import { goesOnUntil, heldUntil, receptionCode } from '../patient-account/index.ts';

/** What the device that asks holds: its secret, and the request's id for the audit. */
export interface ProofDevice {
  secret: string | undefined;
  requestId: string;
}
export type AskRow = typeof patientAccountProof.$inferSelect;
export interface OwnProof {
  proof: ProofRow;
  ask: AskRow;
  /** What reception was asked to compare, on the web after three wrong years. */
  claim: IdentityClaimRow | null;
}
type Purpose = Extract<ProofPurpose, 'patient_deletion' | 'web_deletion'>;

@Injectable()
export class DeletionProofs {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(PhoneClaims) private readonly phoneClaims: PhoneClaims,
    @Inject(IdentityClaims) private readonly identityClaims: IdentityClaims,
  ) {}

  async start(
    purpose: Purpose,
    of: { phoneE164: string; accountId: string | null; way: ProofWay | undefined },
    request: ProofRequest,
  ): Promise<{ proof: PhoneProof; cookie: string }> {
    const { phoneE164, accountId, way } = of;
    const started = await this.proofs.start({ purpose, phoneE164, userId: null, way }, request);
    await this.authDb.withAuth((tx) =>
      tx.insert(patientAccountProof).values({ proofId: started.proof.id, accountId, phoneE164 }),
    );
    return started;
  }

  /** The proof this device started; 404 for any other. */
  async own(purpose: Purpose, id: string, device: ProofDevice): Promise<OwnProof> {
    const found = await this.proofs.find(id, purpose, device.secret);
    if (!found) throw new NotFoundException();
    const { ask, claim } = await this.authDb.withAuth(async (tx) => {
      const [row] = await tx
        .select()
        .from(patientAccountProof)
        .where(eq(patientAccountProof.proofId, id));
      return { ask: row, claim: await this.identityClaims.latest(tx, { proofId: id }) };
    });
    if (!ask) throw new NotFoundException();
    const proof = await this.proofs.withClaim(found, ask.claimId, device.requestId);
    return { proof, ask, claim };
  }

  /** How it stands, and until when: proven, it goes on for some minutes, or as long as it waits. */
  stateOf({ proof, ask, claim }: OwnProof): { state: PhoneProofState; expiresAt: Date } {
    const state = this.proofs.stateOf(proof);
    if (state !== 'verified') return { state, expiresAt: proof.expiresAt };
    const expiresAt = ask.waitsSince ? heldUntil(ask.waitsSince) : goesOnUntil(proof, claim);
    return { state: expiresAt <= this.clock.now() ? 'expired' : state, expiresAt };
  }

  /** Since when it waits, as it is written now. */
  async waitsSince(tx: Tx, id: string): Promise<Date | null> {
    const [row] = await tx
      .select({ since: patientAccountProof.waitsSince })
      .from(patientAccountProof)
      .where(eq(patientAccountProof.proofId, id));
    return row?.since ?? null;
  }

  /** A code reception proves the phone with. */
  async claim(own: OwnProof, device: ProofDevice): Promise<ReceptionCode> {
    const { state } = this.stateOf(own);
    if (state === 'verified' || state === 'expired' || device.secret === undefined) {
      throw new ApiError(410, 'proof_expired');
    }
    const { proofId, phoneE164 } = own.ask;
    const made = await this.phoneClaims.createClaim({ phoneE164, deviceSecret: device.secret });
    await this.authDb.withAuth((tx) =>
      tx
        .update(patientAccountProof)
        .set({ claimId: made.claimId })
        .where(eq(patientAccountProof.proofId, proofId)),
    );
    return receptionCode(made);
  }
}
