// The scheduling bounded context (spec A-04): the branch's wall clock (zone.ts), rooms and
// appointment types (A-04-02), working hours (A-04-03); free time and booking come with A-04-04
// and A-04-05. Tenant
// work through TenantDb (the guard's scope); the clock from identity.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { RoomsService } from './rooms.service.ts';
import { SchedulesController } from './schedules.controller.ts';
import { SchedulesService } from './schedules.service.ts';
import { SchedulingController } from './scheduling.controller.ts';
import { AppointmentTypesService } from './types.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class SchedulingModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: SchedulingModule,
      imports: [identity],
      controllers: [SchedulingController, SchedulesController],
      providers: [RoomsService, AppointmentTypesService, SchedulesService],
    };
  }
}
