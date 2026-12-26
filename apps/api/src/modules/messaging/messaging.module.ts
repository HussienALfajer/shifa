// Messaging (spec A-09; slices A-09-02, A-09-03; ADR-0036, ADR-0064): the WhatsApp gateway's webhook
// and calls, the clinic's number for its owner, the platform's number and stops for the super admin,
// the health check, and patients' messages with their worker (engine/). Proving a phone is
// identity's; this module carries its messages. Without a configured gateway no number can be
// linked or verified, and every patient's message becomes a member's task.
import {
  type BeforeApplicationShutdown,
  type DynamicModule,
  Inject,
  Injectable,
  Module,
  type ModuleMetadata,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { PlatformDb } from '@shifa/db';
import type { PushConfig } from '../../config/push.ts';
import type { WhatsAppConfig } from '../../config/whatsapp.ts';
import { PlatformNumber } from '../identity/index.ts';
import { Background } from './background.ts';
import { ClinicEvents } from './clinic-events.ts';
import { ClinicMessagingAdmin } from './clinic-messaging.service.ts';
import { ClinicNumber } from './clinic-number.service.ts';
import { MessageEngine, PUSH } from './engine/engine.service.ts';
import { NO_PATIENT_APP, PATIENT_APP_PORT, type PatientAppPort } from './engine/ports.ts';
import { type PushOptions, PushService } from './engine/push.ts';
import { Truth } from './engine/truth-ports.ts';
import { MessagingEventsController } from './events.controller.ts';
import { MessagingEventsService } from './events.service.ts';
import { type GatewayOptions, WhatsAppGateway } from './gateway.ts';
import { WhatsAppHealth } from './health.service.ts';
import { MessageHistoryController } from './history/history.controller.ts';
import { MessageHistoryService } from './history/history.service.ts';
import { SendAgain } from './history/send-again.ts';
import { NoticesController } from './notices/notices.controller.ts';
import { NoticesService } from './notices/notices.service.ts';
import { PlatformEvents } from './platform-events.ts';
import { PlatformMessagingController } from './platform-messaging.controller.ts';
import { PlatformMessagingAdmin } from './platform-messaging.service.ts';
import { SessionRemoval } from './removal.ts';
import { RepliesController } from './replies/replies.controller.ts';
import { RepliesService } from './replies/replies.service.ts';
import { FollowUpRemindersService } from './tasks/follow-ups.service.ts';
import { MessagingTasksController } from './tasks/tasks.controller.ts';
import { TasksService } from './tasks/tasks.service.ts';
import { GATEWAY, MESSAGING_PLATFORM_DB, WHATSAPP_CONFIG } from './tokens.ts';
import { Trials } from './trials.service.ts';
import { WhatsAppWebhookController } from './webhook.controller.ts';
import { Webhooks } from './webhook.service.ts';
import { WhatsAppController } from './whatsapp.controller.ts';

export interface WhatsAppOptions {
  /** Unset: linking answers 503 `gateway_down` and verification 503 `verification_down`. */
  config?: WhatsAppConfig | undefined;
  /** Run the health check on its timer (production); tests call it. */
  health?: boolean;
  /** Run the message worker on its timer (production); tests call it. */
  engine?: boolean;
  /** Times of the gateway client; tests shorten them. */
  gateway?: GatewayOptions;
  /** Firebase's credentials (A-09-03); unset: no push is sent. */
  push?: PushConfig | undefined;
  pushOptions?: PushOptions;
  /** The patient app's accounts and devices (A-11b-04); unset: nobody has the app. */
  patientApp?: PatientAppPort;
}

type Import = NonNullable<ModuleMetadata['imports']>[number];

const RUN_HEALTH = Symbol('RUN_HEALTH');
const RUN_ENGINE = Symbol('RUN_ENGINE');

@Injectable()
class MessagingLifecycle implements OnApplicationBootstrap, BeforeApplicationShutdown {
  constructor(
    @Inject(WHATSAPP_CONFIG) private readonly config: WhatsAppConfig | null,
    @Inject(RUN_HEALTH) private readonly runHealth: boolean,
    @Inject(PlatformNumber) private readonly number: PlatformNumber,
    @Inject(WhatsAppHealth) private readonly health: WhatsAppHealth,
    @Inject(Background) private readonly background: Background,
    @Inject(RUN_ENGINE) private readonly runEngine: boolean,
    @Inject(MessageEngine) private readonly engine: MessageEngine,
  ) {}

  onApplicationBootstrap(): void {
    // Without a gateway too: what no channel carries becomes a member's task.
    if (this.runEngine) this.engine.start();
    if (this.config === null) return;
    this.number.enable();
    if (this.runHealth) this.health.start();
  }

  /** Before any module's shutdown, so the pools are still open for what is running. */
  async beforeApplicationShutdown(): Promise<void> {
    await Promise.all([this.health.stop(), this.engine.stop()]);
    await this.background.settled();
  }
}

@Module({})
export class MessagingModule {
  static register(
    {
      platformDb,
      identity,
      entitlements,
    }: { platformDb: PlatformDb; identity: Import; entitlements: Import },
    options: WhatsAppOptions = {},
  ): DynamicModule {
    const { config, health = false, engine = false, gateway, push, pushOptions } = options;
    return {
      module: MessagingModule,
      // SendAgain is the appointments module's to call, in its own transaction.
      global: true,
      imports: [identity, entitlements],
      controllers: [
        MessagingTasksController,
        RepliesController,
        MessageHistoryController,
        NoticesController,
        WhatsAppController,
        MessagingEventsController,
        PlatformMessagingController,
        WhatsAppWebhookController,
      ],
      providers: [
        { provide: RUN_ENGINE, useValue: engine },
        { provide: PUSH, useValue: push ? new PushService(push, pushOptions) : null },
        { provide: PATIENT_APP_PORT, useValue: options.patientApp ?? NO_PATIENT_APP },
        MessageEngine,
        MessagingEventsService,
        Truth,
        TasksService,
        FollowUpRemindersService,
        RepliesService,
        MessageHistoryService,
        SendAgain,
        NoticesService,
        { provide: WHATSAPP_CONFIG, useValue: config ?? null },
        { provide: RUN_HEALTH, useValue: health },
        { provide: MESSAGING_PLATFORM_DB, useValue: platformDb },
        { provide: GATEWAY, useValue: config ? new WhatsAppGateway(config, gateway) : null },
        Background,
        SessionRemoval,
        Trials,
        ClinicEvents,
        ClinicNumber,
        PlatformEvents,
        ClinicMessagingAdmin,
        PlatformMessagingAdmin,
        Webhooks,
        WhatsAppHealth,
        MessagingLifecycle,
      ],
      exports: [
        Background,
        WhatsAppHealth,
        MessageEngine,
        SendAgain,
        PUSH,
        // A-13-02: the home page counts the two lists
        TasksService,
        FollowUpRemindersService,
      ],
    };
  }
}
