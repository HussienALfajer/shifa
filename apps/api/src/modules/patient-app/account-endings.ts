// Asking for an account to be deleted (spec A-11b criteria 6, 51, 52; slice A-11b-04): what is still to
// come is counted and, when wanted, cancelled as its patient would; then the account closes for
// fourteen days, on every device at once. What is past its deadline stays, and so does what a
// relative's chart holds that this account neither booked nor is the parent of: it is not its to
// cancel. The cancellations go first and each is known by the command, so one that broke off half way
// is finished by asking again.
import { Inject, Injectable } from '@nestjs/common';
import {
  type AccountDeletion,
  type DeletionAppointments,
  type DeletionPlan,
  type MyAppointmentState,
  PATIENT_APP_RULES,
} from '@shifa/contracts';
import {
  type AuthDb,
  onlineBooking,
  patientAccount,
  patientAccountProof,
  phoneProof,
} from '@shifa/db';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { patientScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { derivedId } from '../../platform/derived-id.ts';
import { ApiError } from '../../platform/errors.ts';
import { AUTH_DB, IdentityAudit } from '../identity/index.ts';
import { isDone, MyChanges, MyPlaces, minesOf, myViews } from '../online-booking/index.ts';
import {
  accountOfNumber,
  isErased,
  PatientAccounts,
  PatientSessions,
} from '../patient-account/index.ts';
import { isMinor } from '../patients/index.ts';
import { PublishedCopies } from '../public-page/index.ts';
import { damascusDay } from '../usage/index.ts';
import type { AskRow } from './deletion-proofs.ts';

const DAY = 86_400_000;

interface Coming {
  id: string;
  cancellable: boolean;
  /** By the command that is asked about. */
  cancelledHere: boolean;
  /** Booked, or asked for. */
  stands: boolean;
}
const STANDS: ReadonlySet<MyAppointmentState> = new Set([
  'confirmed',
  'moved_by_clinic',
  'waiting_approval',
]);

const cancelOf = (commandId: string, id: string): string => derivedId(`${commandId}:${id}`);

@Injectable()
export class AccountEndings {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(MyChanges) private readonly changes: MyChanges,
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {}

  async plan(accountId: string): Promise<DeletionPlan> {
    const coming = (await this.#coming(accountId, null)).filter((c) => c.stands);
    return {
      upcoming: coming.length,
      cancellable: coming.filter((c) => c.cancellable).length,
      days: PATIENT_APP_RULES.deletionDays,
    };
  }

  /** What an account that is being deleted was answered, with what became of its appointments. */
  async standing(accountId: string): Promise<AccountDeletion | null> {
    const [account] = await this.authDb.withAuth((tx) =>
      tx.select().from(patientAccount).where(eq(patientAccount.id, accountId)),
    );
    if (!account?.deletesOn) return null;
    const coming = await this.#coming(accountId, account.deletionCommandId);
    return {
      deletesOn: account.deletesOn.toISOString(),
      cancelled: coming.filter((c) => c.cancelledHere).length,
      kept: coming.filter((c) => c.stands).length,
    };
  }

  /** The proof was checked by the caller; it is used up here. 409 `proof_needed` when it was. */
  async end(of: {
    accountId: string;
    ask: AskRow;
    commandId: string;
    appointments: DeletionAppointments;
    source: 'web' | 'app';
    requestId: string;
  }): Promise<AccountDeletion> {
    const { accountId, ask, commandId, source, requestId } = of;
    if (of.appointments === 'cancel') {
      const coming = await this.#coming(accountId, commandId);
      for (const { id } of coming.filter((c) => c.cancellable)) {
        const change = { patient: { accountId }, id, source, requestId };
        try {
          await this.changes.cancelWithAccount(change, cancelOf(commandId, id));
        } catch (err) {
          // Called, or its time came, since it was counted: it stays.
          if (!(err instanceof ApiError)) throw err;
        }
      }
    }
    const now = this.clock.now();
    await this.authDb.withAuth(async (tx) => {
      const account = await accountOfNumber(tx, ask.phoneE164);
      const used = await tx
        .update(phoneProof)
        .set({ usedAt: now })
        .where(and(eq(phoneProof.id, ask.proofId), isNull(phoneProof.usedAt)))
        .returning({ id: phoneProof.id });
      if (account?.id !== accountId || isErased(account, now) || used.length === 0) {
        throw new ApiError(409, 'proof_needed');
      }
      await tx
        .update(patientAccountProof)
        .set({ doneAt: now, commandId })
        .where(eq(patientAccountProof.proofId, ask.proofId));
      // Asked twice, it goes on the day it was first asked for.
      if (account.deletesOn === null) {
        const deletesOn = new Date(now.getTime() + PATIENT_APP_RULES.deletionDays * DAY);
        await tx
          .update(patientAccount)
          .set({ deletionAskedAt: now, deletesOn, deletionCommandId: commandId })
          .where(eq(patientAccount.id, accountId));
      }
      await this.sessions.endAll(tx, accountId);
      await this.audit.record(
        { event: 'auth.patient_deletion_asked' },
        { actorId: null, targetId: accountId, requestId },
        tx,
      );
    });
    const standing = await this.standing(accountId);
    if (!standing) throw new Error('a deletion not written');
    return standing;
  }

  /** What is ahead of those the account may cancel; a clinic that cannot be read fails it all. */
  async #coming(accountId: string, commandId: string | null): Promise<Coming[]> {
    const persons = await this.accounts.byId(accountId);
    const now = this.clock.now();
    const all: Coming[] = [];
    for (const tenantId of await this.places.clinics(accountId)) {
      const ids = (await this.places.ahead(accountId, tenantId, { now })).map((p) => p.id);
      if (ids.length === 0) continue;
      const found = await this.copies.ofClinic(tenantId);
      const scope = patientScope({ tenantId, actor: 'patient' });
      const read = await this.tenants.read(scope, async (tx) => {
        const booked = await tx
          .select({ id: onlineBooking.appointmentId })
          .from(onlineBooking)
          .where(
            and(eq(onlineBooking.accountId, accountId), inArray(onlineBooking.appointmentId, ids)),
          );
        const own = new Set(booked.map((b) => b.id));
        const mines = (await minesOf(tx, accountId, ids, now)).filter(({ row, booking }) => {
          const person = persons.get(booking.personId);
          // A child who is of age cancels their own.
          const isChild = person?.relation === 'child' && isMinor(person, damascusDay(now));
          return own.has(row.id) || person?.relation === 'self' || isChild;
        });
        const views = await myViews(tx, { found, mines, persons, now });
        const coming: Coming[] = [];
        for (const { id, allowed, state } of views) {
          coming.push({
            id,
            cancellable: allowed.includes('cancel'),
            cancelledHere: commandId !== null && (await isDone(tx, id, cancelOf(commandId, id))),
            stands: STANDS.has(state),
          });
        }
        return coming;
      });
      all.push(...read);
    }
    return all;
  }
}
