// What reception reads off an identity paper (spec A-11b criterion 74; slice A-11b-04): the member types
// the name and birth year and learns only whether they agree with the account behind the code. They
// never see the account, its phone or what the patient asked for. The check commits on the auth path;
// the clinic keeps by ids that it was made.
import { Inject, Injectable } from '@nestjs/common';
import type { ConfirmIdentity, IdentityMatch } from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { IdentityClaims } from '../identity/index.ts';
import { Recoveries } from '../patient-account/index.ts';

@Injectable()
export class IdentityChecks {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(IdentityClaims) private readonly claims: IdentityClaims,
    @Inject(Recoveries) private readonly recoveries: Recoveries,
  ) {}

  async confirm(
    scope: RequestScope,
    id: string,
    paper: ConfirmIdentity,
    requestId: string,
  ): Promise<IdentityMatch> {
    const { tenantId, userId } = scope;
    await this.tenants.run(scope, (tx) =>
      tx.insert(auditEvent).values({
        tenantId,
        actorId: userId,
        targetId: id,
        event: 'patient.identity_compared',
        requestId,
        data: {},
      }),
    );
    const agreed = await this.claims.decide(
      id,
      paper.commandId,
      { tenantId, userId, requestId },
      (accountId) => this.recoveries.paperAgrees(accountId, paper),
    );
    if (agreed) await this.recoveries.agreed(agreed);
    return { match: true };
  }
}
