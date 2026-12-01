// «مواعيد تحتاج نقلاً» (spec A-04 criteria 16, 36; slice A-04-05 part 2): the list and its count.
// Both carry `appointments.manage`; the service reads the branch (403 `branch_not_held` elsewhere)
// and a doctor's own reach (OD-155). Every handler takes the scope the guard checked.
import { Controller, Get, Inject, Query } from '@nestjs/common';
import {
  type NeedsMoving,
  type NeedsMovingCount,
  type RequestQuery,
  schedulingNeedsMoving,
  schedulingNeedsMovingCount,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { NeedsMovingService } from './needs-moving.service.ts';

@Controller('scheduling')
export class NeedsMovingController {
  constructor(
    @Inject(NeedsMovingService) private readonly moving: NeedsMovingService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('appointments.manage')
  @Contract(schedulingNeedsMoving)
  @Get('needs-moving')
  list(
    @Query() query: RequestQuery<typeof schedulingNeedsMoving>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NeedsMoving> {
    return this.moving.list({ scope, permissions: this.permissions, principal }, query);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingNeedsMovingCount)
  @Get('needs-moving/count')
  count(
    @Query() query: RequestQuery<typeof schedulingNeedsMovingCount>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NeedsMovingCount> {
    return this.moving.count({ scope, permissions: this.permissions, principal }, query.branchId);
  }
}
