// The booking and lifecycle routes (spec A-04 criteria 8–15, 17, 34, 35; slices A-04-04, A-04-05):
// a doctor's free time (`GET /scheduling/free-time`, a read for every booking role), the booking
// (`POST /appointments`), an appointment's detail (`GET /appointments/:id`, `appointments.view`)
// and its changes (confirm, cancel, reschedule). The writes carry `appointments.manage`; the
// services decide whose calendar (OD-155, booking-access.ts), the branch and
// `appointments.overbook`. Every handler takes the scope the guard checked (@CurrentScope()).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  type AppointmentCard,
  type AppointmentDetail,
  type CancelledAppointment,
  appointmentsCancel,
  appointmentsConfirm,
  appointmentsCreate,
  appointmentsDetail,
  appointmentsReschedule,
  type FreeTime,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  schedulingFreeTime,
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
import { BookingService } from './booking.service.ts';
import { FreeTimeService } from './free-time.service.ts';
import { LifecycleService } from './lifecycle.service.ts';

@Controller('scheduling')
export class FreeTimeController {
  constructor(
    @Inject(FreeTimeService) private readonly free: FreeTimeService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('appointments.manage')
  @Contract(schedulingFreeTime)
  @Get('free-time')
  freeTime(
    @Query() query: RequestQuery<typeof schedulingFreeTime>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FreeTime> {
    return this.free.freeTime(scope, this.permissions, principal, query);
  }
}

@Controller('appointments')
export class AppointmentsController {
  constructor(
    @Inject(BookingService) private readonly booking: BookingService,
    @Inject(LifecycleService) private readonly lifecycle: LifecycleService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('appointments.manage')
  @Contract(appointmentsCreate)
  @Post()
  create(
    @Body() body: RequestBody<typeof appointmentsCreate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentCard> {
    return this.booking.create(scope, this.permissions, principal, body, request.requestId);
  }

  @RequirePermission('appointments.view')
  @Contract(appointmentsDetail)
  @Get(':id')
  detail(
    @Param() params: RequestParams<typeof appointmentsDetail>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AppointmentDetail> {
    return this.lifecycle.detail({ scope, permissions: this.permissions, principal }, params.id);
  }

  @RequirePermission('appointments.manage')
  @Contract(appointmentsConfirm)
  @HttpCode(200)
  @Post(':id/confirm')
  confirm(
    @Param() params: RequestParams<typeof appointmentsConfirm>,
    @Body() body: RequestBody<typeof appointmentsConfirm>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentDetail> {
    const actor = { scope, permissions: this.permissions, principal };
    return this.lifecycle.confirm(actor, params.id, body, request.requestId);
  }

  @RequirePermission('appointments.manage')
  @Contract(appointmentsCancel)
  @HttpCode(200)
  @Post(':id/cancel')
  cancel(
    @Param() params: RequestParams<typeof appointmentsCancel>,
    @Body() body: RequestBody<typeof appointmentsCancel>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<CancelledAppointment> {
    const actor = { scope, permissions: this.permissions, principal };
    return this.lifecycle.cancel(actor, params.id, body, request.requestId);
  }

  @RequirePermission('appointments.manage')
  @Contract(appointmentsReschedule)
  @HttpCode(200)
  @Post(':id/reschedule')
  reschedule(
    @Param() params: RequestParams<typeof appointmentsReschedule>,
    @Body() body: RequestBody<typeof appointmentsReschedule>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentDetail> {
    const actor = { scope, permissions: this.permissions, principal };
    return this.lifecycle.reschedule(actor, params.id, body, request.requestId);
  }
}
