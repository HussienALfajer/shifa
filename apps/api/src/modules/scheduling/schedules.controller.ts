// The working-hours routes (spec A-04 criteria 4, 5, 7; slice A-04-03 part 1). One route serves
// every role that sets hours, so each carries `appointments.manage` (held by every holder of
// `schedules.manage` or `schedules.manage_own`) and the handler checks the two keys in the branch
// the request names: `schedules.manage` there → every doctor of the branch; `schedules.manage_own`
// there → the member's own week only; either key held only in other branches → 403
// `branch_not_held`; neither → 403 `forbidden` (the assistant). A support session holds the
// owner's grants and reads (its writes are refused by the guard).
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type BookingDoctorList,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type Schedule,
  type ScheduleDoctorList,
  type SchedulePreview,
  schedulingDoctors,
  schedulingScheduleGet,
  schedulingSchedulePendingCancel,
  schedulingSchedulePreview,
  schedulingScheduleSet,
  schedulingSchedulesList,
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
import { ApiError } from '../../platform/errors.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import {
  reachIn,
  reachOrNull,
  type ScheduleAccess,
  type ScheduleReach,
} from './schedule-access.ts';
import { SchedulesService } from './schedules.service.ts';

const inBranch = (held: ReadonlySet<string> | null, branchId: string): boolean =>
  held === null || held.has(branchId);

@Controller('scheduling')
export class SchedulesController {
  constructor(
    @Inject(SchedulesService) private readonly schedules: SchedulesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #access(principal: Principal): ScheduleAccess {
    return {
      all: this.permissions.branchesHolding(principal, 'schedules.manage'),
      own: this.permissions.branchesHolding(principal, 'schedules.manage_own'),
    };
  }

  /** Whose weeks the member sets in `branchId`, or the refusal. */
  #reach(principal: Principal, branchId: string): ScheduleReach {
    return reachIn(this.#access(principal), branchId);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingSchedulesList)
  @Get('schedules')
  list(
    @Query() query: RequestQuery<typeof schedulingSchedulesList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ScheduleDoctorList> {
    // The branch's list is for those who set every doctor's hours.
    if (this.#reach(principal, query.branchId) !== 'all') throw new ApiError(403, 'forbidden');
    return this.schedules.list(scope, query.branchId);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingScheduleGet)
  @Get('schedules/:id')
  get(
    @Param() params: RequestParams<typeof schedulingScheduleGet>,
    @Query() query: RequestQuery<typeof schedulingScheduleGet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Schedule> {
    const reach = this.#reach(principal, query.branchId);
    return this.schedules.get(scope, reach, params.id, query.branchId);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingScheduleSet)
  @Put('schedules/:id')
  set(
    @Param() params: RequestParams<typeof schedulingScheduleSet>,
    @Body() body: RequestBody<typeof schedulingScheduleSet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Schedule> {
    const reach = this.#reach(principal, body.branchId);
    return this.schedules.set(scope, reach, params.id, body, request.requestId);
  }

  /** A-04-05: what the save would send to «مواعيد تحتاج نقلاً» (computes, stores nothing). */
  @RequirePermission('appointments.manage')
  @Contract(schedulingSchedulePreview)
  @HttpCode(200)
  @Post('schedules/:id/preview')
  preview(
    @Param() params: RequestParams<typeof schedulingSchedulePreview>,
    @Body() body: RequestBody<typeof schedulingSchedulePreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SchedulePreview> {
    const reach = this.#reach(principal, body.branchId);
    return this.schedules.preview(scope, reach, params.id, body);
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingSchedulePendingCancel)
  @HttpCode(204)
  @Delete('schedules/:id/pending')
  async cancelPending(
    @Param() params: RequestParams<typeof schedulingSchedulePendingCancel>,
    @Query() query: RequestQuery<typeof schedulingSchedulePendingCancel>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    const reach = this.#reach(principal, query.branchId);
    await this.schedules.cancelPending(
      scope,
      reach,
      params.id,
      query.branchId,
      query.expectedUpdatedAt,
      request.requestId,
    );
  }

  @RequirePermission('appointments.manage')
  @Contract(schedulingDoctors)
  @Get('doctors')
  doctors(
    @Query() query: RequestQuery<typeof schedulingDoctors>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BookingDoctorList> {
    const booking = this.permissions.branchesHolding(principal, 'appointments.manage');
    if (!inBranch(booking, query.branchId)) throw new ApiError(403, 'branch_not_held');
    // A doctor books their own calendar only (OD-155): `schedules.manage_own` without
    // `schedules.manage` in the branch.
    const selfOnly = reachOrNull(this.#access(principal), query.branchId) === 'own';
    return this.schedules.bookingDoctors(scope, query.branchId, selfOnly);
  }
}
