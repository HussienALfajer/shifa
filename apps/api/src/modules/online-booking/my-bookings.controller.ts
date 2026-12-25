// Booking as a signed-in patient, and «مواعيدي» (spec A-11a criteria 16, 20 to 28, 34, 36 to 39, 53, 59;
// slice A-11a-04). A patient's session opens these routes and no other; the clinic is never named by
// the request, it is found from the hold or the appointment that is the patient's own.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  type BookedAppointment,
  type BookingReview,
  type MyAppointment,
  type MyAppointmentDetail,
  type MyAppointmentList,
  type MyTurn,
  patientAppointment,
  patientAppointmentCancel,
  patientAppointmentMove,
  patientAppointments,
  patientAppointmentTurn,
  patientBookingCreate,
  patientBookingReview,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PROOF_COOKIE } from '../identity/index.ts';
import { type Caller, OnlineBookings } from './bookings.service.ts';
import { MyAppointments } from './my-appointments.service.ts';
import { type MyChange, MyChanges } from './my-changes.service.ts';

const sourceOf = (request: RequestMeta) => (request.fromApp ? 'app' : 'web');

const callerOf = (patient: PatientPrincipal, request: RequestMeta): Caller => ({
  patient,
  proofCookie: request.cookie(PROOF_COOKIE),
  source: sourceOf(request),
  requestId: request.requestId,
});

const changeOf = (patient: PatientPrincipal, id: string, request: RequestMeta): MyChange => ({
  patient,
  id,
  source: sourceOf(request),
  requestId: request.requestId,
});

@Controller('patient/bookings')
export class MyBookingsController {
  constructor(@Inject(OnlineBookings) private readonly bookings: OnlineBookings) {}

  @PatientOnly()
  @Contract(patientBookingReview)
  @HttpCode(200)
  @Post('review')
  review(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientBookingReview>,
    @ClientRequest() request: RequestMeta,
  ): Promise<BookingReview> {
    return this.bookings.review(callerOf(patient, request), body);
  }

  @PatientOnly()
  @Contract(patientBookingCreate)
  @Post()
  create(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientBookingCreate>,
    @ClientRequest() request: RequestMeta,
  ): Promise<BookedAppointment> {
    return this.bookings.confirm(callerOf(patient, request), body);
  }
}

@Controller('patient/appointments')
export class MyAppointmentsController {
  constructor(
    @Inject(MyAppointments) private readonly mine: MyAppointments,
    @Inject(MyChanges) private readonly changes: MyChanges,
  ) {}

  @PatientOnly()
  @Contract(patientAppointments)
  @Get()
  list(
    @CurrentPatient() patient: PatientPrincipal,
    @Query() query: RequestQuery<typeof patientAppointments>,
  ): Promise<MyAppointmentList> {
    return this.mine.list(patient, query);
  }

  @PatientOnly()
  @Contract(patientAppointment)
  @Get(':id')
  one(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientAppointment>,
  ): Promise<MyAppointmentDetail> {
    return this.mine.one(patient, params.id);
  }

  @PatientOnly()
  @Contract(patientAppointmentMove)
  @HttpCode(200)
  @Post(':id/move')
  move(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientAppointmentMove>,
    @Body() body: RequestBody<typeof patientAppointmentMove>,
    @ClientRequest() request: RequestMeta,
  ): Promise<MyAppointment> {
    return this.changes.move(changeOf(patient, params.id, request), body);
  }

  @PatientOnly()
  @Contract(patientAppointmentCancel)
  @HttpCode(200)
  @Post(':id/cancel')
  cancel(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientAppointmentCancel>,
    @Body() body: RequestBody<typeof patientAppointmentCancel>,
    @ClientRequest() request: RequestMeta,
  ): Promise<MyAppointment> {
    return this.changes.cancel(changeOf(patient, params.id, request), body);
  }

  @PatientOnly()
  @Contract(patientAppointmentTurn)
  @Get(':id/turn')
  turn(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientAppointmentTurn>,
  ): Promise<MyTurn> {
    return this.mine.turn(patient, params.id);
  }
}
