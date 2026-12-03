// Offline reception's pull of slice A-05-08 (spec A-05 criterion 21; contract rows "Keep today on
// the device" and "Changes since"): the branch's today as a snapshot and its changes since a
// cursor (`queue.offline`: the owner, receptionist and assistant; not in a support session). The
// service decides the branch and the reach.
import { Controller, Get, Inject, Query } from '@nestjs/common';
import {
  type OfflineChanges,
  type OfflineSnapshot,
  offlineChanges,
  offlineSnapshot,
  type RequestQuery,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  NotInSupportSession,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { OfflineService } from './offline.service.ts';

@Controller('offline')
export class OfflineController {
  constructor(
    @Inject(OfflineService) private readonly offline: OfflineService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('queue.offline')
  @NotInSupportSession()
  @Contract(offlineSnapshot)
  @Get('snapshot')
  snapshot(
    @Query() query: RequestQuery<typeof offlineSnapshot>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<OfflineSnapshot> {
    const who = { scope, permissions: this.permissions, principal };
    return this.offline.snapshot(who, query.branchId, request.requestId);
  }

  @RequirePermission('queue.offline')
  @NotInSupportSession()
  @Contract(offlineChanges)
  @Get('changes')
  changes(
    @Query() query: RequestQuery<typeof offlineChanges>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<OfflineChanges> {
    const who = { scope, permissions: this.permissions, principal };
    return this.offline.changes(who, query.branchId, query.since, request.requestId);
  }
}
