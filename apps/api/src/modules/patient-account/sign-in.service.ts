// A patient's sign-in (spec A-11a criteria 18, 32, 52, 65; spec A-11b criteria 2, 3, 6, 51, 74; ADR-0063;
// slices A-11a-04, A-11b-04) on A-09's proof of a phone. The start does the same for every number and
// never looks at whose it is. The first read after the proof opens the account and uses the proof up,
// in one transaction. A number whose account already books for somebody asks a birth year first, and
// until it is answered no answer holds a name: numbers are given to other people after a while. Three
// wrong years, counted on the account whichever proof they came with, leave the new holder's way and
// reception, which compares an identity paper. Reception may prove the phone too, where no message
// arrives; that alone never opens an account closed by wrong years.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  normalisePhone,
  PATIENT_RULES,
  type PatientSignIn,
  type PatientSignInRequest,
  type PhoneProof,
  type ReceptionCode,
  type SignInBirthYear,
} from '@shifa/contracts';
import {
  type AuthDb,
  patientAccount,
  patientConsent,
  patientSignIn,
  phoneProof,
  type Tx,
} from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  AUTH_DB,
  IdentityAudit,
  type IdentityClaimRow,
  IdentityClaims,
  PhoneClaims,
  PhoneProofs,
  type ProofRequest,
  type ProofRow,
  usableUntil,
} from '../identity/index.ts';
import { PRIVACY_TEXT } from '../public-page/index.ts';
import {
  type AccountRow,
  accountOfNumber,
  askedOf,
  forgetMisses,
  goesOnUntil,
  isErased,
  isRightYear,
  loseNumber,
  missedYear,
} from './account-door.ts';
import { AccountPushes } from './account-pushes.ts';
import { PatientSessions, type SessionCredential } from './patient-sessions.ts';

const PURPOSE = 'patient_sign_in';

/** The answer without its hold, which online booking adds. */
export interface SignInStep extends Omit<PatientSignIn, 'hold'> {
  holdId: string | null;
  /** Set when this call opened the account in a browser: the session's cookie. */
  cookie: string | null;
  /** The account it opened, with the cookie; never in an answer. */
  accountId: string | null;
  /** Its session, when the account was there before: its other phones hear of it. */
  joined: string | null;
}

/** What a request to go on with a sign-in carries. */
export interface SignInDevice {
  requestId: string;
  proofCookie: string | undefined;
  session: SessionCredential;
}

type SignInRow = typeof patientSignIn.$inferSelect;
interface Own {
  proof: ProofRow;
  signIn: SignInRow;
  claim: IdentityClaimRow | null;
}

/** A code for reception, as its screen shows it: the QR holds the code itself. */
export const receptionCode = (made: { code: string; expiresAt: Date }): ReceptionCode => ({
  code: made.code,
  qr: made.code,
  expiresAt: made.expiresAt.toISOString(),
});

const expired = () => new ApiError(410, 'proof_expired');

@Injectable()
export class PatientSignIns {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(PhoneClaims) private readonly phoneClaims: PhoneClaims,
    @Inject(IdentityClaims) private readonly identityClaims: IdentityClaims,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
    @Inject(AccountPushes) private readonly pushes: AccountPushes,
  ) {}

  async start(
    input: PatientSignInRequest,
    request: ProofRequest,
  ): Promise<{ proof: PhoneProof; cookie: string }> {
    const phone = normalisePhone(input.phone);
    if (!phone.ok) {
      throw new RequestValidationError([{ path: 'body.phone', code: 'invalid_format' }]);
    }
    if (input.privacyVersion !== PRIVACY_TEXT.version) throw new ApiError(409, 'privacy_changed');
    const started = await this.proofs.start(
      { purpose: PURPOSE, phoneE164: phone.e164, userId: null, way: input.way },
      request,
    );
    await this.authDb.withAuth((tx) =>
      tx.insert(patientSignIn).values({
        proofId: started.proof.id,
        phoneE164: phone.e164,
        holdId: input.holdId ?? null,
        privacyVersion: input.privacyVersion,
        client: input.client ?? 'web',
        deviceModel: input.device?.model ?? null,
        appVersion: input.device?.appVersion ?? null,
      }),
    );
    return started;
  }

  async read(id: string, device: SignInDevice): Promise<SignInStep> {
    const own = await this.#own(id, device);
    const { proof, signIn, claim } = own;
    if (proof.state !== 'verified') {
      const state = this.proofs.stateOf(proof);
      return this.#step(signIn, { state, expiresAt: proof.expiresAt });
    }
    if (proof.usedAt !== null) return this.#after(proof, signIn, device);
    const until = goesOnUntil(proof, claim);
    if (until <= this.clock.now()) return this.#over(proof, signIn);
    const opened = await this.authDb.withAuth(async (tx) => {
      const account = await this.#account(tx, signIn.phoneE164);
      const asked = account && (await askedOf(tx, account.id));
      if (account && asked && !(await this.#identified(tx, account, claim))) {
        const identity = claim ? this.identityClaims.stateOf(claim) : null;
        return this.#step(signIn, {
          state: 'verified',
          expiresAt: until,
          next: 'birth_year',
          birthYearOf: asked.of,
          attemptsLeft: PATIENT_RULES.yearTries - account.yearMisses,
          identity: identity === 'agreed' || identity === 'used' ? null : identity,
        });
      }
      if (!(await this.#use(tx, proof))) return null;
      return this.#open(tx, { ...own, account, device });
    });
    // Another read of this device used it a moment ago.
    return opened ? this.#told(opened) : this.#over(proof, signIn);
  }

  /** After the commit. */
  #told(step: SignInStep): SignInStep {
    if (step.accountId && step.joined) this.pushes.newDevice(step.accountId, step.joined);
    return step;
  }

  async birthYear(id: string, input: SignInBirthYear, device: SignInDevice): Promise<SignInStep> {
    const own = await this.#own(id, device);
    const { proof, signIn } = own;
    const { requestId } = device;
    this.#assertGoesOn(own);
    const answer = await this.authDb.withAuth(async (tx): Promise<SignInStep | number | null> => {
      const account = await this.#account(tx, signIn.phoneE164);
      const asked = account && (await askedOf(tx, account.id));
      if (account && asked && input.newHolder !== true) {
        if (!isRightYear(account, asked, input.year ?? 0)) {
          return missedYear(tx, this.audit, account, requestId);
        }
      }
      if (!(await this.#use(tx, proof))) return null;
      if (account && input.newHolder === true) {
        await loseNumber(tx, this.sessions, account.id, this.clock.now());
        await this.audit.record(
          { event: 'auth.patient_new_holder' },
          { actorId: null, targetId: account.id, requestId },
          tx,
        );
        return this.#open(tx, { ...own, account: null, before: account, device });
      }
      return this.#open(tx, { ...own, account, device });
    });
    if (answer === null) throw expired();
    // Thrown after the commit: the miss is counted.
    if (typeof answer === 'number') throw ApiError.yearWrong(answer);
    return this.#told(answer);
  }

  /** «أكّد عند الاستقبال»: a code reception proves the phone with. */
  async claim(id: string, device: SignInDevice): Promise<ReceptionCode> {
    const { proof, signIn } = await this.#own(id, device);
    const state = this.proofs.stateOf(proof);
    if (state === 'verified' || state === 'expired' || device.proofCookie === undefined) {
      throw expired();
    }
    const made = await this.phoneClaims.createClaim({
      phoneE164: signIn.phoneE164,
      deviceSecret: device.proofCookie,
    });
    await this.authDb.withAuth((tx) =>
      tx
        .update(patientSignIn)
        .set({ claimId: made.claimId })
        .where(eq(patientSignIn.proofId, proof.id)),
    );
    return receptionCode(made);
  }

  /** After three wrong years: a code reception answers from an identity paper. */
  async identityClaim(id: string, device: SignInDevice): Promise<ReceptionCode> {
    const own = await this.#own(id, device);
    this.#assertGoesOn(own);
    const { signIn, proof } = own;
    const closed = await this.authDb.withAuth(async (tx) => {
      const account = await this.#account(tx, signIn.phoneE164);
      return account !== null && account.yearMisses >= PATIENT_RULES.yearTries;
    });
    if (!closed) throw new ApiError(409, 'conflict');
    return receptionCode(
      await this.identityClaims.create({ purpose: 'sign_in', proofId: proof.id }, signIn.phoneE164),
    );
  }

  #assertGoesOn({ proof, claim }: Own): void {
    if (
      proof.state !== 'verified' ||
      proof.usedAt !== null ||
      goesOnUntil(proof, claim) <= this.clock.now()
    ) {
      throw expired();
    }
  }

  async #own(id: string, device: SignInDevice): Promise<Own> {
    const found = await this.proofs.find(id, PURPOSE, device.proofCookie);
    if (!found) throw new NotFoundException();
    const [signIn, claim] = await this.authDb.withAuth(async (tx) => {
      const [row] = await tx
        .select()
        .from(patientSignIn)
        .where(eq(patientSignIn.proofId, found.id));
      return [row, await this.identityClaims.latest(tx, { proofId: found.id })] as const;
    });
    if (!signIn) throw new NotFoundException();
    const proof = await this.proofs.withClaim(found, signIn.claimId, device.requestId);
    return { proof, signIn, claim };
  }

  /** The number's account; one past its deletion's day gives the number up and is none. */
  async #account(tx: Tx, phoneE164: string): Promise<AccountRow | null> {
    const account = await accountOfNumber(tx, phoneE164);
    if (account === null || !isErased(account, this.clock.now())) return account;
    await loseNumber(tx, this.sessions, account.id, this.clock.now());
    return null;
  }

  /** An identity paper agreed with this very account: the claim is used up here. */
  async #identified(tx: Tx, account: AccountRow, claim: IdentityClaimRow | null): Promise<boolean> {
    if (claim?.state !== 'agreed' || claim.subjectId !== account.id) return false;
    return this.identityClaims.use(tx, claim.id);
  }

  /** False when it was used already. */
  async #use(tx: Tx, proof: ProofRow): Promise<boolean> {
    const used = await tx
      .update(phoneProof)
      .set({ usedAt: this.clock.now() })
      .where(and(eq(phoneProof.id, proof.id), isNull(phoneProof.usedAt)))
      .returning({ id: phoneProof.id });
    return used.length > 0;
  }

  async #open(
    tx: Tx,
    of: Own & {
      account: AccountRow | null;
      /** Of a number new to its holder: the account that had it. */
      before?: AccountRow;
      device: SignInDevice;
    },
  ): Promise<SignInStep> {
    const { proof, signIn, account, before, device } = of;
    const { requestId } = device;
    const now = this.clock.now();
    let accountId = account?.id;
    if (account) await forgetMisses(tx, account);
    if (accountId === undefined) {
      const [made] = await tx
        .insert(patientAccount)
        .values({
          phoneE164: signIn.phoneE164,
          earlierIds: before ? [before.id, ...before.earlierIds] : [],
          createdAt: now,
        })
        .returning({ id: patientAccount.id });
      if (!made) throw new Error('patient account not written');
      accountId = made.id;
    }
    await tx
      .insert(patientConsent)
      .values({ accountId, version: signIn.privacyVersion, at: now })
      .onConflictDoNothing();
    if (signIn.client === 'web') {
      await this.sessions.endReplaced(tx, device.session, accountId, requestId);
    }
    const { id, cookie, token } = await this.sessions.open(tx, accountId, {
      client: signIn.client,
      model: signIn.deviceModel,
      appVersion: signIn.appVersion,
    });
    await this.audit.record(
      { event: 'auth.patient_signed_in', data: { newAccount: account === null } },
      { actorId: null, targetId: accountId, requestId },
      tx,
    );
    return this.#step(signIn, {
      state: 'verified',
      expiresAt: usableUntil(proof),
      ...nextOf(account?.deletesOn ?? null),
      cookie,
      token,
      accountId,
      joined: account ? id : null,
    });
  }

  /** After its use: open while this device still holds a session of that number's account. */
  async #after(proof: ProofRow, signIn: SignInRow, device: SignInDevice): Promise<SignInStep> {
    const patient = await this.sessions.find(device.session);
    if (!patient) return this.#over(proof, signIn);
    const [own] = await this.authDb.withAuth((tx) =>
      tx
        .select({ id: patientAccount.id })
        .from(patientAccount)
        .where(
          and(
            eq(patientAccount.id, patient.accountId),
            eq(patientAccount.phoneE164, signIn.phoneE164),
          ),
        ),
    );
    return own
      ? this.#step(signIn, {
          state: 'verified',
          expiresAt: usableUntil(proof),
          ...nextOf(patient.deletesOn),
        })
      : this.#over(proof, signIn);
  }

  #over(proof: ProofRow, signIn: SignInRow): SignInStep {
    return this.#step(signIn, { state: 'expired', expiresAt: usableUntil(proof) });
  }

  #step(
    signIn: SignInRow,
    of: Pick<SignInStep, 'state'> &
      Partial<Omit<SignInStep, 'state' | 'expiresAt' | 'holdId'>> & { expiresAt: Date },
  ): SignInStep {
    return {
      next: null,
      birthYearOf: null,
      attemptsLeft: null,
      identity: null,
      deletesOn: null,
      token: null,
      cookie: null,
      accountId: null,
      joined: null,
      ...of,
      expiresAt: of.expiresAt.toISOString(),
      holdId: signIn.holdId,
    };
  }
}

const nextOf = (deletesOn: Date | null): Pick<SignInStep, 'next' | 'deletesOn'> =>
  deletesOn === null
    ? { next: 'open', deletesOn: null }
    : { next: 'restore', deletesOn: deletesOn.toISOString() };
