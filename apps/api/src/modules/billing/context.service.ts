// `GET /billing/context?branchId=` (spec A-06 criteria 1–4, 7, 8, 12, 24, 47; slice A-06-02;
// contract `BillingContext`, rows Guards card and Open the dialog): what every billing screen of a
// branch needs. `billing.view` in the branch: a branch the clinic does not have answers 404, one
// the member holds no role granting it in 403 (`branch_not_held` when held elsewhere). The own
// cash session that is not closed comes with its state (A-06-05; «لم يُغلق» derived).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { BillingContext } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { branchValues, QUEUE_TICKET_WIDTH_KEY } from '../settings/index.ts';
import { stateOf, unclosedSession } from './sessions-store.ts';
import {
  activeBranches,
  activeExpenseCategories,
  billingValues,
  cashUnitsOf,
  enabledByBranch,
} from './settings-store.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** The branch's billing context for `userId` (the own session too), in `tx`; null for no branch. */
export async function contextIn(
  tx: Tx,
  tenantId: string,
  userId: string,
  branchId: string,
  clock: Clock,
): Promise<BillingContext | null> {
  const branch = (await activeBranches(tx)).find((b) => b.id === branchId);
  if (!branch) return null;
  const values = await billingValues(tx, tenantId);
  const enabled = (await enabledByBranch(tx, [branchId])).get(branchId) ?? [];
  const paper = await branchValues(tx, tenantId, branchId, [QUEUE_TICKET_WIDTH_KEY]);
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
    session: await ownSessionState(tx, userId, branchId, branch.timeZone, clock),
    expenseCategories: await activeExpenseCategories(tx),
  };
}

/** The member's own session in the branch that is not closed (A-06-05), or null. */
async function ownSessionState(
  tx: Tx,
  userId: string,
  branchId: string,
  zone: string,
  clock: Clock,
): Promise<BillingContext['session']> {
  const me = await memberOfUser(tx, userId);
  const row = me === null ? null : await unclosedSession(tx, me, branchId);
  if (!row) return null;
  const state = stateOf(row, zone, clock);
  return state === 'closed' ? null : { id: row.id, state };
}

@Injectable()
export class BillingContextService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  read(who: Who, branchId: string): Promise<BillingContext> {
    return this.tenants.run(who.scope, async (tx) => {
      if (!(await activeBranches(tx)).some((b) => b.id === branchId)) {
        throw new NotFoundException();
      }
      const { here, elsewhere } = who.permissions.rolesGranting(
        who.principal,
        'billing.view',
        branchId,
      );
      if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
      const context = await contextIn(
        tx,
        who.scope.tenantId,
        who.scope.userId,
        branchId,
        this.clock,
      );
      if (!context) throw new NotFoundException();
      return context;
    });
  }
}
