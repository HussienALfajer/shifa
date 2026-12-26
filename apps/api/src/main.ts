// Process entry point (bootstrap only): config, logger, database, app, signals.
import {
  assertPoolerSettings,
  chartForeignKeys,
  createAuthDb,
  createDb,
  createPatientDb,
  createPlatformDb,
  entitlementKeysInUse,
  patientPerson,
  settingKeysInUse,
  user,
} from '@shifa/db';
import { createApp } from './app.ts';
import { loadTrustedProxies } from './config/edge.ts';
import {
  ConfigError,
  loadConfig,
  loadIdentityConfig,
  loadRealtimeConfig,
  loadStorageConfig,
} from './config/env.ts';
import { loadPatientAppConfig } from './config/patient-app.ts';
import { loadPdfConfig } from './config/pdf.ts';
import { loadPoolerConfig } from './config/pooler.ts';
import { loadPushConfig } from './config/push.ts';
import { loadWhatsAppConfig } from './config/whatsapp.ts';
import {
  assertEntitlementKeysKnown,
  EntitlementCatalogue,
  PRODUCTION_ENTITLEMENTS,
} from './modules/entitlements/index.ts';
import { assertMergeStepsRegistered } from './modules/patients/index.ts';
import {
  assertSettingKeysKnown,
  PRODUCTION_SETTINGS,
  SettingCatalogue,
} from './modules/settings/index.ts';
import { describeError, errorClass } from './platform/errors.ts';
import { createLogger } from './platform/logging.ts';
import { dbObserver } from './telemetry/db.ts';
import { flushErrors, reportError } from './telemetry/errors.ts';
import { otlpLogForwarder } from './telemetry/logs.ts';

/** In-flight requests get this long after SIGTERM/SIGINT before the process gives up. */
const DRAIN_MS = 10_000;
/** A crash waits this long for its error event to be sent before the process exits. */
const CRASH_FLUSH_MS = 2000;
const SIGNALS = ['SIGTERM', 'SIGINT'] as const;
/** No account has it: the start-up check of the patient's pool reads nothing. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

function readConfig() {
  try {
    return {
      ...loadConfig(process.env),
      identity: loadIdentityConfig(process.env),
      realtime: loadRealtimeConfig(process.env),
      storage: loadStorageConfig(process.env),
      pdf: loadPdfConfig(process.env),
      whatsapp: loadWhatsAppConfig(process.env),
      push: loadPushConfig(process.env),
      patientApp: loadPatientAppConfig(process.env),
      trustedProxies: loadTrustedProxies(process.env),
      pooler: loadPoolerConfig(process.env),
    };
  } catch (err) {
    // Before the logger exists. ConfigError messages name keys only, never values.
    const message = err instanceof ConfigError ? err.message : 'configuration failed';
    process.stderr.write(`shifa-api: ${message}\n`);
    process.exit(1);
  }
}

async function main(): Promise<void> {
  const config = readConfig();
  // Telemetry was started by dist/instrument.js (--import) when the endpoint is set.
  const logger = createLogger({
    level: config.logLevel,
    ...(config.telemetry.endpoint === undefined ? {} : { forward: otlpLogForwarder() }),
  });
  // Once only: stop taking connections, report, wait briefly for the event, exit.
  const state: { crashing: boolean; server?: { close(): unknown } } = { crashing: false };
  const crash = (what: string) => (reason: unknown) => {
    if (state.crashing) return;
    state.crashing = true;
    state.server?.close();
    logger.fatal({ err: describeError(reason) }, what);
    reportError(reason, errorClass(reason));
    void flushErrors(CRASH_FLUSH_MS).finally(() => process.exit(1));
  };
  process.on('unhandledRejection', crash('unhandled rejection'));
  process.on('uncaughtException', crash('uncaught exception'));

  const db = createDb(config.databaseUrl, {
    onIdleError: (err) => {
      logger.warn({ err: describeError(err) }, 'idle database connection failed');
    },
    observer: dbObserver('app'),
  });
  const authDb = createAuthDb(config.identity.databaseUrlAuth, {
    onIdleError: (err) => {
      logger.warn({ err: describeError(err) }, 'idle identity database connection failed');
    },
    observer: dbObserver('auth'),
  });
  // Opened lazily: its first use is a super admin's request (every call writes an audit row, so
  // there is no read-only start-up probe on this pool).
  const platformDb = createPlatformDb(config.identity.databaseUrlPlatform, {
    onIdleError: (err) => {
      logger.warn({ err: describeError(err) }, 'idle platform database connection failed');
    },
    observer: dbObserver('platform'),
  });
  // A-11a-04 (ADR-0063): what a signed-in patient reads, and the times their device holds.
  const patientDb = createPatientDb(config.identity.databaseUrlPatient, {
    onIdleError: (err) => {
      logger.warn({ err: describeError(err) }, 'idle patient database connection failed');
    },
    observer: dbObserver('patient'),
  });
  // Fail fast: each factory refuses any role but its own (owner, superuser, BYPASSRLS) on first use.
  try {
    // ADR-0030: before any clinic's transaction, that nothing of one can reach the next.
    if (config.pooler) await assertPoolerSettings(config.pooler);
    await db.ping();
    await authDb.withAuth((tx) => tx.select({ id: user.id }).from(user).limit(1));
    await patientDb.withAccount(NOBODY, (tx) =>
      tx.select({ id: patientPerson.id }).from(patientPerson).limit(1),
    );
    // A-02 criterion 2: a key the plans or add-ons hold that the catalogue does not list.
    assertEntitlementKeysKnown(
      new EntitlementCatalogue(PRODUCTION_ENTITLEMENTS),
      await entitlementKeysInUse(db),
    );
    // A-02 criterion 8: a platform or plan setting value for a key the code does not declare.
    assertSettingKeysKnown(new SettingCatalogue(PRODUCTION_SETTINGS), await settingKeysInUse(db));
    // A-03 criterion 8: every table referring to a chart has a merge step.
    assertMergeStepsRegistered(await chartForeignKeys(db));
  } catch (err) {
    logger.fatal({ err: describeError(err) }, 'database check failed at startup');
    await db.close().catch(() => undefined);
    await authDb.close().catch(() => undefined);
    await platformDb.close().catch(() => undefined);
    await patientDb.close().catch(() => undefined);
    process.exit(1);
  }

  const app = await createApp({
    db,
    authDb,
    platformDb,
    patientDb,
    clinicWebUrl: config.identity.clinicWebUrl,
    secrets: {
      betterAuthSecret: config.identity.betterAuthSecret,
      hmacKey: config.identity.hmacKey,
    },
    logger,
    // A-05-05: the relay runs in every API process (SKIP LOCKED shares the work); without the
    // REALTIME_* keys it drops signals and the token route answers 503 (clients poll).
    realtime: { config: config.realtime, relay: true },
    // A-07-08: without the STORAGE_* keys the file routes answer 503.
    storage: config.storage,
    // A-08-04: without the PDF_* keys issued documents wait for their stored copy.
    pdf: config.pdf,
    // A-11a-02: without MAP_TILES_PATH the map's tiles answer 503.
    mapTilesPath: config.mapTilesPath,
    bookingWebUrl: config.bookingWebUrl,
    // A-09-02: without the WHATSAPP_* keys no number can be linked and no phone verified.
    // A-09-03: the message worker runs in every process; without the FCM_* keys no push is sent.
    whatsapp: { config: config.whatsapp, health: true, engine: true, push: config.push },
    // A-11b-04: from its day on, papers appear in the patient app by themselves.
    patientApp: config.patientApp,
    trustedProxies: config.trustedProxies,
    testRoutes: config.testRoutes,
  });
  state.server = app.getHttpServer();
  if (config.testRoutes) logger.warn('NODE_ENV=test: test-only routes are registered');
  // Said aloud, because a deployment without DEPLOYMENT_ENVIRONMENT starts like this too.
  if (config.trustedProxies.length === 0 || config.pooler === undefined) {
    logger.warn(
      { proxies: config.trustedProxies.length, poolerChecked: config.pooler !== undefined },
      'not set up as a deployment (docs/process/edge.md)',
    );
  }
  app.enableShutdownHooks([...SIGNALS], { useProcessExit: true });
  for (const signal of SIGNALS) {
    process.once(signal, () => {
      logger.info({ signal }, 'shutting down');
      setTimeout(() => {
        logger.error('shutdown did not finish in time');
        process.exit(1);
      }, DRAIN_MS).unref();
    });
  }
  await app.listen({ port: config.port, host: config.host });
  logger.info({ host: config.host, port: config.port }, 'api listening');
}

await main();
