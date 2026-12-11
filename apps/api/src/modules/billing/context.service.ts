// `GET /billing/context?branchId=` (spec A-06 criteria 1–4, 7, 8, 12, 24, 47; slice A-06-02;
// contract `BillingContext`, rows Guards card and Open the dialog): what every billing screen of a
// branch needs. `billing.view` in the branch: a branch the clinic does not have answers 404, one
// the member holds no role granting it in 403 (`branch_not_held` when held elsewhere). The own
// cash session comes with A-06-05 (null until then).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { BillingContext } from '@shifa/contracts';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { branchValues, QUEUE_TICKET_WIDTH_KEY } from '../settings/index.ts';
import { activeBranches, billingValues, cashUnitsOf, enabledByBranch } from './settings-store.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

@Injectable()
export class BillingContextService {
  constructor(@Inject(TenantDb) private readonly tenants: TenantDb) {}

  read(who: Who, branchId: string): Promise<BillingContext> {
    return this.tenants.run(who.scope, async (tx) => {
      const branch = (await activeBranches(tx)).find((b) => b.id === branchId);
      if (!branch) throw new NotFoundException();
      const { here, elsewhere } = who.permissions.rolesGranting(
        who.principal,
        'billing.view',
        branchId,
      );
      if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
      const values = await billingValues(tx, who.scope.tenantId);
      const enabled = (await enabledByBranch(tx, [branchId])).get(branchId) ?? [];
      const paper = await branchValues(tx, who.scope.tenantId, branchId, [QUEUE_TICKET_WIDTH_KEY]);
      return {
        branchId,
        timeZone: branch.timeZone,
        enabled,
        base: values.base,
        cashUnits: cashUnitsOf(values),
        rounding: 'nearest_patient_favour',
        sypDisplay: values.sypDisplay,
        staleHours: values.staleHours,
        confirmChangePct: values.confirmChangePct,
        overrideMaxPct: values.overrideMaxPct,
        discountLimitPct: values.discountLimitPct,
        closeThresholdUnits: values.closeThresholdUnits,
        receiptWidth: paper.values.get(QUEUE_TICKET_WIDTH_KEY) === '58' ? '58' : '80',
        session: null,
      };
    });
  }
}
