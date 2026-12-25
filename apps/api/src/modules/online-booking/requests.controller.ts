// «طلبات الحجز» and the charts online bookings made (spec A-11a criteria 20, 22, 26, 37, 39 to 41; slice
// A-11a-04): the owner and a receptionist, in the branch of each request. A clinic without
// `public.booking` still reads what waits and may not act; what was booked stays.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  type AppointmentCard,
  type JoinedPatient,
  type OnlineRequestList,
  type OnlineRequestsCount,
  onlinePatientJoin,
  onlinePatientKeep,
  onlinePatientSimilar,
  onlineRequestAccept,
  onlineRequestDecline,
  onlineRequestsCount,
  onlineRequestsList,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type SimilarCharts,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PUBLIC_BOOKING } from '../public-page/index.ts';
import { OnlineRequests } from './requests.service.ts';
import { SimilarPatients } from './similar.service.ts';

@Controller('booking/requests')
export class OnlineRequestsController {
  constructor(
    @Inject(OnlineRequests) private readonly requests: OnlineRequests,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('booking.requests.decide')
  @Contract(onlineRequestsList)
  @Get()
  list(
    @Query() query: RequestQuery<typeof onlineRequestsList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<OnlineRequestList> {
    const { permissions } = this;
    return this.requests.list({ scope, principal, permissions }, query.branchId, query.cursor);
  }

  @RequirePermission('booking.requests.decide')
  @Contract(onlineRequestsCount)
  @Get('count')
  count(
    @Query() query: RequestQuery<typeof onlineRequestsCount>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<OnlineRequestsCount> {
    const { permissions } = this;
    return this.requests.count({ scope, principal, permissions }, query.branchId);
  }

  @RequirePermission('booking.requests.decide')
  @RequireEntitlement(PUBLIC_BOOKING)
  @Contract(onlineRequestAccept)
  @HttpCode(200)
  @Post(':appointmentId/accept')
  accept(
    @Param() params: RequestParams<typeof onlineRequestAccept>,
    @Body() body: RequestBody<typeof onlineRequestAccept>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentCard> {
    const member = { scope, principal, permissions: this.permissions };
    return this.requests.accept(member, params.appointmentId, body, request.requestId);
  }

  @RequirePermission('booking.requests.decide')
  @RequireEntitlement(PUBLIC_BOOKING)
  @Contract(onlineRequestDecline)
  @HttpCode(200)
  @Post(':appointmentId/decline')
  decline(
    @Param() params: RequestParams<typeof onlineRequestDecline>,
    @Body() body: RequestBody<typeof onlineRequestDecline>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppointmentCard> {
    const member = { scope, principal, permissions: this.permissions };
    return this.requests.decline(member, params.appointmentId, body, request.requestId);
  }
}

@Controller('booking/online-patients')
export class OnlinePatientsController {
  constructor(
    @Inject(SimilarPatients) private readonly patients: SimilarPatients,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('booking.requests.decide')
  @Contract(onlinePatientSimilar)
  @Get(':patientId/similar')
  similar(
    @Param() params: RequestParams<typeof onlinePatientSimilar>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<SimilarCharts> {
    const member = { scope, principal, permissions: this.permissions };
    return this.patients.similar(member, params.patientId, request.requestId);
  }

  @RequirePermission('booking.requests.decide')
  @RequireEntitlement(PUBLIC_BOOKING)
  @Contract(onlinePatientJoin)
  @HttpCode(200)
  @Post(':patientId/join')
  join(
    @Param() params: RequestParams<typeof onlinePatientJoin>,
    @Body() body: RequestBody<typeof onlinePatientJoin>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<JoinedPatient> {
    const member = { scope, principal, permissions: this.permissions };
    return this.patients.join(member, params.patientId, body, request.requestId);
  }

  @RequirePermission('booking.requests.decide')
  @RequireEntitlement(PUBLIC_BOOKING)
  @Contract(onlinePatientKeep)
  @HttpCode(204)
  @Post(':patientId/keep')
  keep(
    @Param() params: RequestParams<typeof onlinePatientKeep>,
    @Body() body: RequestBody<typeof onlinePatientKeep>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    const member = { scope, principal, permissions: this.permissions };
    return this.patients.keep(member, params.patientId, body, request.requestId);
  }
}
