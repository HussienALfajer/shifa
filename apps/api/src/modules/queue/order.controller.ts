// The queue's routes of slice A-05-03 (spec A-05 criteria 5, 8, 29, 30, 44; the screen contract's
// rows Emergency, Order and «إعدادات الدور»): «طارئ» and a move by hand on a waiting patient
// (`queue.manage`), the branch's queue settings (`queue.setup.manage`: the owner saves, a support
// session reads). The services decide the branch, a doctor's own queue and the device; every
// handler takes the scope the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type AddWalkInResult,
  type QueueBranchSettingsResult,
  type QueueDoctorSettingResult,
  type QueueMoveResult,
  type QueueSettings,
  type QueueWalkInOptions,
  queueBranchSettingsUpdate,
  queueDoctorSettingUpdate,
  queueEmergency,
  queueMove,
  queueSettings,
  queueWalkIn,
  queueWalkInOptions,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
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
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import type { Who } from './access.ts';
import { QueueOrderService } from './order.service.ts';
import { QueueSettingsService } from './settings.service.ts';
import { WalkInsService } from './walk-ins.service.ts';

@Controller('queue')
export class QueueOrderController {
  constructor(
    @Inject(QueueOrderService) private readonly order: QueueOrderService,
    @Inject(QueueSettingsService) private readonly settings: QueueSettingsService,
    @Inject(WalkInsService) private readonly walkIns: WalkInsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, permissions: this.permissions, principal };
  }

  @RequirePermission('queue.manage')
  @Contract(queueEmergency)
  @HttpCode(200)
  @Post('entries/:appointmentId/emergency')
  emergency(
    @Param() params: RequestParams<typeof queueEmergency>,
    @Body() body: RequestBody<typeof queueEmergency>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueMoveResult> {
    return this.order.emergency(
      this.#who(scope, principal),
      params.appointmentId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('queue.manage')
  @Contract(queueMove)
  @HttpCode(200)
  @Post('entries/:appointmentId/move')
  move(
    @Param() params: RequestParams<typeof queueMove>,
    @Body() body: RequestBody<typeof queueMove>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueMoveResult> {
    return this.order.move(
      this.#who(scope, principal),
      params.appointmentId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('queue.manage')
  @Contract(queueWalkInOptions)
  @Get('walk-in-options')
  walkInOptions(
    @Query() query: RequestQuery<typeof queueWalkInOptions>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<QueueWalkInOptions> {
    return this.walkIns.options(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('queue.manage')
  @Contract(queueWalkIn)
  @Post('walk-ins')
  walkIn(
    @Body() body: RequestBody<typeof queueWalkIn>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AddWalkInResult> {
    return this.walkIns.add(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueSettings)
  @Get('settings')
  read(
    @Query() query: RequestQuery<typeof queueSettings>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<QueueSettings> {
    return this.settings.read(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueDoctorSettingUpdate)
  @Patch('settings/doctors/:memberId')
  saveDoctor(
    @Param() params: RequestParams<typeof queueDoctorSettingUpdate>,
    @Query() query: RequestQuery<typeof queueDoctorSettingUpdate>,
    @Body() body: RequestBody<typeof queueDoctorSettingUpdate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueDoctorSettingResult> {
    return this.settings.saveDoctor(
      this.#who(scope, principal),
      params.memberId,
      query.branchId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('queue.setup.manage')
  @Contract(queueBranchSettingsUpdate)
  @Patch('settings/branch/:branchId')
  saveBranch(
    @Param() params: RequestParams<typeof queueBranchSettingsUpdate>,
    @Body() body: RequestBody<typeof queueBranchSettingsUpdate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueBranchSettingsResult> {
    return this.settings.saveBranch(
      this.#who(scope, principal),
      params.branchId,
      body,
      request.requestId,
    );
  }
}
