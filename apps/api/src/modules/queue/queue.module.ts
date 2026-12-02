// The queue and reception day bounded context (spec A-05; slice A-05-02 first): today's queues,
// the search of today's patients, a doctor's list, arrival, the no-show (by hand and by itself)
// and the reception devices; A-05-03 the order, walk-ins and settings; A-05-04 the calls, the
// delay, the room for the day and «دوري». It owns the queue tables (occurrences, entries,
// commands, devices, settings, calls, delays, rooms of the day); an appointment's status, history
// and ticket numbers go through the appointments module's public surface, schedules through
// scheduling's and charts through patients'. Tenant work through TenantDb (the guard's scope); the
// clock from identity.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { QueueCallsController } from './calls.controller.ts';
import { QueueCallsService } from './calls.service.ts';
import { QueueDayService } from './day-queue.service.ts';
import { DevicesService } from './devices.service.ts';
import { QueueMovesService } from './moves.service.ts';
import { QueueOrderController } from './order.controller.ts';
import { QueueOrderService } from './order.service.ts';
import { DevicesController, QueueController, QueueMovesController } from './queue.controller.ts';
import { QueueReadsService } from './reads.service.ts';
import { QueueSettingsService } from './settings.service.ts';
import { WalkInsService } from './walk-ins.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class QueueModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: QueueModule,
      imports: [identity],
      controllers: [
        QueueController,
        QueueOrderController,
        QueueCallsController,
        QueueMovesController,
        DevicesController,
      ],
      providers: [
        QueueMovesService,
        QueueReadsService,
        DevicesService,
        QueueOrderService,
        QueueSettingsService,
        WalkInsService,
        QueueCallsService,
        QueueDayService,
      ],
    };
  }
}
