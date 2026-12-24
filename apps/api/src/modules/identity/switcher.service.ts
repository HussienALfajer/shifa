// The clinic chooser and switcher (A-01b criteria 10, 11, 12). The person's own clinics come
// from the auth path (clinicChoices); a switch is checked against them on the server, whatever
// the client sends: a clinic without an active membership and role is not found, a suspended one
// answers 403 `clinic_suspended`, an archived branch 409 `branch_archived`, a branch without a
// role 403 `branch_not_held`, no branch for roles in several branches and none tenant-wide 400
// `branch_required` (A-01-09). The session keeps its token; only its active clinic and branch
// change, and the clinic switched to records `clinic.switched`.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { ActiveClinic, MyClinics, SwitchRequest } from '@shifa/contracts';
import { type AuthDb, auditEvent, branch, type ShifaDb, session } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { type Principal, SessionExpiredError } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { ApiError } from '../../platform/errors.ts';
import { recordSignIn } from '../usage/index.ts';
import { type ClinicChoice, clinicChoices, defaultBranch, needsBranch } from './clinic-choices.ts';
import type { InvitationAnswer } from './invitations.service.ts';
import { MyInvitations } from './my-invitations.service.ts';
import { AUTH_DB } from './tokens.ts';

@Injectable()
export class SwitcherService {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MyInvitations) private readonly invitations: MyInvitations,
  ) {}

  /** The chooser: clinics last used first and open invitations; 404 `no_clinic` for neither. */
  async myClinics(principal: Principal): Promise<MyClinics> {
    const all = await this.#clinicsOf(principal);
    if (all.clinics.length === 0 && all.invitations.length === 0) {
      throw new ApiError(404, 'no_clinic');
    }
    return all;
  }

  /** An invitation answered here (A-09-02): the chooser after it, empty when nothing is left. */
  async answerInvitation(
    principal: Principal,
    id: string,
    answer: InvitationAnswer,
    requestId: string,
  ): Promise<MyClinics> {
    await this.invitations.answer(principal, id, answer, requestId);
    return this.#clinicsOf(principal);
  }

  async #clinicsOf(principal: Principal): Promise<MyClinics> {
    const choices = await clinicChoices(this.authDb, this.db, principal.userId);
    const invitations = await this.invitations.list(principal.userId);
    return {
      clinics: choices.map((c) => ({
        tenantId: c.tenantId,
        name: c.name,
        status: c.status,
        selectable: c.selectable,
        ...(c.exportOnly ? { exportOnly: true } : {}),
        roles: c.roles,
        tenantWide: c.tenantWide,
        lastActiveAt: c.lastActiveAt?.toISOString() ?? null,
        solo: c.solo,
        branches: c.branches,
      })),
      invitations,
    };
  }

  async switch(
    principal: Principal,
    input: SwitchRequest,
    requestId: string,
  ): Promise<ActiveClinic> {
    const sessionId = principal.sessionId;
    if (sessionId === null) throw new SessionExpiredError();
    const choices = await clinicChoices(this.authDb, this.db, principal.userId);
    const choice = choices.find((c) => c.tenantId === input.tenantId);
    if (!choice) throw new NotFoundException();
    // Its owner enters a suspended clinic for its data export alone (A-12-04); the guard keeps the
    // rest closed.
    const { exportOnly } = choice;
    if (choice.status === 'suspended' && !exportOnly) throw new ApiError(403, 'clinic_suspended');
    if (!choice.selectable && !exportOnly) throw new NotFoundException();
    const branchId = exportOnly
      ? null
      : await this.#branch(principal.userId, choice, input.branchId ?? null);
    const active = { tenantId: choice.tenantId, branchId };
    const now = this.clock.now();
    // The auth step runs inside the clinic's transaction (two pools, as invitations do): a failed
    // session change rolls back the audit row; the rare failure of the clinic's commit after the
    // auth step leaves the switch without its row (accepted, as for invitations).
    await this.db.withTenant(
      { tenantId: choice.tenantId, userId: principal.userId },
      async (tx) => {
        await tx.insert(auditEvent).values({
          tenantId: choice.tenantId,
          actorId: principal.userId,
          targetId: branchId ?? choice.tenantId,
          event: 'clinic.switched',
          requestId,
          data: { branch: branchId !== null },
        });
        // A session that signed in without a clinic (not one whose clinic was suspended or left
        // since: the principal shows no clinic for those too) counts its sign-in on its first
        // choice (A-02 criterion 17).
        const [before] = await this.authDb.withAuth((auth) =>
          auth
            .select({ activeTenantId: session.activeTenantId })
            .from(session)
            .where(and(eq(session.id, sessionId), eq(session.userId, principal.userId))),
        );
        const moved = await this.authDb.withAuth((auth) =>
          auth
            .update(session)
            .set({
              activeTenantId: active.tenantId,
              activeBranchId: active.branchId,
              updatedAt: now,
            })
            .where(and(eq(session.id, sessionId), eq(session.userId, principal.userId)))
            .returning({ id: session.id }),
        );
        if (moved.length === 0) throw new SessionExpiredError();
        // A switch between clinics is no new sign-in.
        if (before?.activeTenantId === null && !exportOnly)
          await recordSignIn(tx, now, principal.userId);
      },
    );
    return active;
  }

  /** The branch asked for, if the person holds it; none asked: the only one they hold. */
  async #branch(
    userId: string,
    choice: ClinicChoice,
    wanted: string | null,
  ): Promise<string | null> {
    if (wanted === null) {
      if (needsBranch(choice)) throw new ApiError(400, 'branch_required');
      return defaultBranch(choice);
    }
    if (choice.branches.some((b) => b.id === wanted)) return wanted;
    const [row] = await this.db.withTenant({ tenantId: choice.tenantId, userId }, (tx) =>
      tx.select({ archivedAt: branch.archivedAt }).from(branch).where(eq(branch.id, wanted)),
    );
    if (row?.archivedAt) throw new ApiError(409, 'branch_archived');
    throw new ApiError(403, 'branch_not_held');
  }
}
