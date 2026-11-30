// The appointments bounded context (spec A-04; slice A-04-04): free time and booking; A-04-05 adds
// the lifecycle, «مواعيد تحتاج نقلاً» and the calendar reads. It reads schedules, types and rooms
// through the scheduling module's public surface and charts through the patients module's. Tenant
// work through TenantDb (the guard's scope); the clock from identity.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { AppointmentsController, FreeTimeController } from './appointments.controller.ts';
import { BookingService } from './booking.service.ts';
import { FreeTimeService } from './free-time.service.ts';
import { LifecycleService } from './lifecycle.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class AppointmentsModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: AppointmentsModule,
      imports: [identity],
      controllers: [FreeTimeController, AppointmentsController],
      providers: [FreeTimeService, BookingService, LifecycleService],
    };
  }
}
