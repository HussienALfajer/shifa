// The calendar's reads and the chart's appointments (spec A-04 criteria 18, 19, 37, 38; slice
// A-04-05 part 3). Every route carries `appointments.view`; the services decide the branch, a
// doctor's own reach (OD-155), `includePhone` and the chart's visibility. Every handler takes the
// scope the guard checked.
import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  type CalendarDay,
  type CalendarMonth,
  type CalendarWeek,
  type PatientAppointmentsCard,
  type PatientAppointmentsHistory,
  patientsAppointments,
  patientsAppointmentsHistory,
  type RequestParams,
  type RequestQuery,
  schedulingCalendarDay,
  schedulingCalendarMonth,
  schedulingCalendarWeek,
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
import { CalendarService } from './calendar.service.ts';
import { PatientAppointmentsService } from './patient-appointments.service.ts';

@Controller('scheduling/calendar')
export class CalendarController {
  constructor(
    @Inject(CalendarService) private readonly calendar: CalendarService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('appointments.view')
  @Contract(schedulingCalendarDay)
  @Get('day')
  day(
    @Query() query: RequestQuery<typeof schedulingCalendarDay>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<CalendarDay> {
    return this.calendar.day({ scope, permissions: this.permissions, principal }, query);
  }

  @RequirePermission('appointments.view')
  @Contract(schedulingCalendarWeek)
  @Get('week')
  week(
    @Query() query: RequestQuery<typeof schedulingCalendarWeek>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<CalendarWeek> {
    return this.calendar.week({ scope, permissions: this.permissions, principal }, query);
  }

  @RequirePermission('appointments.view')
  @Contract(schedulingCalendarMonth)
  @Get('month')
  month(
    @Query() query: RequestQuery<typeof schedulingCalendarMonth>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<CalendarMonth> {
    return this.calendar.month({ scope, permissions: this.permissions, principal }, query);
  }
}

@Controller('patients')
export class PatientAppointmentsController {
  constructor(
    @Inject(PatientAppointmentsService) private readonly appointments: PatientAppointmentsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('appointments.view')
  @Contract(patientsAppointments)
  @Get(':id/appointments')
  card(
    @Param() params: RequestParams<typeof patientsAppointments>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PatientAppointmentsCard> {
    return this.appointments.card({ scope, permissions: this.permissions, principal }, params.id);
  }

  @RequirePermission('appointments.view')
  @Contract(patientsAppointmentsHistory)
  @Get(':id/appointments/history')
  history(
    @Param() params: RequestParams<typeof patientsAppointmentsHistory>,
    @Query() query: RequestQuery<typeof patientsAppointmentsHistory>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PatientAppointmentsHistory> {
    const who = { scope, permissions: this.permissions, principal };
    return this.appointments.history(who, params.id, query.page);
  }
}
