// The appointments bounded context (spec A-04; slices A-04-04, A-04-05): free time, booking, the
// lifecycle, «مواعيد تحتاج نقلاً» and the calendar reads. It reads schedules, types and rooms
// through the scheduling module's public surface and charts through the patients module's. It
// provides the scheduling module's bookings port (BOOKINGS_PORT) as a global provider, so the
// settings writes count the bookings they move without importing this module. Tenant work through
// TenantDb (the guard's scope); the clock from identity.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { BOOKINGS_PORT } from '../scheduling/index.ts';
import { AppointmentsController, FreeTimeController } from './appointments.controller.ts';
import { BookingService } from './booking.service.ts';
import { CalendarController, PatientAppointmentsController } from './calendar.controller.ts';
import { CalendarService } from './calendar.service.ts';
import { FreeTimeService } from './free-time.service.ts';
import { LifecycleService } from './lifecycle.service.ts';
import { MovingService } from './moving.service.ts';
import { NeedsMovingController } from './needs-moving.controller.ts';
import { NeedsMovingService } from './needs-moving.service.ts';
import { PatientAppointmentsService } from './patient-appointments.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class AppointmentsModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: AppointmentsModule,
      global: true,
      imports: [identity],
      controllers: [
        FreeTimeController,
        AppointmentsController,
        NeedsMovingController,
        CalendarController,
        PatientAppointmentsController,
      ],
      providers: [
        CalendarService,
        PatientAppointmentsService,
        FreeTimeService,
        BookingService,
        LifecycleService,
        MovingService,
        NeedsMovingService,
        { provide: BOOKINGS_PORT, useExisting: MovingService },
      ],
      exports: [BOOKINGS_PORT],
    };
  }
}
