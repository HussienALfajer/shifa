// The queue and reception day bounded context (spec A-05; slice A-05-02 first): today's queues,
// the search of today's patients, a doctor's list, arrival, the no-show (by hand and by itself)
// and the reception devices; A-05-03 the order, walk-ins and settings; A-05-04 the calls, the
// delay, the room for the day and «دوري». It owns the queue tables (occurrences, entries,
// commands, devices, settings, calls, delays, rooms of the day); an appointment's status, history
// and ticket numbers go through the appointments module's public surface, schedules through
// scheduling's and charts through patients'. Tenant work through TenantDb (the guard's scope); the
// clock from identity. A-05-05: it provides the appointments module's TODAY_CHANGES_PORT (global),
// and every write signals through the realtime module (queue-store.ts). A-05-06: the branch's
// waiting-room screens (pairing through identity's ScreenDevices, the TV's read by device token)
// and their signals on each screen's channel. A-10-03: the branch's voice (settings, mute, what each
// screen did with each call) and the log of the calls.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { TODAY_CHANGES_PORT } from '../appointments/index.ts';
import { TURNS_PORT } from '../scheduling/index.ts';
import { CallLogService } from './call-log.service.ts';
import { QueueCallsController } from './calls.controller.ts';
import { QueueCallsService } from './calls.service.ts';
import { QueueDayService } from './day-queue.service.ts';
import { DevicesService } from './devices.service.ts';
import { QueueFigures } from './figures.ts';
import { QueueMovesService } from './moves.service.ts';
import { OfflineController } from './offline.controller.ts';
import { OfflineService } from './offline.service.ts';
import { OfflineApply } from './offline-apply.ts';
import { OfflineCommandsService } from './offline-commands.service.ts';
import { OfflineRegistration } from './offline-registration.ts';
import { QueueOrderController } from './order.controller.ts';
import { QueueOrderService } from './order.service.ts';
import { PublicQueueController } from './public-queue.controller.ts';
import { PublicQueueService } from './public-queue.service.ts';
import { DevicesController, QueueController, QueueMovesController } from './queue.controller.ts';
import { QueueReadsService } from './reads.service.ts';
import { ScreenDeviceService } from './screen-device.service.ts';
import { QueueScreensController, ScreenDeviceController } from './screens.controller.ts';
import { ScreensService } from './screens.service.ts';
import { QueueSettingsService } from './settings.service.ts';
import { StoppedTurns } from './stopped-turns.ts';
import { QueueTicketsController } from './tickets.controller.ts';
import { TicketsService } from './tickets.service.ts';
import { TodayChanges } from './today-changes.ts';
import { QueueVoiceController } from './voice.controller.ts';
import { VoiceSettingsService } from './voice-settings.service.ts';
import { WalkInsService } from './walk-ins.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class QueueModule {
  /**
   * `identity`: the registered IdentityModule (CLOCK); `flags`: the registered FlagsModule (the
   * `queue.public_page` kill switch).
   */
  static register({ identity, flags }: { identity: Import; flags: Import }): DynamicModule {
    return {
      module: QueueModule,
      global: true,
      imports: [identity, flags],
      controllers: [
        QueueController,
        QueueOrderController,
        QueueCallsController,
        QueueMovesController,
        DevicesController,
        // A-05-06: «الشاشات» and the waiting-room TV
        QueueScreensController,
        ScreenDeviceController,
        // A-05-07: a ticket's reprint and the public QR read
        QueueTicketsController,
        PublicQueueController,
        // A-05-08: offline reception's snapshot and changes
        OfflineController,
        // A-10-03: the branch's voice, the window's reports and «سجل النداءات»
        QueueVoiceController,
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
        ScreensService,
        ScreenDeviceService,
        TicketsService,
        PublicQueueService,
        OfflineService,
        // A-05-09: the offline upload, its per-type handlers and the registrations it makes
        OfflineCommandsService,
        OfflineApply,
        OfflineRegistration,
        VoiceSettingsService,
        CallLogService,
        // A-13-02: the home page's figures of the day
        QueueFigures,
        // A-05-05: A-04's writes of today move the occurrence (the appointments module's port).
        { provide: TODAY_CHANGES_PORT, useClass: TodayChanges },
        // OD-297: a leave of today stops the turns, and lets them go on (the scheduling module's port).
        { provide: TURNS_PORT, useClass: StoppedTurns },
      ],
      exports: [TODAY_CHANGES_PORT, TURNS_PORT, QueueFigures],
    };
  }
}
