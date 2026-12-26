// A patient's sign-in (spec A-11a criteria 18, 32, 52, 65; spec A-11b criteria 2, 3, 6, 51, 74; ADR-0063;
// slices A-11a-04, A-11b-04) on A-09's proof of a phone. The start does the same for every number and
// never looks at whose it is. The first read after the proof opens the account and uses the proof up,
// in one transaction. A number whose account already books for somebody asks a birth year first, and
// until it is answered no answer holds a name: numbers are given to other people after a while. Three
// wrong years, counted on the account whichever proof they came with, leave the new holder's way and
// reception, which compares an identity paper. Reception may confirm the phone too, where no message
// arrives: that reaches the charts of its own clinic, and an account that is there only after a day's
// wait (`sign-in-wait.ts`, ADR-0069).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  normalisePhone,
  PATIENT_RULES,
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
  type SignInWaitsAs,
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
import { noteAsked } from './recovery-wait.ts';
import {
  nextOf,
  overStep,
  receptionCode,
  type SignInDevice,
  type SignInStep,
  stepOf,
} from './sign-in-step.ts';
import {
  mustWait,
  paperOf,
  type SignInRow,
  signInNow,
  startWait,
  waitStands,
  waitsOf,
  waitsUntil,
} from './sign-in-wait.ts';

const PURPOSE = 'patient_sign_in';
/** How long after its opening the device that proved the number is given its session again. */
const SAID_AGAIN = 5 * 60_000;

interface Own {
  proof: ProofRow;
  signIn: SignInRow;
  claim: IdentityClaimRow | null;
}
type Entering = Own & {
  account: AccountRow | null;
  as: SignInWaitsAs;
  device: SignInDevice;
};

/** Until when a proven one goes on. */
function untilOf({ proof, signIn, claim }: Own): Date {
  const waits = waitsOf(signIn);
  return waits ? waitsUntil(waits) : goesOnUntil(proof, claim);
}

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
      return stepOf(signIn, { state, expiresAt: proof.expiresAt });
    }
    if (proof.usedAt !== null) return this.#after(proof, signIn, device);
    const until = untilOf(own);
    if (until <= this.clock.now()) return overStep(proof, signIn);
    const opened = await this.authDb.withAuth(async (tx) => {
      const account = await this.#account(tx, signIn.phoneE164);
      const paper = account && claim ? await this.#identified(tx, account, claim) : null;
      const of = { ...own, claim: paper ?? claim, account, device };
      const asked = account && (await askedOf(tx, account.id));
      // Also after a wait that its holder refused: this one begins by the paper, not by a member's word.
      if (paper?.isNew) return this.#enter(tx, { ...of, as: 'holder' }, asked !== null);
      const waited = await this.#waited(tx, of);
      if (waited !== undefined) return waited;
      if (account && asked && !paper) {
        return stepOf(signIn, {
          state: 'verified',
          expiresAt: until,
          next: 'birth_year',
          birthYearOf: asked.of,
          attemptsLeft: PATIENT_RULES.yearTries - account.yearMisses,
          identity: this.#identityOf(claim),
        });
      }
      return this.#enter(tx, { ...of, as: 'holder' }, asked !== null);
    });
    // Another read of this device used it a moment ago.
    return opened ? this.#told(opened) : overStep(proof, signIn);
  }

  /** After the commit. */
  #told(step: SignInStep): SignInStep {
    if (step.tell) {
      const { accountId, sourceId, opensAt } = step.tell;
      if (opensAt === null) this.pushes.newDevice(accountId, sourceId);
      else this.pushes.asked(accountId, 'opening_asked', { sourceId, opensAt });
    }
    return step;
  }

  /** Opens the account, or starts its wait. Null when the proof was used meanwhile. */
  async #enter(tx: Tx, of: Entering, names: boolean): Promise<SignInStep | null> {
    const { proof, signIn, account, as } = of;
    if (!account || !(await mustWait(tx, this.sessions, { proof, account, names }))) {
      return this.#openAs(tx, of);
    }
    const now = this.clock.now();
    const { requestId } = of.device;
    const paperIn = paperOf(of.claim, account);
    const by = { proof, claimId: signIn.claimId, account, paperIn, as, now, requestId };
    const { state, opensAt } = await startWait(tx, this.audit, by);
    const step = await this.#waited(tx, of);
    if (!step || state !== 'waiting') return step ?? null;
    return { ...step, tell: { accountId: account.id, sourceId: proof.id, opensAt } };
  }

  /** How its wait stands, opened when that is over; undefined when it does not wait. */
  async #waited(tx: Tx, of: Omit<Entering, 'as'>): Promise<SignInStep | null | undefined> {
    const { proof, signIn, account } = of;
    // Read under the number's lock: another request of this device may have started it.
    const row = proof.provenIn === null ? undefined : await signInNow(tx, proof.id);
    const waits = row ? waitsOf(row) : null;
    if (!waits) return undefined;
    const paperIn = account && paperOf(of.claim, account);
    const now = this.clock.now();
    const { state, opensAt } = await waitStands(tx, { ...waits, paperIn }, account, now);
    if (state === 'expired') return overStep(proof, signIn);
    if (state === 'open') return this.#openAs(tx, { ...of, as: waits.as });
    return stepOf(signIn, {
      state: 'verified',
      expiresAt: waitsUntil(waits),
      next: state,
      opensAt: state === 'waiting' && opensAt ? opensAt.toISOString() : null,
      identity: state === 'stopped' ? this.#identityOf(of.claim) : null,
    });
  }

  /** Uses the proof up and opens the account, or a new one that takes its number. */
  async #openAs(tx: Tx, of: Entering): Promise<SignInStep | null> {
    const { account, as, device } = of;
    if (!(await this.#use(tx, of.proof))) return null;
    // Nobody waits for it any more: a use after this refuses nothing.
    if (account && of.proof.provenIn !== null) await noteAsked(tx, account.id, null);
    if (!account || as === 'holder') return this.#open(tx, of);
    await loseNumber(tx, this.sessions, account.id, this.clock.now());
    await this.audit.record(
      { event: 'auth.patient_new_holder' },
      { actorId: null, targetId: account.id, requestId: device.requestId },
      tx,
    );
    return this.#open(tx, { ...of, account: null, before: account });
  }

  async birthYear(id: string, input: SignInBirthYear, device: SignInDevice): Promise<SignInStep> {
    const own = await this.#own(id, device);
    const { requestId } = device;
    this.#assertGoesOn(own);
    const answer = await this.authDb.withAuth(async (tx): Promise<SignInStep | number | null> => {
      const account = await this.#account(tx, own.signIn.phoneE164);
      // Said already: the same wait goes on, whatever is said now.
      const waited = await this.#waited(tx, { ...own, account, device });
      if (waited !== undefined) return waited;
      const asked = account && (await askedOf(tx, account.id));
      if (account && asked && input.newHolder !== true) {
        if (!isRightYear(account, asked, input.year ?? 0)) {
          return missedYear(tx, this.audit, account, requestId);
        }
      }
      const as = input.newHolder === true ? 'new_holder' : 'holder';
      return this.#enter(tx, { ...own, account, as, device }, asked !== null);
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

  /** After three wrong years, or a wait its holder refused: a code reception answers from a paper. */
  async identityClaim(id: string, device: SignInDevice): Promise<ReceptionCode> {
    const own = await this.#own(id, device);
    this.#assertGoesOn(own);
    const { signIn, proof, claim } = own;
    const waits = waitsOf(signIn);
    const closed = await this.authDb.withAuth(async (tx) => {
      const account = await this.#account(tx, signIn.phoneE164);
      if (account === null) return false;
      if (waits === null) return account.yearMisses >= PATIENT_RULES.yearTries;
      const stood = { ...waits, paperIn: paperOf(claim, account) };
      return (await waitStands(tx, stood, account, this.clock.now())).state === 'stopped';
    });
    if (!closed) throw new ApiError(409, 'conflict');
    return receptionCode(
      await this.identityClaims.create({ purpose: 'sign_in', proofId: proof.id }, signIn.phoneE164),
    );
  }

  #assertGoesOn(own: Own): void {
    const { state, usedAt } = own.proof;
    if (state !== 'verified' || usedAt !== null || untilOf(own) <= this.clock.now()) {
      throw expired();
    }
  }

  async #own(id: string, device: SignInDevice): Promise<Own> {
    const found = await this.proofs.find(id, PURPOSE, device.proofCookie);
    if (!found) throw new NotFoundException();
    const [signIn, claim] = await this.authDb.withAuth(async (tx) => {
      const row = await signInNow(tx, found.id);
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

  /**
   * The claim whose paper agreed with this very account, used up here; `isNew` when it was not before,
   * by another request of this device either.
   */
  async #identified(
    tx: Tx,
    account: AccountRow,
    claim: IdentityClaimRow,
  ): Promise<(IdentityClaimRow & { isNew: boolean }) | null> {
    if (claim.state !== 'agreed' || claim.subjectId !== account.id) return null;
    return { ...claim, state: 'used', isNew: await this.identityClaims.use(tx, claim.id) };
  }

  /** What reception's word on a paper waits for; null when none does. */
  #identityOf(claim: IdentityClaimRow | null): SignInStep['identity'] {
    const state = claim ? this.identityClaims.stateOf(claim) : null;
    return state === 'agreed' || state === 'used' ? null : state;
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
    const now = this.clock.now();
    let accountId = account?.id;
    if (account) {
      await forgetMisses(tx, account);
      if (proof.provenIn === null) await this.sessions.phoneSpoke(tx, account.id);
    }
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
    const { provenIn } = proof;
    const again = this.proofs.sessionToken(proof.id, device.proofCookie);
    const { id, cookie, token } = await this.sessions.open(tx, accountId, {
      client: signIn.client,
      provenIn,
      model: signIn.deviceModel,
      appVersion: signIn.appVersion,
      ...(again === undefined ? {} : { token: again }),
    });
    const claimId = provenIn === null ? null : signIn.claimId;
    const data = { newAccount: account === null, clinicId: provenIn, claimId };
    await this.audit.record(
      { event: 'auth.patient_signed_in', data },
      { actorId: null, targetId: accountId, requestId: device.requestId },
      tx,
    );
    return stepOf(signIn, {
      state: 'verified',
      expiresAt: usableUntil(proof),
      ...nextOf(account?.deletesOn ?? null),
      cookie,
      token,
      accountId,
      tell: account ? { accountId, sourceId: id, opensAt: null } : null,
    });
  }

  /**
   * After its use: open while this device still holds a session of that number's account. When the
   * answer that opened it was lost, the same phone gets the same token again for some minutes.
   */
  async #after(proof: ProofRow, signIn: SignInRow, device: SignInDevice): Promise<SignInStep> {
    const token = await this.#lost(proof, signIn, device);
    const session: SessionCredential =
      token === null ? device.session : { client: 'app', secret: token };
    const patient = await this.sessions.find(session);
    if (!patient) return overStep(proof, signIn);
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
      ? stepOf(signIn, {
          state: 'verified',
          expiresAt: usableUntil(proof),
          ...nextOf(patient.deletesOn),
          token,
        })
      : overStep(proof, signIn);
  }

  /**
   * The token the proof opened a moment ago, for a phone that comes back without one. Never in a
   * browser, where a used proof opens nothing: its cookie could be carried elsewhere.
   */
  async #lost(
    proof: ProofRow,
    { client }: SignInRow,
    { proofCookie, session }: SignInDevice,
  ): Promise<string | null> {
    const until = (proof.usedAt?.getTime() ?? 0) + SAID_AGAIN;
    if (client !== 'app' || until <= this.clock.now().getTime()) return null;
    if (await this.sessions.find(session)) return null;
    return this.proofs.sessionToken(proof.id, proofCookie) ?? null;
  }
}
