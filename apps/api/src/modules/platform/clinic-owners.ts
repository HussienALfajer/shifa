// A clinic's own fields and its owners, as a super admin sees them (A-01a criteria 3, 13): inside
// withPlatformAdmin(), whose policies show owner memberships only. A clinic may have several owners
// (co-owners an owner invited), and each may need help: all are named, and an action names one
// (ADR-0069).
import { NotFoundException } from '@nestjs/common';
import { type ClinicDetail, maskPhone } from '@shifa/contracts';
import { membership, ownerLinkExpiry, type PlatformTx, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';

/** Owner memberships (all shifa_platform can see), of one clinic or of every clinic. */
export async function ownerRows(tx: PlatformTx, tenantId?: string) {
  const rows = await tx
    .select({
      id: membership.id,
      tenantId: membership.tenantId,
      userId: membership.userId,
      name: membership.displayName,
      status: membership.status,
      phone: membership.phoneE164,
    })
    .from(membership)
    .where(tenantId ? eq(membership.tenantId, tenantId) : undefined);
  return rows.sort((a, b) => RANK[a.status] - RANK[b.status] || a.id.localeCompare(b.id));
}

/**
 * Who runs the clinic comes first: the clinics list names that one. Then who was invited, then who
 * left; the lowest id among equals, so every call says the same.
 */
const RANK = { active: 0, pending: 1, deactivated: 2 } as const;

/** The clinic's own fields and its owners; 404 when there is no such clinic. */
export async function clinicDetail(tx: PlatformTx, id: string): Promise<ClinicDetail> {
  const [clinic] = await tx.select().from(tenant).where(eq(tenant.id, id));
  if (!clinic) throw new NotFoundException();
  const owners: ClinicDetail['owners'] = [];
  for (const row of await ownerRows(tx, id)) {
    const expiry = await ownerLinkExpiry(tx, { tenantId: id, membershipId: row.id });
    owners.push({
      membershipId: row.id,
      name: row.name,
      status: row.status,
      // Masked here: the full phone never leaves the platform path (A-01-11).
      phoneMasked: maskPhone(row.phone),
      linkExpiresAt: expiry?.toISOString() ?? null,
    });
  }
  const [owner = null] = owners;
  return {
    id: clinic.id,
    name: clinic.name,
    type: clinic.type,
    status: clinic.status,
    subscriptionEnd: clinic.subscriptionEnd,
    ownerName: owner?.name ?? null,
    ownerStatus: owner?.status ?? null,
    createdAt: clinic.createdAt.toISOString(),
    owner,
    owners,
  };
}
