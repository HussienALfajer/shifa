// A patient's sign-in (spec A-11a criteria 18, 32, 52, 65; ADR-0063; slice A-11a-04) on A-09's proof of a
// phone. The start does the same for every number and never looks at whose it is. The first read
// after the proof opens the account and uses the proof up, in one transaction. A number whose
// account already books for somebody asks a birth year first, and until it is answered no answer
// holds a name: numbers are given to other people after a while. Three wrong years, counted on the
// account whichever proof they came with, leave the new holder's way and reception.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  normalisePhone,
  PATIENT_RULES,
  type PatientSignIn,
  type PatientSignInRequest,
  type PhoneProof,
  type SignInBirthYear,
} from '@shifa/contracts';
import {
  type AuthDb,
  patientAccount,
  patientConsent,
  patientPerson,
  patientSession,
  patientSignIn,
  phoneProof,
  type Tx,
} from '@shifa/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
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
import { PRIVACY_TEXT } from '../public-page/index.ts';
import { PatientSessions } from './patient-sessions.ts';

const PURPOSE = 'patient_sign_in';

/** The answer without its hold, which online booking adds. */
export interface SignInStep extends Omit<PatientSignIn, 'hold'> {
  holdId: string | null;
  /** Set when this call opened the account: the session's cookie. */
  cookie: string | null;
  /** The account it opened, with the cookie; never in an answer. */
  accountId: string | null;
}

/** What a request to go on with a sign-in carries. */
export interface SignInDevice {
  requestId: string;
  proofCookie: string | undefined;
  sessionCookie: string | undefined;
}

type SignInRow = typeof patientSignIn.$inferSelect;
type AccountRow = typeof patientAccount.$inferSelect;
interface Asked {
  of: 'holder' | 'family';
  matches: (year: number) => boolean;
}

@Injectable()
export class PatientSignIns {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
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
      { purpose: PURPOSE, phoneE164: phone.e164, userId: null },
      request,
    );
    await this.authDb.withAuth((tx) =>
      tx.insert(patientSignIn).values({
        proofId: started.proof.id,
        phoneE164: phone.e164,
        holdId: input.holdId ?? null,
        privacyVersion: input.privacyVersion,
      }),
    );
    return started;
  }

  async read(id: string, device: SignInDevice): Promise<SignInStep> {
    const { proof, signIn } = await this.#own(id, device);
    if (proof.state !== 'verified') {
      const state = this.proofs.stateOf(proof);
      return this.#step(signIn, { state, expiresAt: proof.expiresAt });
    }
    if (proof.usedAt !== null) return this.#after(proof, signIn, device);
    if (usableUntil(proof) <= this.clock.now()) return this.#over(proof, signIn);
    const opened = await this.authDb.withAuth(async (tx) => {
      const account = await this.#account(tx, signIn.phoneE164);
      const asked = account && (await askedOf(tx, account.id));
      if (account && asked) {
        return this.#step(signIn, {
          state: 'verified',
          expiresAt: usableUntil(proof),
          next: 'birth_year',
          birthYearOf: asked.of,
          attemptsLeft: PATIENT_RULES.yearTries - account.yearMisses,
        });
      }
      if (!(await this.#use(tx, proof))) return null;
      return this.#open(tx, { proof, signIn, account, requestId: device.requestId });
    });
    // Another read of this device used it a moment ago.
    return opened ?? this.#over(proof, signIn);
  }

  async birthYear(id: string, input: SignInBirthYear, device: SignInDevice): Promise<SignInStep> {
    const { proof, signIn } = await this.#own(id, device);
    const { requestId } = device;
    if (
      proof.state !== 'verified' ||
      proof.usedAt !== null ||
      usableUntil(proof) <= this.clock.now()
    ) {
      throw new ApiError(410, 'proof_expired');
    }
    const answer = await this.authDb.withAuth(async (tx): Promise<SignInStep | number | null> => {
      const account = await this.#account(tx, signIn.phoneE164);
      const asked = account && (await askedOf(tx, account.id));
      if (account && asked && input.newHolder !== true) {
        const right =
          account.yearMisses < PATIENT_RULES.yearTries && asked.matches(input.year ?? 0);
        if (!right) return this.#missed(tx, account, requestId);
      }
      if (!(await this.#use(tx, proof))) return null;
      if (account && input.newHolder === true) {
        await this.#leave(tx, account, requestId);
        const earlierIds = [account.id, ...account.earlierIds];
        return this.#open(tx, { proof, signIn, account: null, earlierIds, requestId });
      }
      if (account && account.yearMisses > 0) {
        await tx
          .update(patientAccount)
          .set({ yearMisses: 0 })
          .where(eq(patientAccount.id, account.id));
      }
      return this.#open(tx, { proof, signIn, account, requestId });
    });
    if (answer === null) throw new ApiError(410, 'proof_expired');
    // Thrown after the commit: the miss is counted.
    if (typeof answer === 'number') throw ApiError.yearWrong(answer);
    return answer;
  }

  async #own(id: string, device: SignInDevice): Promise<{ proof: ProofRow; signIn: SignInRow }> {
    const proof = await this.proofs.find(id, PURPOSE, device.proofCookie);
    if (!proof) throw new NotFoundException();
    const [signIn] = await this.authDb.withAuth((tx) =>
      tx.select().from(patientSignIn).where(eq(patientSignIn.proofId, proof.id)),
    );
    if (!signIn) throw new NotFoundException();
    return { proof, signIn };
  }

  /** The number's account, held until the transaction ends; one opening of a number at a time. */
  async #account(tx: Tx, phoneE164: string): Promise<AccountRow | null> {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended('shifa.patient:' || ${phoneE164}, 0))`,
    );
    const [row] = await tx
      .select()
      .from(patientAccount)
      .where(eq(patientAccount.phoneE164, phoneE164))
      .for('update');
    return row ?? null;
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
    of: {
      proof: ProofRow;
      signIn: SignInRow;
      account: AccountRow | null;
      /** Of a number new to its holder: the accounts it opened before. */
      earlierIds?: string[];
      requestId: string;
    },
  ): Promise<SignInStep> {
    const { proof, signIn, account, requestId } = of;
    const now = this.clock.now();
    let accountId = account?.id;
    if (accountId === undefined) {
      const [made] = await tx
        .insert(patientAccount)
        .values({
          phoneE164: signIn.phoneE164,
          earlierIds: of.earlierIds ?? [],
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
    const cookie = await this.sessions.open(tx, accountId);
    await this.audit.record(
      { event: 'auth.patient_signed_in', data: { newAccount: account === null } },
      { actorId: null, targetId: accountId, requestId },
      tx,
    );
    return this.#step(signIn, {
      state: 'verified',
      expiresAt: usableUntil(proof),
      next: 'open',
      cookie,
      accountId,
    });
  }

  /** One more wrong year; the tries left. */
  async #missed(tx: Tx, account: AccountRow, requestId: string): Promise<number> {
    if (account.yearMisses >= PATIENT_RULES.yearTries) return 0;
    await tx
      .update(patientAccount)
      .set({ yearMisses: account.yearMisses + 1 })
      .where(eq(patientAccount.id, account.id));
    await this.audit.record(
      { event: 'auth.patient_year_wrong' },
      { actorId: null, targetId: account.id, requestId },
      tx,
    );
    return PATIENT_RULES.yearTries - account.yearMisses - 1;
  }

  /** «هذا الرقم جديد لي»: the old account loses the number and every device it was open on. */
  async #leave(tx: Tx, account: AccountRow, requestId: string): Promise<void> {
    await tx.delete(patientSession).where(eq(patientSession.accountId, account.id));
    await tx
      .update(patientAccount)
      .set({ phoneE164: null, retiredAt: this.clock.now() })
      .where(eq(patientAccount.id, account.id));
    await this.audit.record(
      { event: 'auth.patient_new_holder' },
      { actorId: null, targetId: account.id, requestId },
      tx,
    );
  }

  /** After its use: open while this device still holds a session of that number's account. */
  async #after(proof: ProofRow, signIn: SignInRow, device: SignInDevice): Promise<SignInStep> {
    const patient = await this.sessions.find(device.sessionCookie);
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
      ? this.#step(signIn, { state: 'verified', expiresAt: usableUntil(proof), next: 'open' })
      : this.#over(proof, signIn);
  }

  #over(proof: ProofRow, signIn: SignInRow): SignInStep {
    return this.#step(signIn, { state: 'expired', expiresAt: usableUntil(proof) });
  }

  #step(
    signIn: SignInRow,
    of: Pick<SignInStep, 'state'> &
      Partial<
        Pick<SignInStep, 'next' | 'birthYearOf' | 'attemptsLeft' | 'cookie' | 'accountId'>
      > & {
        expiresAt: Date;
      },
  ): SignInStep {
    return {
      next: null,
      birthYearOf: null,
      attemptsLeft: null,
      cookie: null,
      accountId: null,
      ...of,
      expiresAt: of.expiresAt.toISOString(),
      holdId: signIn.holdId,
    };
  }
}

/**
 * Whose birth year opens the account: its holder's, else anyone's it books for; null for an account
 * that names nobody yet. Of someone given by their age, the year before the estimate is right too.
 */
async function askedOf(tx: Tx, accountId: string): Promise<Asked | null> {
  const persons = await tx
    .select({
      relation: patientPerson.relation,
      birthDate: patientPerson.birthDate,
      estimated: patientPerson.birthDateEstimated,
    })
    .from(patientPerson)
    .where(eq(patientPerson.accountId, accountId));
  if (persons.length === 0) return null;
  const holder = persons.filter((p) => p.relation === 'self');
  const years = (holder.length > 0 ? holder : persons).flatMap((p) => {
    const year = Number(p.birthDate.slice(0, 4));
    return p.estimated ? [year, year - 1] : [year];
  });
  return {
    of: holder.length > 0 ? 'holder' : 'family',
    matches: (year) => years.includes(year),
  };
}
