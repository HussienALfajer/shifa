// Realtime (spec A-05 criteria 19, 20; slice A-05-05; ADR-0015): the outbox writer other modules
// call (`signal()`, through this module's index), the relay that publishes after commit, and the
// nudge after every request that wrote a signal (its transaction has committed once the handler
// answered). Without Centrifugo configured the relay drops each signal at once (clients poll).
// `relay: false` (tests by default) leaves the relay off and the outbox rows in place.
import {
  type CallHandler,
  type DynamicModule,
  type ExecutionContext,
  Inject,
  Injectable,
  Module,
  type NestInterceptor,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  type Provider,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { ShifaDb } from '@shifa/db';
import { finalize, type Observable } from 'rxjs';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { CentrifugoPublisher, discardPublisher } from './publisher.ts';
import { RelayService } from './relay.service.ts';
import { takeWritten } from './signal.ts';

/** Centrifugo as the API reaches it (config keys REALTIME_*). */
export interface RealtimeConfig {
  /** Centrifugo's HTTP API base URL (internal). */
  apiUrl: string;
  apiKey: string;
  /** HMAC secret of connection tokens, shared with Centrifugo (≥ 32 bytes). */
  tokenSecret: string;
  /** WebSocket path on the web apps' origin, e.g. `/connection/websocket`. */
  wsPath: string;
}

export interface RealtimeOptions {
  /** Unset: the relay drops signals and the token route answers 503 `realtime_unavailable`. */
  config?: RealtimeConfig | undefined;
  /** Run the relay (production); off by default so tests read the outbox. */
  relay?: boolean;
}

export const REALTIME_CONFIG = Symbol('REALTIME_CONFIG');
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
class RelayLifecycle implements OnApplicationBootstrap, OnApplicationShutdown {
  constructor(
    @Inject(RELAY) private readonly relay: RelayService,
    @Inject(RUN_RELAY) private readonly run: boolean,
  ) {}

  onApplicationBootstrap(): void {
    if (this.run) this.relay.start();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.relay.stop();
  }
}

@Module({})
export class RealtimeModule {
  static register({ config, relay = false }: RealtimeOptions = {}): DynamicModule {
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
      { provide: APP_INTERCEPTOR, useClass: RelayNudge },
    ];
    return { module: RealtimeModule, providers, exports: [REALTIME_CONFIG, RELAY] };
  }
}
