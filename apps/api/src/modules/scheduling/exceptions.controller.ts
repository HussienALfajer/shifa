// The exception routes and a doctor's resolved shifts (spec A-04 criteria 6, 7; slice A-04-03
// part 2). Each carries `appointments.manage` (one key per route); the service decides per
// branch with where the member holds `schedules.manage` and `schedules.manage_own`
// (schedule-access.ts). A support session holds the owner's grants and reads.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type ExceptionPreview,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type ResolvedShiftList,
  type ScheduleException,
  type ScheduleExceptionList,
  schedulingExceptionsCreate,
  schedulingExceptionsList,
  schedulingExceptionEditPreview,
  schedulingExceptionsPreview,
  schedulingExceptionsRemove,
  schedulingExceptionsUpdate,
  schedulingShifts,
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
import { ExceptionsService } from './exceptions.service.ts';
import type { ScheduleAccess } from './schedule-access.ts';

@Controller('scheduling')
export class ExceptionsController {
  constructor(
    @Inject(ExceptionsService) private readonly exceptions: ExceptionsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #access(principal: Principal): ScheduleAccess {
    return {
      all: this.permissions.branchesHolding(principal, 'schedules.manage'),
      own: this.permissions.branchesHolding(principal, 'schedules.manage_own'),
    };
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingExceptionsList)
  @Get('exceptions')
  list(
    @Query() query: RequestQuery<typeof schedulingExceptionsList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ScheduleExceptionList> {
    return this.exceptions.list(scope, this.#access(principal), query);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingExceptionsCreate)
  @Post('exceptions')
  create(
    @Body() body: RequestBody<typeof schedulingExceptionsCreate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ScheduleException> {
    return this.exceptions.create(scope, this.#access(principal), body, request.requestId);
  }

  /** A-04-05: the bookings the add would move (computes, stores nothing). */
  @RequirePermission('appointments.manage')
  @Contract(schedulingExceptionsPreview)
  @HttpCode(200)
  @Post('exceptions/preview')
  preview(
    @Body() body: RequestBody<typeof schedulingExceptionsPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ExceptionPreview> {
    const roles = principal.roles
      .filter((r) => r.role !== 'platform_admin' && r.tenantId === principal.tenantId)
      .map((r) => r.role);
    return this.exceptions.preview(scope, this.#access(principal), body, roles);
  }

  /** A-04-08 review B2: the bookings the edit would move (computes, stores nothing). */
  @RequirePermission('appointments.manage')
  @Contract(schedulingExceptionEditPreview)
  @HttpCode(200)
  @Post('exceptions/:id/preview')
  previewEdit(
    @Param() params: RequestParams<typeof schedulingExceptionEditPreview>,
    @Body() body: RequestBody<typeof schedulingExceptionEditPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ExceptionPreview> {
    const roles = principal.roles
      .filter((r) => r.role !== 'platform_admin' && r.tenantId === principal.tenantId)
      .map((r) => r.role);
    return this.exceptions.previewEdit(scope, this.#access(principal), params.id, body, roles);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingExceptionsUpdate)
  @Patch('exceptions/:id')
  update(
    @Param() params: RequestParams<typeof schedulingExceptionsUpdate>,
    @Body() body: RequestBody<typeof schedulingExceptionsUpdate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ScheduleException> {
    const access = this.#access(principal);
    return this.exceptions.update(scope, access, params.id, body, request.requestId);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingExceptionsRemove)
  @Delete('exceptions/:id')
  remove(
    @Param() params: RequestParams<typeof schedulingExceptionsRemove>,
    @Query() query: RequestQuery<typeof schedulingExceptionsRemove>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ScheduleException> {
    const access = this.#access(principal);
    const expected = query.expectedUpdatedAt;
    return this.exceptions.remove(scope, access, params.id, expected, request.requestId);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingShifts)
  @Get('shifts')
  shifts(
    @Query() query: RequestQuery<typeof schedulingShifts>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ResolvedShiftList> {
    return this.exceptions.shifts(scope, this.#access(principal), query);
  }
}
