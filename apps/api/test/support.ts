// Shared helpers for API tests: an app built exactly like production (same adapter, filter and
// logger), with optional test-only controllers and every log line captured in memory.
import { Writable } from 'node:stream';
import type { Type } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { type Contract, defineContract, type HttpMethod } from '@shifa/contracts';
import type { AuthDb, PatientDb, PlatformDb, ShifaDb } from '@shifa/db';
import type { PdfServiceConfig } from '@shifa/print-templates/node';
import type { StorageConfig } from '@shifa/storage';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ROLE_GRANTS } from '../src/access/access.module.ts';
import { AUTH_PORT, type AuthPort } from '../src/access/auth.port.ts';
import { type PermissionDefinition, PRODUCTION_PERMISSIONS } from '../src/access/permissions.ts';
import { PRODUCTION_GRANTS, ROLES, type RoleGrants } from '../src/access/roles.ts';
import { AppModule } from '../src/app.module.ts';
import { configureApp, createAdapter } from '../src/app.ts';
import { loadPatientAppConfig, type PatientAppConfig } from '../src/config/patient-app.ts';
import type { ClinicalContent } from '../src/modules/clinical-lists/index.ts';
import {
  type EntitlementDefinition,
  PRODUCTION_ENTITLEMENTS,
} from '../src/modules/entitlements/index.ts';
import { type FlagDefinition, PRODUCTION_FLAGS } from '../src/modules/flags/index.ts';
import type { WhatsAppOptions } from '../src/modules/messaging/index.ts';
import type { RealtimeOptions } from '../src/modules/realtime/index.ts';
import { PRODUCTION_SETTINGS, type SettingDefinition } from '../src/modules/settings/index.ts';
import type { Clock } from '../src/platform/clock.ts';
import { createLogger } from '../src/platform/logging.ts';
import { otlpLogForwarder } from '../src/telemetry/logs.ts';

/** Response schema of test-only routes that are not about contracts. */
export const TestAnything = z.unknown().meta({ id: 'TestAnything' });

const capitalise = (word: string) =>
  `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`;

/**
 * A minimal contract for a test-only route: any 200 body, and string path parameters for each
 * `:name` in `path` (OpenAPI needs them declared).
 */
export function testContract(method: HttpMethod, path: string): Contract {
  const words = [method, ...path.split(/[^a-zA-Z0-9]+/)].filter(Boolean).map(capitalise);
  const operationId = `test${words.join('')}`;
  const names = [...path.matchAll(/:([A-Za-z0-9_]+)/g)].map((m) => m[1] ?? '');
  const params =
    names.length > 0
      ? z
          .object(Object.fromEntries(names.map((name) => [name, z.string()])))
          .meta({ id: `${operationId.charAt(0).toUpperCase()}${operationId.slice(1)}Params` })
      : undefined;
  // Methods that carry a body accept any body, so handlers may read @Body().
  const body =
    method === 'POST' || method === 'PUT' || method === 'PATCH' ? TestAnything : undefined;
  const request = { ...(params ? { params } : {}), ...(body ? { body } : {}) };
  return defineContract({
    operationId,
    method,
    path,
    ...(params || body ? { request } : {}),
    // Nest's default success status: 201 for POST, 200 otherwise.
    responses: { [method === 'POST' ? 201 : 200]: TestAnything },
  });
}

/** One parsed pino line. */
export interface LogRecord {
  msg?: unknown;
  [field: string]: unknown;
}

export interface CapturedLogs {
  stream: Writable;
  /** Every log line written so far, as raw JSON text. */
  text(): string;
  /** Parsed log records. */
  records(): LogRecord[];
}

export function captureLogs(): CapturedLogs {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer | string, _enc, done) {
      chunks.push(chunk.toString());
      done();
    },
  });
  const text = () => chunks.join('');
  return {
    stream,
    text,
    records: () =>
      text()
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => JSON.parse(line) as LogRecord),
  };
}

/** A database that must never be reached: every call is counted and rejected. */
export function offlineDb(): ShifaDb & { calls: number } {
  const db = {
    calls: 0,
    withTenant: () => {
      db.calls += 1;
      return Promise.reject(new Error('offline test database'));
    },
    ping: () => {
      db.calls += 1;
      return Promise.reject(new Error('offline test database'));
    },
    close: () => Promise.resolve(),
  };
  return db;
}

/** An identity database that must never be reached (apps that never sign anyone in). */
export function offlineAuthDb(): AuthDb {
  const refuse = () => Promise.reject(new Error('offline test identity database'));
  return {
    withAuth: refuse,
    withUser: refuse,
    withSetupLink: refuse,
    withUserLink: refuse,
    withHandoff: refuse,
    close: () => Promise.resolve(),
  };
}

/** A platform database that must never be reached (apps without super-admin calls). */
export function offlinePlatformDb(): PlatformDb {
  return {
    withPlatformAdmin: () => Promise.reject(new Error('offline test platform database')),
    close: () => Promise.resolve(),
  };
}

/** A patient's database that must never be reached (apps without a patient's call). */
export function offlinePatientDb(): PatientDb {
  const refuse = () => Promise.reject(new Error('offline test patient database'));
  return {
    withAccount: refuse,
    withAccountIn: refuse,
    withDevice: refuse,
    close: () => Promise.resolve(),
  };
}

/** Test-only secrets: never used outside tests. */
export const TEST_SECRETS = {
  betterAuthSecret: 'test-better-auth-secret-0123456789abcdef',
  hmacKey: 'test-auth-hmac-key-0123456789abcdef01234',
} as const;

export interface TestApp {
  app: NestFastifyApplication;
  logs: CapturedLogs;
  /** Every route Fastify registered, as `METHOD /url` (automatic HEAD twins of GET left out). */
  routes: string[];
}

export async function buildTestApp({
  db,
  authDb = offlineAuthDb(),
  platformDb = offlinePlatformDb(),
  patientDb = offlinePatientDb(),
  clock,
  clinicWebUrl,
  beforeInit,
  controllers = [],
  auth,
  grants,
  permissions,
  entitlements,
  flags,
  settings,
  clinicalContent,
  forwardLogs = false,
  realtime,
  storage,
  pdf,
  mapTilesPath,
  whatsapp,
  patientAppSince,
  patientApp,
  trustedProxies,
  testRoutes = false,
}: {
  db: ShifaDb;
  /** shifa_auth handle for the identity module; offline by default. */
  authDb?: AuthDb;
  /** shifa_platform handle for the super-admin API; offline by default. */
  platformDb?: PlatformDb;
  /** shifa_patient handle for a patient's own reads (A-11a-04); offline by default. */
  patientDb?: PatientDb;
  /** Origin of the clinic web app in setup links. */
  clinicWebUrl?: string;
  /** Clock of the identity module (session limits, locks); the system clock by default. */
  clock?: Clock;
  /** Runs on the Fastify instance before the app initialises (raw-route tests). */
  beforeInit?: (fastify: FastifyInstance) => void;
  /** Register the test-only routes of src/platform/test-support.ts (as NODE_ENV=test does). */
  testRoutes?: boolean;
  /** Also send every log line to the OpenTelemetry log pipeline (telemetry tests). */
  forwardLogs?: boolean;
  controllers?: Type[];
  /** Replaces the production BetterAuthAdapter. */
  auth?: AuthPort;
  /** Added to the production role grants (never replaces them), so the matrix sees both. */
  grants?: RoleGrants;
  /** Added to the production permission catalogue (test keys; probe.ts TEST_PERMISSIONS). */
  permissions?: readonly PermissionDefinition[];
  /** Added to the production entitlement catalogue (test keys; access/gated-probe.ts). */
  entitlements?: readonly EntitlementDefinition[];
  /** Added to the production flag catalogue (test flags; access/gated-probe.ts). */
  flags?: readonly FlagDefinition[];
  /** Added to the production setting catalogue (test keys; test/settings/support.ts). */
  settings?: readonly SettingDefinition[];
  /** Replaces the published versions of the platform's clinical lists (A-07-04). */
  clinicalContent?: ClinicalContent;
  /** Centrifugo and the relay (A-05-05); unset: neither, the outbox rows stay for the test. */
  realtime?: RealtimeOptions;
  /** Garage (A-07-08; test/files/support.ts); unset: the file routes answer 503. */
  storage?: StorageConfig;
  /** The PDF service (A-08-04; test/clinical/pdf-service.ts); unset: stored copies wait. */
  pdf?: PdfServiceConfig;
  /** The map's PMTiles file (A-11a-02); unset: its tiles answer 503. */
  mapTilesPath?: string;
  /** The WhatsApp gateway (A-09-02; test/messaging/support.ts); unset: none. */
  whatsapp?: WhatsAppOptions;
  /** The day the patient app goes live (A-11b-03); unset: nothing appears by itself. */
  patientAppSince?: string;
  /** What else the patient app is told of itself (A-11b-04). */
  patientApp?: Partial<PatientAppConfig>;
  /** Whose X-Forwarded-For is believed (docs/process/edge.md); unset: nobody's. */
  trustedProxies?: readonly string[];
}): Promise<TestApp> {
  const logs = captureLogs();
  const logger = createLogger({
    level: 'info',
    destination: logs.stream,
    ...(forwardLogs ? { forward: otlpLogForwarder() } : {}),
  });
  let builder = Test.createTestingModule({
    imports: [
      AppModule.register({
        db,
        authDb,
        platformDb,
        patientDb,
        secrets: TEST_SECRETS,
        clinicWebUrl,
        ...(clock ? { clock } : {}),
        ...(permissions ? { permissions: [...PRODUCTION_PERMISSIONS, ...permissions] } : {}),
        ...(entitlements ? { entitlements: [...PRODUCTION_ENTITLEMENTS, ...entitlements] } : {}),
        ...(flags ? { flags: [...PRODUCTION_FLAGS, ...flags] } : {}),
        ...(settings ? { settings: [...PRODUCTION_SETTINGS, ...settings] } : {}),
        clinicalContent,
        realtime,
        storage,
        pdf,
        mapTilesPath,
        whatsapp,
        patientApp:
          patientApp || patientAppSince
            ? {
                ...loadPatientAppConfig({}),
                ...patientApp,
                ...(patientAppSince ? { since: patientAppSince } : {}),
              }
            : undefined,
        testRoutes,
      }),
    ],
    controllers,
  });
  if (auth) builder = builder.overrideProvider(AUTH_PORT).useValue(auth);
  if (grants) {
    builder = builder
      .overrideProvider(ROLE_GRANTS)
      .useValue(mergeGrants(PRODUCTION_GRANTS, grants));
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(
    createAdapter(logger, trustedProxies),
  );
  const registered: RegisteredRoute[] = [];
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onRoute', (route) => {
      const methods = Array.isArray(route.method) ? route.method : [route.method];
      for (const method of methods) {
        registered.push({ method, url: route.url, handler: route.handler });
      }
    });
  beforeInit?.(app.getHttpAdapter().getInstance());
  await configureApp(app, logger);
  return { app, logs, routes: routeList(registered) };
}

/** Production grants plus `extra`, per role. */
export function mergeGrants(production: RoleGrants, extra: RoleGrants): RoleGrants {
  return Object.fromEntries(
    ROLES.map((role) => [role, [...new Set([...production[role], ...extra[role]])]]),
  ) as unknown as RoleGrants;
}

export interface RegisteredRoute {
  method: string;
  url: string;
  handler: unknown;
}

/**
 * `METHOD /url` per route, leaving out only the HEAD twins Fastify adds to GET routes: a HEAD
 * with the same URL and the same handler as a GET. An explicit HEAD (its own handler, declared
 * before the GET) keeps its row (backlog L8).
 */
export function routeList(registered: readonly RegisteredRoute[]): string[] {
  const gets = registered.filter((r) => r.method === 'GET');
  const twin = (r: RegisteredRoute) =>
    r.method === 'HEAD' && gets.some((g) => g.url === r.url && g.handler === r.handler);
  return registered.filter((r) => !twin(r)).map((r) => `${r.method} ${r.url}`);
}
