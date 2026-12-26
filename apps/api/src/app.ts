// Builds the Nest application on Fastify. Tests use createAdapter() + configureApp() with a
// Nest testing module, so they run exactly the production adapter, filter and logger.
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { AuthDb, PatientDb, PlatformDb, ShifaDb } from '@shifa/db';
import type { PdfServiceConfig } from '@shifa/print-templates/node';
import type { StorageConfig } from '@shifa/storage';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppModule } from './app.module.ts';
import type { IdentitySecrets } from './modules/identity/index.ts';
import type { WhatsAppOptions } from './modules/messaging/index.ts';
import type { PatientAppConfig } from './modules/patient-account/index.ts';
import type { RealtimeOptions } from './modules/realtime/index.ts';
import { registerAnswerHook } from './platform/answers.ts';
import { envelopeFor, GlobalExceptionFilter } from './platform/errors.ts';
import {
  CLIENT_REQUEST_ID_KEY,
  clientRequestId,
  type Logger,
  NestPinoLogger,
  requestIdFor,
} from './platform/logging.ts';
import { registerRequestGuard } from './platform/request-guard.ts';
import { trustNeighbours } from './platform/trusted-proxies.ts';
import { registerTelemetryHooks } from './telemetry/http.ts';

/** 1 MB: no endpoint in Release 1 takes more in JSON; a file comes in chunks below it (A-07-08). */
export const BODY_LIMIT_BYTES = 1024 * 1024;
export const REQUEST_TIMEOUT_MS = 30_000;

export function createAdapter(
  logger: Logger,
  trustedProxies: readonly string[] = [],
): FastifyAdapter {
  return new FastifyAdapter({
    loggerInstance: logger,
    bodyLimit: BODY_LIMIT_BYTES,
    // Off without a named proxy: X-Forwarded-For is then whatever the client wrote.
    trustProxy: trustNeighbours(trustedProxies),
    requestIdHeader: false,
    genReqId: requestIdFor,
    // Fastify's default 0 means no limit: a client trickling a body could hold a socket forever.
    requestTimeout: REQUEST_TIMEOUT_MS,
    // Routing errors (bad URL encoding, overlong parameters) happen before Nest's filter runs;
    // Fastify's default would echo and log the whole URL, query string included.
    frameworkErrors: (error: FastifyError, _request: FastifyRequest, reply: FastifyReply) => {
      const status = error.statusCode === 414 ? 414 : 400;
      void reply.code(status).send(envelopeFor(status));
    },
  });
}

/** Logger, global filter and response hooks; ends with the app initialised and Fastify ready. */
export async function configureApp(app: NestFastifyApplication, logger: Logger): Promise<void> {
  app.useLogger(new NestPinoLogger(logger));
  app.useGlobalFilters(new GlobalExceptionFilter(logger));
  const fastify = app.getHttpAdapter().getInstance();
  registerTelemetryHooks(fastify);
  registerRequestGuard(fastify);
  // A client's own request id goes on its lines under a separate key (logs only, never exported).
  fastify.addHook('onRequest', (request, reply, done) => {
    const clientId = clientRequestId(request.raw);
    if (clientId !== undefined) {
      // Both: Fastify writes "request completed" through reply.log.
      request.log = request.log.child({ [CLIENT_REQUEST_ID_KEY]: clientId });
      reply.log = request.log;
    }
    done();
  });
  registerAnswerHook(fastify);
  await app.init();
  await fastify.ready();
}

export async function createApp({
  db,
  authDb,
  platformDb,
  patientDb,
  secrets,
  clinicWebUrl,
  logger,
  realtime,
  storage,
  pdf,
  mapTilesPath,
  bookingWebUrl,
  whatsapp,
  patientApp,
  trustedProxies = [],
  testRoutes = false,
}: {
  db: ShifaDb;
  authDb: AuthDb;
  platformDb: PlatformDb;
  /** What a signed-in patient reads (A-11a-04, ADR-0063). */
  patientDb: PatientDb;
  secrets: IdentitySecrets;
  clinicWebUrl?: string | undefined;
  logger: Logger;
  /** Centrifugo and the relay (A-05-05). */
  realtime?: RealtimeOptions | undefined;
  /** Garage and the root keys of files (A-07-08). */
  storage?: StorageConfig | undefined;
  /** The service that makes the PDFs of issued documents (A-08-04). */
  pdf?: PdfServiceConfig | undefined;
  /** The map's PMTiles file (A-11a-02). */
  mapTilesPath?: string | undefined;
  /** Origin of the clinics' public pages (A-11a-03). */
  bookingWebUrl?: string | undefined;
  /** The WhatsApp gateway's containers and the health check (A-09-02). */
  whatsapp?: WhatsAppOptions | undefined;
  /** The patient app's versions, where it is and when it went live (A-11b-04). */
  patientApp?: PatientAppConfig | undefined;
  /** Addresses and ranges of the reverse proxy and booking-web (docs/process/edge.md). */
  trustedProxies?: readonly string[] | undefined;
  /** NODE_ENV=test only (config.testRoutes): registers platform/test-support.ts. */
  testRoutes?: boolean;
}): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register({
      db,
      authDb,
      platformDb,
      patientDb,
      secrets,
      clinicWebUrl,
      realtime,
      storage,
      pdf,
      mapTilesPath,
      bookingWebUrl,
      whatsapp,
      patientApp,
      testRoutes,
    }),
    createAdapter(logger, trustedProxies),
    // From the first line on, so errors while Nest builds providers also go through pino.
    { logger: new NestPinoLogger(logger) },
  );
  await configureApp(app, logger);
  return app;
}
