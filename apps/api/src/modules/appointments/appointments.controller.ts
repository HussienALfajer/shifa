// The booking routes (spec A-04 criteria 8–14; slice A-04-04): a doctor's free time
// (`GET /scheduling/free-time`, a read for every booking role) and the booking itself
// (`POST /appointments`). Both carry `appointments.manage`; the services decide whose calendar
// (OD-155, booking-access.ts) and check `appointments.overbook` for `includeTaken` and `overbook`.
// Every handler takes the scope the guard checked (@CurrentScope()).
import { Body, Controller, Get, Inject, Post, Query } from '@nestjs/common';
import {
  type AppointmentCard,
  appointmentsCreate,
  type FreeTime,
  type RequestBody,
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

/** The member's role names in the scope (what "my patients only" reads, A-03-07). */
function rolesInScope(principal: Principal, scope: RequestScope): string[] {
  return principal.roles
    .filter(
      (r) =>
        r.role !== 'platform_admin' &&
        r.tenantId === scope.tenantId &&
        (r.branchId === null || r.branchId === scope.branchId),
    )
    .map((r) => r.role);
}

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
    return this.booking.create(
      scope,
      this.permissions,
      principal,
      rolesInScope(principal, scope),
      body,
      request.requestId,
    );
  }
}
