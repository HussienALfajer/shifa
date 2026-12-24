// The clinics a person is a doctor of (A-11a-02), read on the auth path (withUser: own memberships,
// roles and clinics only): the platform names them beside a verification, and a doctor sees where
// they appear to patients. Active memberships with the doctor role; suspended clinics too.
import { Inject, Injectable } from '@nestjs/common';
import { type AuthDb, membership, roleAssignment, tenant } from '@shifa/db';
import { and, asc, eq } from 'drizzle-orm';
import { AUTH_DB } from './tokens.ts';

export interface DoctorClinic {
  clinicId: string;
  name: string;
  memberId: string;
}

@Injectable()
export class DoctorClinics {
  constructor(@Inject(AUTH_DB) private readonly authDb: AuthDb) {}

  of(userId: string): Promise<DoctorClinic[]> {
    return this.authDb.withUser(userId, (tx) =>
      tx
        .selectDistinct({ clinicId: tenant.id, name: tenant.name, memberId: membership.id })
        .from(membership)
        .innerJoin(tenant, eq(tenant.id, membership.tenantId))
        .innerJoin(
          roleAssignment,
          and(
            eq(roleAssignment.tenantId, membership.tenantId),
            eq(roleAssignment.membershipId, membership.id),
            eq(roleAssignment.role, 'doctor'),
          ),
        )
        // The auth path's own-read policies ignore status (sign-in uses them): filtered here.
        .where(and(eq(membership.userId, userId), eq(membership.status, 'active')))
        .orderBy(asc(tenant.name), asc(tenant.id)),
    );
  }
}
