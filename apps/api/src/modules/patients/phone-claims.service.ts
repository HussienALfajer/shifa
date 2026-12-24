// «توثيق رقم المريض» at reception (spec A-09 criteria 28, 44; MSG-21; slice A-09-02): the phone
// behind the code a patient shows, and this clinic's active charts on that phone, each opening
// audited (the chart is the target; never the number or the code). Confirming verifies the phone
// alone: it links no chart. The claim itself lives behind the auth role (identity's PhoneClaims);
// as an invitation's answer, its step commits inside the clinic's transaction.
import { Inject, Injectable } from '@nestjs/common';
import { type PhoneClaim, type PhoneClaimVerified, patientDisplayName } from '@shifa/contracts';
import { auditEvent, patient, type Tx } from '@shifa/db';
import { and, asc, eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { PhoneClaims } from '../identity/index.ts';
import { MemberLimit } from './member-limit.ts';
import { viewerOf, visibleChart } from './visibility.ts';

/** Codes one member may try in an hour. */
export const CLAIM_TRIES = { max: 30, windowMs: 3_600_000 } as const;

@Injectable()
export class PatientPhoneClaimsService {
  readonly #tries: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PhoneClaims) private readonly claims: PhoneClaims,
    @Inject(CLOCK) clock: Clock,
  ) {
    this.#tries = new MemberLimit(CLAIM_TRIES, clock);
  }

  async find(
    scope: RequestScope,
    roles: readonly string[],
    code: string,
    requestId: string,
  ): Promise<PhoneClaim> {
    if (!this.#tries.take(scope)) throw new ApiError(429, 'rate_limited');
    const claim = await this.claims.find(code);
    const charts = await this.tenants.run(scope, async (tx) => {
      const rows = await this.#chartsOn(tx, scope, roles, claim.phoneE164);
      if (rows.length > 0) {
        await tx.insert(auditEvent).values(
          rows.map((row) => ({
            tenantId: scope.tenantId,
            actorId: scope.userId,
            targetId: row.id,
            event: 'patient.phone_claim_viewed',
            requestId,
            data: { claimId: claim.id },
          })),
        );
      }
      return rows;
    });
    return {
      claimId: claim.id,
      phone: claim.phoneE164,
      expiresAt: claim.expiresAt.toISOString(),
      charts: charts.map((row) => ({
        patientId: row.id,
        name: patientDisplayName(row),
        fileNumber: row.fileNumber,
        sex: row.sex,
        birthDate: row.birthDate,
        birthDateEstimated: row.birthDateEstimated,
      })),
    };
  }

  confirm(
    scope: RequestScope,
    roles: readonly string[],
    claimId: string,
    commandId: string,
    requestId: string,
  ): Promise<PhoneClaimVerified> {
    return this.tenants.run(scope, async (tx) => {
      const claim = await this.claims.confirm(claimId, commandId);
      if (!claim.repeated) {
        const charts = await this.#chartsOn(tx, scope, roles, claim.phoneE164);
        await tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId: claimId,
          event: 'patient.phone_verified',
          requestId,
          data: { charts: charts.length },
        });
      }
      return { verifiedAt: claim.verifiedAt.toISOString() };
    });
  }

  /** The clinic's active charts on the phone that the member may see, by file number. */
  async #chartsOn(tx: Tx, scope: RequestScope, roles: readonly string[], phoneE164: string) {
    const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
    return tx
      .select()
      .from(patient)
      .where(
        and(
          eq(patient.contactPhone, phoneE164),
          eq(patient.state, 'active'),
          visibleChart(viewer),
        ),
      )
      .orderBy(asc(patient.fileNumber));
  }
}
