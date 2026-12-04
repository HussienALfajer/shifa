// Offline reception of slices A-05-08 and A-05-09 (spec A-05 criteria 21–25; contract rows "Keep
// today on the device", "Changes since" and "Sync"): the branch's today as a snapshot, its changes
// since a cursor, and the upload of the commands made offline (`queue.offline`: the owner,
// receptionist and assistant; not in a support session). The services decide the branch, the
// reach and each command's own permission.
import { Body, Controller, Get, HttpCode, Inject, Post, Query } from '@nestjs/common';
import {
  type OfflineChanges,
  type OfflineCommandsRequest,
  type OfflineCommandsResult,
  type OfflineSnapshot,
  offlineChanges,
  offlineCommands,
  offlineSnapshot,
  type RequestBody,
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
import { OfflineCommandsService } from './offline-commands.service.ts';

@Controller('offline')
export class OfflineController {
  constructor(
    @Inject(OfflineService) private readonly offline: OfflineService,
    @Inject(OfflineCommandsService) private readonly commands: OfflineCommandsService,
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

  @RequirePermission('queue.offline')
  @NotInSupportSession()
  @Contract(offlineCommands)
  @HttpCode(200)
  @Post('commands')
  upload(
    @Body() body: RequestBody<typeof offlineCommands>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<OfflineCommandsResult> {
    const who = { scope, permissions: this.permissions, principal };
    // The contract checked each payload against its type's schema (`OfflineCommand`'s refine).
    const typed = body as OfflineCommandsRequest;
    return this.commands.upload(who, typed, request.requestId);
  }
}
