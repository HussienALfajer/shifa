// «بانتظار التوقيع» (spec A-07 criteria 21, 42; OD-234; slice A-07-07; the screen contract's rows): a
// doctor's own drafts and new addenda, and the owner's counts by doctor. Nothing of a note is in
// either answer, so they are lists of visits as the queue's cards are, not chart reads.
import { Inject, Injectable } from '@nestjs/common';
import type { UnsignedByDoctor, UnsignedVisits } from '@shifa/contracts';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { overdueByDoctor, ownUnsigned, unsignedAfterHours } from './unsigned.ts';
import type { ClinicalWho } from './visit-access.ts';

@Injectable()
export class UnsignedService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  own(who: ClinicalWho): Promise<UnsignedVisits> {
    return this.tenants.read(who.scope, async (tx) => {
      const afterHours = await unsignedAfterHours(tx, who.scope.tenantId);
      const me = await memberOfUser(tx, who.scope.userId);
      if (me === null) return { afterHours, overdue: [], today: [], empty: [], newAddenda: [] };
      const lists = await ownUnsigned(tx, who, me, this.clock.now(), afterHours);
      return { afterHours, ...lists };
    });
  }

  byDoctor(scope: RequestScope): Promise<UnsignedByDoctor> {
    return this.tenants.read(scope, async (tx) => {
      const afterHours = await unsignedAfterHours(tx, scope.tenantId);
      return { afterHours, doctors: await overdueByDoctor(tx, this.clock.now(), afterHours) };
    });
  }
}
