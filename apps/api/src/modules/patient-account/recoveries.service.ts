// An account that lost its number, or whose number is out of reach, comes back by identity (spec A-11b
// criteria 3, 74; slice A-11b-04), and one that is being deleted by its holder's word (criteria 6, 52).
// The person signs in on the number they have now, into an account that names nobody yet, and says the
// old number. Nothing answers whether that number opened an account: a code is shown either way, and
// reception learns only whether the paper agrees. Then, a day after its phones were told while it still
// has its number, the older account moves to the proven one, the empty one goes, and every other
// device ends. Its medical files stay open in the clinic that read the paper alone (ADR-0069).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AccountRecovery,
  type AccountRecoveryRead,
  type ConfirmIdentity,
  normalisePhone,
} from '@shifa/contracts';
import {
  type AuthDb,
  type PatientDb,
  patientAccount,
  patientClinics,
  patientDevice,
  patientPerson,
} from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  AUTH_DB,
  IdentityAudit,
  type IdentityClaimRow,
  IdentityClaims,
} from '../identity/index.ts';
import { sameName, sameYear } from '../patients/index.ts';
import { accountOfNumber, isErased, loseNumber } from './account-door.ts';
import { AccountPushes } from './account-pushes.ts';
import { PATIENT_DB } from './patient-accounts.ts';
import { type OpenedSession, PatientSessions } from './patient-sessions.ts';
import { noteAsked, type RecoveryWait, recoveryWait } from './recovery-wait.ts';
import { receptionCode } from './sign-in-step.ts';

@Injectable()
export class Recoveries {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(IdentityClaims) private readonly claims: IdentityClaims,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
    @Inject(AccountPushes) private readonly pushes: AccountPushes,
  ) {}

  async start({ accountId }: PatientPrincipal, oldPhone: string): Promise<AccountRecovery> {
    const phone = normalisePhone(oldPhone);
    if (!phone.ok) {
      throw new RequestValidationError([{ path: 'body.oldPhone', code: 'invalid_format' }]);
    }
    if (!(await this.#isEmpty(accountId))) throw new ApiError(409, 'account_in_use');
    const made = await this.claims.create(
      { purpose: 'recovery', requesterId: accountId },
      phone.e164,
    );
    return { id: made.id, ...receptionCode(made) };
  }

  /**
   * `done` opens the older account here, once: the session that asked is over with its account. The
   * paper was read in one clinic, so `closeElsewhere` closes the account's files in every other one
   * before it moves, until that clinic agrees too; were they closed after, a failure would leave them
   * open to whoever has the account by then.
   */
  async read(
    { accountId, sessionId, client, provenIn }: PatientPrincipal,
    id: string,
    requestId: string,
    closeElsewhere: (accountId: string, clinicId: string | null) => Promise<void>,
  ): Promise<{ read: AccountRecoveryRead; cookie: string | null }> {
    const claim = await this.authDb.withAuth((tx) =>
      this.claims.latest(tx, { id, requesterId: accountId }),
    );
    if (!claim) throw new NotFoundException();
    const answer = (
      state: AccountRecoveryRead['state'],
      expiresAt: Date,
      of: { opensAt?: Date | null; opened?: OpenedSession } = {},
    ) => ({
      read: {
        state,
        expiresAt: expiresAt.toISOString(),
        opensAt: of.opensAt?.toISOString() ?? null,
        token: of.opened?.token ?? null,
      },
      cookie: of.opened?.cookie ?? null,
    });
    const state = this.claims.stateOf(claim);
    if (state !== 'agreed' || claim.subjectId === null) {
      const isOver = state === 'agreed' || state === 'used';
      return answer(isOver ? 'expired' : state, claim.expiresAt);
    }
    // Somebody was named here since the code was asked for: nothing of theirs is dropped.
    if (!(await this.#isEmpty(accountId))) throw new ApiError(409, 'account_in_use');
    const wait = await this.#waitOf(claim);
    if (wait.state !== 'open') {
      const opensAt = wait.state === 'waiting' ? wait.opensAt : null;
      return answer(wait.state, wait.until, { opensAt });
    }
    await closeElsewhere(claim.subjectId, claim.decidedIn);
    const by = { accountId, sessionId, client, provenIn, requestId };
    const opened = await this.#moveIn(claim, claim.subjectId, by);
    if (!opened) return answer('expired', wait.until);
    this.pushes.newDevice(claim.subjectId, opened.id);
    return answer('done', wait.until, { opened });
  }

  #waitOf(claim: IdentityClaimRow): Promise<RecoveryWait> {
    return this.authDb.withAuth((tx) => recoveryWait(tx, claim, this.clock.now()));
  }

  /** Reception agreed: the account's phones hear of it before it opens elsewhere. */
  async agreed(claim: IdentityClaimRow): Promise<void> {
    const { subjectId } = claim;
    if (claim.purpose !== 'recovery' || subjectId === null) return;
    const { opensAt } = await this.authDb.withAuth(async (tx) => {
      await noteAsked(tx, subjectId, this.clock.now());
      return recoveryWait(tx, claim, this.clock.now());
    });
    if (opensAt === null) return;
    this.pushes.asked(subjectId, 'opening_asked', { sourceId: claim.id, opensAt });
  }

  #moveIn(
    claim: IdentityClaimRow,
    subjectId: string,
    by: Pick<PatientPrincipal, 'accountId' | 'sessionId' | 'client' | 'provenIn'> & {
      requestId: string;
    },
  ): Promise<OpenedSession | null> {
    const now = this.clock.now();
    return this.authDb.withAuth(async (tx) => {
      const [asking] = await tx
        .select({ phone: patientAccount.phoneE164 })
        .from(patientAccount)
        .where(eq(patientAccount.id, by.accountId));
      if (!asking?.phone) return null;
      const holder = await accountOfNumber(tx, asking.phone);
      const [subject] = await tx
        .select()
        .from(patientAccount)
        .where(eq(patientAccount.id, subjectId))
        .for('update');
      if (holder?.id !== by.accountId || !subject || isErased(subject, now)) return null;
      // Used by its holder a moment ago: read again under the hold.
      if ((await recoveryWait(tx, claim, now)).state !== 'open') return null;
      if (!(await this.claims.use(tx, claim.id))) return null;
      const [device] = await tx
        .select({ model: patientDevice.model, appVersion: patientDevice.appVersion })
        .from(patientDevice)
        .where(eq(patientDevice.id, by.sessionId));
      await loseNumber(tx, this.sessions, by.accountId, now);
      await this.sessions.endAll(tx, subjectId);
      await tx
        .update(patientAccount)
        .set({
          phoneE164: asking.phone,
          retiredAt: null,
          yearMisses: 0,
          askedAt: null,
          earlierIds: [
            ...new Set(
              [...subject.earlierIds, ...holder.earlierIds].filter((i) => i !== subjectId),
            ),
          ],
        })
        .where(eq(patientAccount.id, subjectId));
      await this.audit.record(
        { event: 'auth.patient_phone_moved' },
        { actorId: null, targetId: subjectId, requestId: by.requestId },
        tx,
      );
      const { client, provenIn } = by;
      const opened = await this.sessions.open(tx, subjectId, { client, provenIn, ...device });
      await tx.delete(patientAccount).where(eq(patientAccount.id, by.accountId));
      return opened;
    });
  }

  /** Keeps an account that is being deleted; the same again answers the same. */
  async restore({ accountId }: PatientPrincipal, requestId: string): Promise<void> {
    const now = this.clock.now();
    await this.authDb.withAuth(async (tx) => {
      const [account] = await tx
        .select({ deletesOn: patientAccount.deletesOn })
        .from(patientAccount)
        .where(eq(patientAccount.id, accountId))
        .for('update');
      if (!account || isErased(account, now)) throw new ApiError(410, 'account_erased');
      if (account.deletesOn === null) return;
      await tx
        .update(patientAccount)
        .set({ deletionAskedAt: null, deletesOn: null, deletionCommandId: null })
        .where(eq(patientAccount.id, accountId));
      await this.audit.record(
        { event: 'auth.patient_restored' },
        { actorId: null, targetId: accountId, requestId },
        tx,
      );
    });
  }

  /** Whether an identity paper is that of this account's holder, or of whom it names without one. */
  async paperAgrees(accountId: string, paper: ConfirmIdentity): Promise<boolean> {
    const persons = await this.db.withAccount(accountId, (tx) => tx.select().from(patientPerson));
    const holder = persons.filter((p) => p.relation === 'self');
    const typed = { givenName: paper.given, fatherName: paper.father, familyName: paper.family };
    return (holder.length > 0 ? holder : persons).some(
      (p) =>
        sameName(typed, p) &&
        sameYear(paper.birthYear, { day: p.birthDate, estimated: p.birthDateEstimated }),
    );
  }

  async #isEmpty(accountId: string): Promise<boolean> {
    return this.db.withAccount(accountId, async (tx) => {
      const persons = await tx.$count(patientPerson);
      return persons === 0 && (await patientClinics(tx)).length === 0;
    });
  }
}
