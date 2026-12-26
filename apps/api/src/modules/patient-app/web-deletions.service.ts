// Deleting the account without the app (spec A-11b criteria 6, 52, 69, 74; slice A-11b-04): a public page
// that proves the number, asks the birth year as a sign-in does, and closes the account for fourteen
// days. It opens no session. Starting does the same for every number; that a number has no account
// is said only to whoever proved it. Three wrong years are counted on the account with those of the
// sign-in, and then only an identity paper at a reception goes on. A number that a reception alone
// confirmed waits a day, and cancels at that clinic only (ADR-0069).
import { Inject, Injectable } from '@nestjs/common';
import {
  normalisePhone,
  PATIENT_RULES,
  type PhoneProof,
  type ReceptionCode,
  type WebDeletion,
  type WebDeletionConfirm,
  type WebDeletionRequest,
} from '@shifa/contracts';
import { type AuthDb, patientAccountProof, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { PatientReach } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { AUTH_DB, IdentityAudit, IdentityClaims, type ProofRequest } from '../identity/index.ts';
import {
  AccountPushes,
  type AccountRow,
  accountOfNumber,
  askByWord,
  askedOf,
  forgetMisses,
  isErased,
  isRightYear,
  missedYear,
  mustWait,
  PatientSessions,
  receptionCode,
  waitStands,
} from '../patient-account/index.ts';
import { AccountEndings } from './account-endings.ts';
import { DeletionProofs, type OwnProof, type ProofDevice } from './deletion-proofs.ts';

const PURPOSE = 'web_deletion';

const expired = () => new ApiError(410, 'proof_expired');
/** What is counted and cancelled: of a number that a reception confirmed, that clinic's alone. */
const reachOf = ({ proof }: OwnProof, { id }: AccountRow): PatientReach => ({
  accountId: id,
  sessionId: null,
  provenIn: proof.provenIn,
});
const waitOf = ({ ask }: OwnProof, since: Date) => ({ since, account: ask.accountId ?? '' });

@Injectable()
export class WebDeletions {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(IdentityClaims) private readonly identityClaims: IdentityClaims,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
    @Inject(DeletionProofs) private readonly proofs: DeletionProofs,
    @Inject(AccountEndings) private readonly endings: AccountEndings,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(AccountPushes) private readonly pushes: AccountPushes,
  ) {}

  start(
    { phone: typed, way }: WebDeletionRequest,
    request: ProofRequest,
  ): Promise<{ proof: PhoneProof; cookie: string }> {
    const phone = normalisePhone(typed);
    if (!phone.ok) {
      throw new RequestValidationError([{ path: 'body.phone', code: 'invalid_format' }]);
    }
    const of = { accountId: null, phoneE164: phone.e164, way };
    return this.proofs.start(PURPOSE, of, request);
  }

  async read(id: string, device: ProofDevice): Promise<WebDeletion> {
    return this.#view(await this.proofs.own(PURPOSE, id, device));
  }

  async claim(id: string, device: ProofDevice): Promise<ReceptionCode> {
    return this.proofs.claim(await this.proofs.own(PURPOSE, id, device), device);
  }

  async birthYear(id: string, year: number, device: ProofDevice): Promise<WebDeletion> {
    const own = await this.#goingOn(id, device);
    const left = await this.authDb.withAuth(async (tx): Promise<number | null> => {
      const account = await this.#account(tx, own);
      const asked = account && (await askedOf(tx, account.id));
      if (!account || !asked || (await this.#identified(tx, own, account))) return null;
      if (!isRightYear(account, asked, year)) {
        return missedYear(tx, this.audit, account, device.requestId);
      }
      await forgetMisses(tx, account);
      await this.#identify(tx, own);
      return null;
    });
    // Thrown after the commit: the miss is counted.
    if (left !== null) throw ApiError.yearWrong(left);
    return this.read(id, device);
  }

  /** After three wrong years: a code reception answers from an identity paper. */
  async identityClaim(id: string, device: ProofDevice): Promise<ReceptionCode> {
    const own = await this.#goingOn(id, device);
    const isClosed = await this.authDb.withAuth(async (tx) => {
      const account = await this.#account(tx, own);
      return account !== null && account.yearMisses >= PATIENT_RULES.yearTries;
    });
    if (!isClosed) throw new ApiError(409, 'conflict');
    const { proofId, phoneE164 } = own.ask;
    return receptionCode(
      await this.identityClaims.create({ purpose: PURPOSE, proofId }, phoneE164),
    );
  }

  async confirm(
    id: string,
    { commandId, appointments }: WebDeletionConfirm,
    device: ProofDevice,
  ): Promise<WebDeletion> {
    const own = await this.proofs.own(PURPOSE, id, device);
    if (own.ask.commandId === commandId) return this.#view(own);
    if (own.ask.doneAt !== null) throw new ApiError(409, 'proof_needed');
    const { state } = this.proofs.stateOf(own);
    if (state === 'expired') throw expired();
    if (state !== 'verified') throw new ApiError(409, 'proof_needed');
    const { requestId } = device;
    const { account, waits, tell } = await this.authDb.withAuth(async (tx) => {
      const found = await this.#account(tx, own);
      if (!found || !(await this.#identified(tx, own, found))) {
        throw new ApiError(409, 'proof_needed');
      }
      return { account: found, ...(await this.#wait(tx, own, found, requestId)) };
    });
    if (tell) {
      const about = { sourceId: own.ask.proofId, opensAt: tell };
      this.pushes.asked(account.id, 'deletion_asked', about);
    }
    if (!waits) {
      const patient = reachOf(own, account);
      const of = { patient, ask: own.ask, commandId, appointments, requestId };
      await this.endings.end({ ...of, source: 'web' });
    }
    return this.read(id, device);
  }

  /**
   * A number that a reception alone confirmed deletes nobody's account at once (ADR-0069): its phones
   * are told, and it waits a day as a sign-in does. `waits` while it does, or when its holder refused
   * it; `tell`: when it opens, of a wait that begins now.
   */
  async #wait(
    tx: Tx,
    own: OwnProof,
    account: AccountRow,
    requestId: string,
  ): Promise<{ waits: boolean; tell: Date | null }> {
    const { proof, ask } = own;
    if (proof.provenIn === null) return { waits: false, tell: null };
    // It is being deleted already: the day that was said stands, and nothing of it is cancelled now.
    if (account.deletesOn !== null) return { waits: true, tell: null };
    const now = this.clock.now();
    // Read under the number's lock: another request of this device may have started it.
    const since = await this.proofs.waitsSince(tx, ask.proofId);
    if (since) {
      const { state } = await waitStands(tx, waitOf(own, since), account, now);
      if (state === 'expired') throw expired();
      return { waits: state !== 'open', tell: null };
    }
    const names = (await askedOf(tx, account.id)) !== null;
    if (!(await mustWait(tx, this.sessions, { proof, account, names }))) {
      return { waits: false, tell: null };
    }
    await tx
      .update(patientAccountProof)
      .set({ waitsSince: now, accountId: account.id })
      .where(eq(patientAccountProof.proofId, ask.proofId));
    const wait = await askByWord(tx, { proof, account, now });
    const state = wait.state === 'stopped' ? 'stopped' : 'waiting';
    const data = { state, clinicId: proof.provenIn, claimId: ask.claimId } as const;
    await this.audit.record(
      { event: 'auth.patient_deletion_waits', data },
      { actorId: null, targetId: account.id, requestId },
      tx,
    );
    return { waits: true, tell: state === 'waiting' ? wait.opensAt : null };
  }

  async #view(own: OwnProof): Promise<WebDeletion> {
    const { state, expiresAt } = this.proofs.stateOf(own);
    const isDone = own.ask.doneAt !== null;
    const view: WebDeletion = {
      state: isDone ? 'verified' : state,
      expiresAt: expiresAt.toISOString(),
      next: null,
      birthYearOf: null,
      attemptsLeft: null,
      opensAt: null,
      plan: null,
      deletion: null,
    };
    if (!isDone && state !== 'verified') return view;
    const { waitsSince } = own.ask;
    const { account, asked, wait } = await this.authDb.withAuth(async (tx) => {
      const account = await this.#account(tx, own);
      const isKnown = account !== null && (isDone || (await this.#identified(tx, own, account)));
      const asked = account && !isKnown ? await askedOf(tx, account.id) : null;
      const wait =
        waitsSince && !isDone
          ? await waitStands(tx, waitOf(own, waitsSince), account, this.clock.now())
          : null;
      return { account, asked, wait };
    });
    if (!account) return { ...view, next: isDone ? 'done' : 'no_account' };
    if (asked) {
      const attemptsLeft = Math.max(0, PATIENT_RULES.yearTries - account.yearMisses);
      const next = attemptsLeft === 0 ? 'reception' : 'birth_year';
      return { ...view, next, birthYearOf: asked.of, attemptsLeft };
    }
    // Asked for before, here or in the app: it goes on the day that was said then.
    const patient = reachOf(own, account);
    const deletion = await this.endings.standing(patient);
    // Null after this very proof: restored since.
    if (deletion || isDone) return { ...view, next: 'done', deletion };
    // The number is another account's by now.
    if (wait?.state === 'expired') return { ...view, state: 'expired' };
    if (wait?.state === 'stopped') return { ...view, next: 'stopped' };
    if (wait?.state === 'waiting') {
      return { ...view, next: 'waiting', opensAt: wait.opensAt?.toISOString() ?? null };
    }
    const plan = await this.endings.plan(patient);
    return { ...view, next: plan.upcoming > 0 ? 'appointments' : 'confirm', plan };
  }

  /** The proof while it goes on; 410 `proof_expired` once it does not, or is not proven yet. */
  async #goingOn(id: string, device: ProofDevice): Promise<OwnProof> {
    const own = await this.proofs.own(PURPOSE, id, device);
    if (own.ask.doneAt !== null || this.proofs.stateOf(own).state !== 'verified') throw expired();
    return own;
  }

  async #account(tx: Tx, { ask }: OwnProof): Promise<AccountRow | null> {
    const account = await accountOfNumber(tx, ask.phoneE164);
    return account && !isErased(account, this.clock.now()) ? account : null;
  }

  /** The year was right, a paper agreed, or the account names nobody whose year could be asked. */
  async #identified(tx: Tx, own: OwnProof, account: AccountRow): Promise<boolean> {
    const { ask, claim } = own;
    if (ask.identifiedAt !== null) return true;
    if (claim?.state === 'agreed' && claim.subjectId === account.id) {
      if (await this.identityClaims.use(tx, claim.id)) await this.#identify(tx, own);
      return true;
    }
    return (await askedOf(tx, account.id)) === null;
  }

  async #identify(tx: Tx, { ask }: OwnProof): Promise<void> {
    await tx
      .update(patientAccountProof)
      .set({ identifiedAt: this.clock.now() })
      .where(eq(patientAccountProof.proofId, ask.proofId));
  }
}
