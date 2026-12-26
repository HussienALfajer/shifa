// The route matrix's samples of a super admin's help to one person (ADR-0069): an owner named by
// their membership, and a member by their phone, each with a reason.
import { membership, twoFactor } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { Sample } from './route-matrix.expected.ts';
import { clinicWithAccountOwner } from './route-matrix.fixtures.ts';

const su = () => superuserDb(workerDatabaseName());

async function ownerOf(tenantId: string) {
  const [row] = await su().select().from(membership).where(eq(membership.tenantId, tenantId));
  if (!row) throw new Error('clinic without an owner');
  return row;
}
const naming = async (tenantId: string) => ({
  membershipId: (await ownerOf(tenantId)).id,
  reason: 'other',
});

/** Somebody of a new clinic with an authenticator. */
async function enrolledPerson(): Promise<{ clinicId: string; phone: string }> {
  const clinicId = await clinicWithAccountOwner();
  const { userId, phoneE164: phone } = await ownerOf(clinicId);
  if (userId === null) throw new Error('no account');
  await su().insert(twoFactor).values({ userId, secret: 'sealed', backupCodes: 'sealed' });
  return { clinicId, phone };
}

export const PEOPLE_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /platform/clinics/:id/owner/setup-link': async (ctx) => ({
    url: `/platform/clinics/${ctx.clinicId}/owner/setup-link`,
    body: await naming(ctx.clinicId),
  }),
  'POST /platform/clinics/:id/owner/reset-mfa': async () => {
    const id = await clinicWithAccountOwner();
    return { url: `/platform/clinics/${id}/owner/reset-mfa`, body: await naming(id) };
  },
  'POST /platform/clinics/:id/owner/end-sessions': async () => {
    const id = await clinicWithAccountOwner();
    return { url: `/platform/clinics/${id}/owner/end-sessions`, body: await naming(id) };
  },
  'POST /platform/clinics/:id/members/reset-mfa': async () => {
    const { clinicId, phone } = await enrolledPerson();
    return {
      url: `/platform/clinics/${clinicId}/members/reset-mfa`,
      body: { phone, reason: 'lost_access' },
    };
  },
};
