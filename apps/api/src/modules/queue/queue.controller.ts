// The queue's routes of slice A-05-02 (spec A-05 criteria 1–4, 7, 13, 27, 31, 32, 36; the screen
// contract's rows owned by A-05-02): today's queues of a branch, the search of today's patients
// (text in the body), a doctor's list for print (`queue.view`); arrival and the no-show on an
// appointment, and the reception device's registration (`queue.manage`). The services decide the
// branch, a doctor's own queue and the device; every handler takes the scope the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  type DeviceRef,
  devicesRegister,
  type QueueArriveResult,
  type QueueList,
  type QueueMoveResult,
  type QueueSearchResult,
  type QueueToday,
  queueArrive,
  queueList,
  queueNoShow,
  queueSearch,
  queueToday,
  queueUndoArrival,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  ReadInBody,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import type { Who } from './access.ts';
import { DevicesService } from './devices.service.ts';
import { QueueMovesService } from './moves.service.ts';
import { QueueReadsService } from './reads.service.ts';

@Controller('queue')
export class QueueController {
  constructor(
    @Inject(QueueReadsService) private readonly reads: QueueReadsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, permissions: this.permissions, principal };
  }

  @RequirePermission('queue.view')
  @Contract(queueToday)
  @Get('today')
  today(
    @Query() query: RequestQuery<typeof queueToday>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueToday> {
    return this.reads.today(this.#who(scope, principal), query.branchId, request.requestId);
  }

  /** A read by POST (the text stays out of the URL); a support session may search too. */
  @RequirePermission('queue.view')
  @ReadInBody()
  @Contract(queueSearch)
  @HttpCode(200)
  @Post('search')
  search(
    @Body() body: RequestBody<typeof queueSearch>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueSearchResult> {
    return this.reads.search(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('queue.view')
  @Contract(queueList)
  @Get(':queueId/list')
  list(
    @Param() params: RequestParams<typeof queueList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueList> {
    return this.reads.list(this.#who(scope, principal), params.queueId, request.requestId);
  }
}

@Controller('appointments')
export class QueueMovesController {
  constructor(
    @Inject(QueueMovesService) private readonly moves: QueueMovesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('queue.manage')
  @Contract(queueArrive)
  @HttpCode(200)
  @Post(':id/arrive')
  arrive(
    @Param() params: RequestParams<typeof queueArrive>,
    @Body() body: RequestBody<typeof queueArrive>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueArriveResult> {
    const who = { scope, permissions: this.permissions, principal };
    return this.moves.arrive(who, params.id, body, request.requestId);
  }

  @RequirePermission('queue.manage')
  @Contract(queueNoShow)
  @HttpCode(200)
  @Post(':id/no-show')
  noShow(
    @Param() params: RequestParams<typeof queueNoShow>,
    @Body() body: RequestBody<typeof queueNoShow>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueMoveResult> {
    const who = { scope, permissions: this.permissions, principal };
    return this.moves.noShow(who, params.id, body, request.requestId);
  }

  @RequirePermission('queue.manage')
  @Contract(queueUndoArrival)
  @HttpCode(200)
  @Post(':id/undo-arrival')
  undoArrival(
    @Param() params: RequestParams<typeof queueUndoArrival>,
    @Body() body: RequestBody<typeof queueUndoArrival>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueMoveResult> {
    const who = { scope, permissions: this.permissions, principal };
    return this.moves.undoArrive(who, params.id, body, request.requestId);
  }
}

@Controller('devices')
export class DevicesController {
  constructor(
    @Inject(DevicesService) private readonly devices: DevicesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('queue.manage')
  @Contract(devicesRegister)
  @Post()
  register(
    @Body() body: RequestBody<typeof devicesRegister>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DeviceRef> {
    const who = { scope, permissions: this.permissions, principal };
    return this.devices.register(who, body, request.requestId);
  }
}
