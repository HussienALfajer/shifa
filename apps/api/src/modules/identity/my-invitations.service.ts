// Pending invitations in the clinic chooser (OD-90, OD-91; spec A-09 criterion 30): the signed-in
// person's own, found on the auth path by their account's phone, shown with the clinic's name and
// the roles only. A person whose phone is verified (A-09-02) answers one here by its id, and also
// sees the ones whose 72 hours passed, to ask the clinic for a new one; anyone else answers on the
// invitation's own link. The answer itself is the link's (InvitationsService): the link is found by
// the verified phone and its hash never leaves the server. The clinic's name and roles are read in
// the invitation's clinic (linkScope: the documented exception, the invitation being found on the
// auth path first), as the link page does.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { MyInvitation } from '@shifa/contracts';
import { type AuthDb, membership, type ShifaDb, setupLink, type Tx, tenant, user } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import { linkScope, type Principal, withScope } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { ApiError } from '../../platform/errors.ts';
import { type InvitationAnswer, InvitationsService } from './invitations.service.ts';
import { SetupLinksService } from './setup-links.service.ts';
import { AUTH_DB } from './tokens.ts';

interface Pending {
  membershipId: string;
  tenantId: string;
  tokenHash: string;
  expiresAt: Date;
}

@Injectable()
export class MyInvitations {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(SetupLinksService) private readonly links: SetupLinksService,
    @Inject(InvitationsService) private readonly invitations: InvitationsService,
  ) {}

  async list(userId: string): Promise<MyInvitation[]> {
    const { verified, pending } = await this.#own(userId);
    const now = this.clock.now();
    const out: MyInvitation[] = [];
    for (const found of pending) {
      const expired = found.expiresAt <= now;
      if (expired && !verified) continue;
      const scope = linkScope({ tenantId: found.tenantId, userId });
      const [clinic] = await withScope(this.db, scope, (tx) =>
        tx.select({ name: tenant.name }).from(tenant).where(eq(tenant.id, found.tenantId)),
      );
      out.push({
        id: found.membershipId,
        clinicName: clinic?.name ?? '',
        roles: await this.links.rolesOf(found),
        expiresAt: found.expiresAt.toISOString(),
        canAnswer: verified && !expired,
        expired,
      });
    }
    return out.sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  }

  /**
   * Accepts or declines the invitation `id` of the person's verified phone: 404 when it is not
   * theirs, 409 `phone_unverified`, 410 `invitation_expired`.
   */
  async answer(
    principal: Principal,
    id: string,
    answer: InvitationAnswer,
    requestId: string,
  ): Promise<void> {
    const { verified, pending } = await this.#own(principal.userId);
    const found = pending.find((p) => p.membershipId === id);
    if (!found) throw new NotFoundException();
    if (!verified) throw new ApiError(409, 'phone_unverified');
    if (found.expiresAt <= this.clock.now()) throw new ApiError(410, 'invitation_expired');
    await this.invitations.answer(principal, found.tokenHash, answer, requestId);
  }

  #own(userId: string): Promise<{ verified: boolean; pending: Pending[] }> {
    return this.authDb.withUser(userId, async (tx) => {
      const [person] = await tx
        .select({ verifiedAt: user.phoneVerifiedAt })
        .from(user)
        .where(eq(user.id, userId));
      const verifiedAt = person?.verifiedAt ?? null;
      return { verified: verifiedAt !== null, pending: await pendingInvitations(tx) };
    });
  }
}

/** Under withUser(): the person's unanswered invitations (the policies already require them). */
async function pendingInvitations(tx: Tx): Promise<Pending[]> {
  const rows = await tx
    .select({
      membershipId: membership.id,
      tenantId: membership.tenantId,
      tokenHash: setupLink.tokenHash,
      expiresAt: setupLink.expiresAt,
    })
    .from(membership)
    .innerJoin(
      setupLink,
      and(eq(setupLink.tenantId, membership.tenantId), eq(setupLink.membershipId, membership.id)),
    )
    .where(
      and(
        isNull(membership.userId),
        eq(membership.status, 'pending'),
        eq(setupLink.purpose, 'invitation'),
        isNull(setupLink.usedAt),
        isNull(setupLink.replacedAt),
      ),
    );
  // One entry per membership: the latest expiry of its links.
  const byMember = new Map<string, Pending>();
  for (const row of rows) {
    const seen = byMember.get(row.membershipId);
    if (!seen || seen.expiresAt < row.expiresAt) byMember.set(row.membershipId, row);
  }
  return [...byMember.values()];
}
