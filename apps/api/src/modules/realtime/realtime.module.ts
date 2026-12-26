// Realtime (spec A-05 criteria 19, 20; slice A-05-05; ADR-0015): the outbox writer other modules
// call (`signal()`, through this module's index), the relay that publishes after commit, and the
// nudge after every request that wrote a signal (its transaction has committed once the handler
// answered). Without Centrifugo configured the relay drops each signal at once (clients poll).
// `relay: false` (tests by default) leaves the relay off and the outbox rows in place.
import {
  type BeforeApplicationShutdown,
  type CallHandler,
  type DynamicModule,
  type ExecutionContext,
  Inject,
  Injectable,
  Module,
  type ModuleMetadata,
  type NestInterceptor,
  type OnApplicationBootstrap,
  type Provider,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { ShifaDb } from '@shifa/db';
import { finalize, type Observable } from 'rxjs';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { REALTIME_CONFIG, type RealtimeConfig } from './config.ts';
import { MemberConnections } from './member-connections.ts';
import { CentrifugoPublisher, discardPublisher } from './publisher.ts';
import { RealtimeController } from './realtime.controller.ts';
import { RelayService } from './relay.service.ts';
import { ScreenChannels } from './screen-channels.ts';
import { takeWritten } from './signal.ts';
import { RealtimeTokenService } from './token.ts';
import { TurnChannels } from './turn-channels.ts';

export interface RealtimeOptions {
  /** Unset: the relay drops signals and the token route answers 503 `realtime_unavailable`. */
  config?: RealtimeConfig | undefined;
  /** Run the relay (production); off by default so tests read the outbox. */
  relay?: boolean;
}

type Import = NonNullable<ModuleMetadata['imports']>[number];

export const RELAY = Symbol('RELAY');
const RUN_RELAY = Symbol('RUN_RELAY');

@Injectable()
class RelayNudge implements NestInterceptor {
  constructor(@Inject(RELAY) private readonly relay: RelayService) {}

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      finalize(() => {
        if (takeWritten()) this.relay.nudge();
      }),
    );
  }
}

@Injectable()
class RelayLifecycle implements OnApplicationBootstrap, BeforeApplicationShutdown {
  constructor(
    @Inject(RELAY) private readonly relay: RelayService,
    @Inject(RUN_RELAY) private readonly run: boolean,
  ) {}

  onApplicationBootstrap(): void {
    if (this.run) this.relay.start();
  }

  /** Before any module's shutdown, so the pool is still open for a run in progress (review N5). */
  async beforeApplicationShutdown(): Promise<void> {
    await this.relay.stop();
  }
}

@Module({})
export class RealtimeModule {
  /** `flags`: the registered FlagsModule (the `realtime.staff` kill switch). */
  static register(
    { flags }: { flags: Import },
    { config, relay = false }: RealtimeOptions = {},
  ): DynamicModule {
    const providers: Provider[] = [
      { provide: REALTIME_CONFIG, useValue: config ?? null },
      { provide: RUN_RELAY, useValue: relay },
      {
        provide: RELAY,
        inject: [SHIFA_DB],
        useFactory: (db: ShifaDb) =>
          new RelayService(db, config ? new CentrifugoPublisher(config) : discardPublisher),
      },
      RelayLifecycle,
      RealtimeTokenService,
      ScreenChannels,
      MemberConnections,
      TurnChannels,
      { provide: APP_INTERCEPTOR, useClass: RelayNudge },
    ];
    return {
      module: RealtimeModule,
      // A-05-06: the queue module issues screen tokens and ends a revoked screen's connections; the
      // team and branches modules end those of a member who can work there no more.
      global: true,
      imports: [flags],
      controllers: [RealtimeController],
      providers,
      exports: [REALTIME_CONFIG, RELAY, ScreenChannels, MemberConnections, TurnChannels],
    };
  }
}
