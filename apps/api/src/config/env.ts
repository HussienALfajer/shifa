// Process configuration, read once at startup from the environment and validated with Zod.
// Errors name the key only: values (database passwords above all) never reach a message.
import { PublicSiteOrigin } from '@shifa/contracts';
import { KeyRing, type StorageConfig } from '@shifa/storage';
import { z } from 'zod';

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export interface ApiConfig {
  port: number;
  host: string;
  /** PostgreSQL URL of the application role (shifa_app); createDb() refuses anything stronger. */
  databaseUrl: string;
  logLevel: LogLevel;
  telemetry: TelemetryConfig;
  errors: ErrorReportingConfig;
  /** The PMTiles extract of Syria (A-11a-02); unset: the map's tiles answer 503. */
  mapTilesPath: string | undefined;
  /** Origin the clinics' public addresses go in front of (A-11a-03); unset: local development. */
  bookingWebUrl: string | undefined;
  /** NODE_ENV=test: the test-only routes of platform/test-support.ts are registered. */
  testRoutes: boolean;
}

export interface ErrorReportingConfig {
  /** Sentry DSN of the error tracker (GlitchTip); unset → the Sentry SDK is not initialised. */
  dsn: string | undefined;
  /** Release reported with each event; unset → the service version. */
  release: string | undefined;
}

export interface TelemetryConfig {
  /** OTLP/HTTP base URL of the Collector; unset → no telemetry SDK object is created at all. */
  endpoint: string | undefined;
  /** Share of traces sampled, 0–1; a client's traceparent never decides (A-01-02). */
  samplerRatio: number;
  /** `deployment.environment` resource attribute. */
  environment: string;
}

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/** Keys this app reads. */
const KNOWN_KEYS = new Set([
  'API_PORT',
  'API_HOST',
  'API_TRUSTED_PROXIES',
  'PGBOUNCER_STATS_URL',
  'DATABASE_URL',
  'LOG_LEVEL',
  'OTEL_EXPORTER_OTLP_ENDPOINT',
  'OTEL_TRACES_SAMPLER_ARG',
  'DEPLOYMENT_ENVIRONMENT',
  'SENTRY_DSN',
  'SENTRY_RELEASE',
  'BETTER_AUTH_SECRET',
  'AUTH_HMAC_KEY',
  'DATABASE_URL_AUTH',
  'DATABASE_URL_PLATFORM',
  'DATABASE_URL_PATIENT',
  'CLINIC_WEB_URL',
  'REALTIME_API_URL',
  'REALTIME_API_KEY',
  'REALTIME_TOKEN_SECRET',
  'REALTIME_WS_PATH',
  'STORAGE_S3_URL',
  'STORAGE_ADMIN_URL',
  'STORAGE_ADMIN_TOKEN',
  'STORAGE_ROOT_KEYS',
  'PDF_URL',
  'PDF_USERNAME',
  'PDF_PASSWORD',
  'MAP_TILES_PATH',
  'BOOKING_WEB_URL',
  'WHATSAPP_PLATFORM_URL',
  'WHATSAPP_PLATFORM_API_KEY',
  'WHATSAPP_PLATFORM_HMAC_KEY',
  'WHATSAPP_CLINICS_URL',
  'WHATSAPP_CLINICS_API_KEY',
  'WHATSAPP_CLINICS_HMAC_KEY',
  'WHATSAPP_WEBHOOK_HOST',
  'WHATSAPP_ALLOWLIST',
  'FCM_PROJECT_ID',
  'FCM_CLIENT_EMAIL',
  'FCM_PRIVATE_KEY',
  'PATIENT_APP_OLDEST',
  'PATIENT_APP_LATEST',
  'PATIENT_APP_MAINTENANCE_UNTIL',
  'PATIENT_APP_SUPPORT_PHONE',
  'PATIENT_APP_MIN_SDK',
  'PATIENT_APP_URL',
  'PATIENT_APP_SINCE',
]);

/**
 * Read as is, outside the near-miss rule: hosts set NODE_* variables of their own (NODE_EXE,
 * NODE_PATH) that are within two edits of it.
 */
const NODE_ENV = 'NODE_ENV';

/** DEPLOYMENT_ENVIRONMENT values of real deployments. */
const DEPLOYED: ReadonlySet<string> = new Set(['staging', 'production', 'prod']);

export const isDeployed = (env: Readonly<Record<string, string | undefined>>): boolean =>
  DEPLOYED.has((env['DEPLOYMENT_ENVIRONMENT'] ?? '').trim().toLowerCase());

export const httpUrl = (value: string, check: (url: URL) => boolean = () => true) => {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && check(url);
  } catch {
    return false;
  }
};

/** Edit distance with adjacent transpositions (optimal string alignment). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  const at = (i: number, j: number) => d[i]?.[j] ?? Number.POSITIVE_INFINITY;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1);
      }
      const row = d[i];
      if (row) row[j] = best;
    }
  }
  return at(a.length, b.length);
}

/**
 * A key that is not ours but nearly is (API_PROT, DATABSE_URL) is a typo that would otherwise
 * silently fall back to a default. Unrelated variables of the host (API_TIMEOUT_MS) are ignored.
 */
function isNearMiss(key: string): boolean {
  // Same first three letters as well, so a host's APP_PORT is not mistaken for API_PORT.
  return (
    !KNOWN_KEYS.has(key) &&
    [...KNOWN_KEYS].some(
      (known) => key.slice(0, 3) === known.slice(0, 3) && distance(key, known) <= 2,
    )
  );
}

const postgresUrl = () =>
  z.string().refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'postgres:' || url.protocol === 'postgresql:';
    } catch {
      return false;
    }
  });

/** A server secret: at least 32 printable characters, no spaces. */
export const serverSecret = () => z.string().regex(/^[\x21-\x7E]{32,512}$/);

const identitySchema = z
  .object({
    BETTER_AUTH_SECRET: serverSecret(),
    AUTH_HMAC_KEY: serverSecret(),
    DATABASE_URL_AUTH: postgresUrl(),
    DATABASE_URL_PLATFORM: postgresUrl(),
    // A-11a-04: the role a signed-in patient reads with (ADR-0063).
    DATABASE_URL_PATIENT: postgresUrl(),
    // Origin of the clinic web app (setup links point to <origin>/setup#<token>).
    CLINIC_WEB_URL: z
      .url({ protocol: /^https?$/ })
      .regex(/^https?:\/\/[^/?#]+$/)
      .optional(),
  })
  .refine((v) => v.BETTER_AUTH_SECRET !== v.AUTH_HMAC_KEY, { path: ['AUTH_HMAC_KEY'] });

/** The identity path (A-01-02, ADR-0043): its secrets and the two side-role database URLs. */
export interface IdentityConfig {
  /** Better Auth's secret: signs the session cookie, encrypts TOTP secrets. */
  betterAuthSecret: string;
  /** HMAC key of the sign-in throttle (auth_throttle.key_hash): never the phone or IP itself. */
  hmacKey: string;
  /** PostgreSQL URL of shifa_auth (createAuthDb()). */
  databaseUrlAuth: string;
  /** PostgreSQL URL of shifa_platform (createPlatformDb(): the super-admin API). */
  databaseUrlPlatform: string;
  /** PostgreSQL URL of shifa_patient (createPatientDb(): a signed-in patient, A-11a-04). */
  databaseUrlPatient: string;
  /** Origin of the clinic web app for setup links; unset: the local development origin. */
  clinicWebUrl: string | undefined;
}

const schema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  API_HOST: z
    .string()
    .regex(/^[A-Za-z0-9.:-]+$/)
    .default('127.0.0.1'),
  DATABASE_URL: z.string().refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'postgres:' || url.protocol === 'postgresql:';
    } catch {
      return false;
    }
  }),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  OTEL_EXPORTER_OTLP_ENDPOINT: z
    .string()
    .refine((value) => httpUrl(value))
    .optional(),
  // A decimal in [0, 1]. Not z.coerce: it turns an empty value into 0, i.e. no traces at all.
  OTEL_TRACES_SAMPLER_ARG: z
    .string()
    .regex(/^(0(\.\d+)?|1(\.0+)?)$/)
    .transform(Number)
    .optional(),
  DEPLOYMENT_ENVIRONMENT: z
    .string()
    .regex(/^[a-z0-9-]{1,32}$/)
    .default('development'),
  // `http(s)://<public key>@host[:port]/<project id>`, no password: exactly what the Sentry SDK
  // accepts (it prints a DSN it rejects to stderr, key included, and then sends nothing).
  SENTRY_DSN: z
    .string()
    .refine((value) =>
      httpUrl(
        value,
        (url) =>
          /^\w+$/.test(url.username) &&
          url.password === '' &&
          /^(?:[\w.-]+|\[[0-9a-fA-F:.]+\])$/.test(url.hostname) &&
          /^\/\d+$/.test(url.pathname) &&
          url.search === '' &&
          url.hash === '',
      ),
    )
    .optional(),
  SENTRY_RELEASE: z
    .string()
    .regex(/^[A-Za-z0-9._+@-]{1,200}$/)
    .optional(),
  // An absolute path on the server (docs/process/map-tiles.md).
  MAP_TILES_PATH: z
    .string()
    .max(500)
    .regex(/^(?:\/|[A-Za-z]:[\\/]).*\.pmtiles$/)
    .optional(),
  BOOKING_WEB_URL: PublicSiteOrigin.optional(),
});

export function loadConfig(env: Readonly<Record<string, string | undefined>>): ApiConfig {
  const unknown = Object.keys(env).filter(isNearMiss).sort();
  if (unknown.length > 0) {
    throw new ConfigError(`unknown configuration key(s): ${unknown.join(', ')}`);
  }
  const picked = Object.fromEntries(
    [...KNOWN_KEYS].filter((key) => env[key] !== undefined).map((key) => [key, env[key]]),
  );
  const parsed = schema.safeParse(picked);
  if (!parsed.success) {
    // Issue paths only: Zod messages can quote the received value.
    const keys = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))].sort();
    throw new ConfigError(`missing or invalid configuration: ${keys.join(', ')}`);
  }
  const testRoutes = env[NODE_ENV] === 'test';
  // The test-only routes (a public failing route) must never reach a deployed environment.
  if (testRoutes && DEPLOYED.has(parsed.data.DEPLOYMENT_ENVIRONMENT)) {
    throw new ConfigError(
      'NODE_ENV=test is refused with DEPLOYMENT_ENVIRONMENT staging/production',
    );
  }
  // Deployed, a printed poster must lead to the real site over https.
  const bookingWebUrl = parsed.data.BOOKING_WEB_URL;
  if (DEPLOYED.has(parsed.data.DEPLOYMENT_ENVIRONMENT) && !bookingWebUrl?.startsWith('https://')) {
    throw new ConfigError('missing or invalid configuration: BOOKING_WEB_URL');
  }
  return {
    port: parsed.data.API_PORT,
    host: parsed.data.API_HOST,
    databaseUrl: parsed.data.DATABASE_URL,
    logLevel: parsed.data.LOG_LEVEL,
    telemetry: {
      endpoint: parsed.data.OTEL_EXPORTER_OTLP_ENDPOINT,
      samplerRatio: parsed.data.OTEL_TRACES_SAMPLER_ARG ?? 1,
      environment: parsed.data.DEPLOYMENT_ENVIRONMENT,
    },
    errors: { dsn: parsed.data.SENTRY_DSN, release: parsed.data.SENTRY_RELEASE },
    mapTilesPath: parsed.data.MAP_TILES_PATH,
    bookingWebUrl,
    testRoutes,
  };
}

/**
 * The identity keys, required to run the API (separate from loadConfig() so checks that need only
 * the base keys, such as error-reporting bootstrap, keep working without them). Errors name keys.
 */
export function loadIdentityConfig(
  env: Readonly<Record<string, string | undefined>>,
): IdentityConfig {
  const parsed = identitySchema.safeParse({
    BETTER_AUTH_SECRET: env['BETTER_AUTH_SECRET'],
    AUTH_HMAC_KEY: env['AUTH_HMAC_KEY'],
    DATABASE_URL_AUTH: env['DATABASE_URL_AUTH'],
    DATABASE_URL_PLATFORM: env['DATABASE_URL_PLATFORM'],
    DATABASE_URL_PATIENT: env['DATABASE_URL_PATIENT'],
    CLINIC_WEB_URL: env['CLINIC_WEB_URL'],
  });
  if (!parsed.success) {
    const keys = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))].sort();
    throw new ConfigError(`missing or invalid configuration: ${keys.join(', ')}`);
  }
  // Deployed, setup links must reach the real clinic web app over https (review 6), never the
  // local development default.
  const clinicWebUrl = parsed.data.CLINIC_WEB_URL;
  if (isDeployed(env) && !clinicWebUrl?.startsWith('https://')) {
    throw new ConfigError('missing or invalid configuration: CLINIC_WEB_URL');
  }
  return {
    betterAuthSecret: parsed.data.BETTER_AUTH_SECRET,
    hmacKey: parsed.data.AUTH_HMAC_KEY,
    databaseUrlAuth: parsed.data.DATABASE_URL_AUTH,
    databaseUrlPlatform: parsed.data.DATABASE_URL_PLATFORM,
    databaseUrlPatient: parsed.data.DATABASE_URL_PATIENT,
    clinicWebUrl,
  };
}

const REALTIME_KEYS = [
  'REALTIME_API_URL',
  'REALTIME_API_KEY',
  'REALTIME_TOKEN_SECRET',
  'REALTIME_WS_PATH',
] as const;

const realtimeSchema = z
  .object({
    REALTIME_API_URL: z.string().refine((value) => httpUrl(value)),
    REALTIME_API_KEY: serverSecret(),
    REALTIME_TOKEN_SECRET: serverSecret(),
    // A path on the app's own origin: never `//host` (security review 5).
    REALTIME_WS_PATH: z.string().regex(/^\/(?!\/)[A-Za-z0-9/_-]*$/),
  })
  .refine((v) => v.REALTIME_API_KEY !== v.REALTIME_TOKEN_SECRET, {
    path: ['REALTIME_TOKEN_SECRET'],
  });

/** Centrifugo as the API reaches it (A-05-05). */
export interface RealtimeEnvConfig {
  apiUrl: string;
  apiKey: string;
  tokenSecret: string;
  wsPath: string;
}

/**
 * The realtime keys (A-05-05): all four or none. None: the API runs without Centrifugo (the relay
 * drops signals, the token route answers 503, clients poll). Some: refused, naming keys only.
 */
export function loadRealtimeConfig(
  env: Readonly<Record<string, string | undefined>>,
): RealtimeEnvConfig | undefined {
  const set = REALTIME_KEYS.filter((key) => env[key] !== undefined && env[key] !== '');
  if (set.length === 0) return undefined;
  // The token secret sits in Centrifugo's environment too: never one of the auth secrets
  // (security review 4), whose holder could otherwise mint tokens for any clinic's channel.
  const reused = [env['BETTER_AUTH_SECRET'], env['AUTH_HMAC_KEY']].filter(
    (s) =>
      s !== undefined &&
      s !== '' &&
      (s === env['REALTIME_TOKEN_SECRET'] || s === env['REALTIME_API_KEY']),
  );
  if (reused.length > 0) {
    throw new ConfigError('missing or invalid configuration: REALTIME_TOKEN_SECRET');
  }
  const parsed = realtimeSchema.safeParse(
    Object.fromEntries(REALTIME_KEYS.map((k) => [k, env[k]])),
  );
  if (!parsed.success) {
    const keys = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))].sort();
    throw new ConfigError(`missing or invalid configuration: ${keys.join(', ')}`);
  }
  return {
    apiUrl: parsed.data.REALTIME_API_URL,
    apiKey: parsed.data.REALTIME_API_KEY,
    tokenSecret: parsed.data.REALTIME_TOKEN_SECRET,
    wsPath: parsed.data.REALTIME_WS_PATH,
  };
}

const STORAGE_KEYS = [
  'STORAGE_S3_URL',
  'STORAGE_ADMIN_URL',
  'STORAGE_ADMIN_TOKEN',
  'STORAGE_ROOT_KEYS',
] as const;

const storageSchema = z.object({
  STORAGE_S3_URL: z.string().refine((value) => httpUrl(value)),
  STORAGE_ADMIN_URL: z.string().refine((value) => httpUrl(value)),
  STORAGE_ADMIN_TOKEN: serverSecret(),
  STORAGE_ROOT_KEYS: z.string().refine(isKeyRing),
});

function isKeyRing(value: string): boolean {
  try {
    KeyRing.parse(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * The file storage keys (A-07-08, ADR-0054): all four or none. None: the API runs without Garage
 * and the file routes answer 503. Some, or a root key that is not 32 bytes: refused by key name.
 */
export function loadStorageConfig(
  env: Readonly<Record<string, string | undefined>>,
): StorageConfig | undefined {
  if (STORAGE_KEYS.every((key) => env[key] === undefined || env[key] === '')) return undefined;
  const parsed = storageSchema.safeParse(Object.fromEntries(STORAGE_KEYS.map((k) => [k, env[k]])));
  if (!parsed.success) {
    const keys = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))].sort();
    throw new ConfigError(`missing or invalid configuration: ${keys.join(', ')}`);
  }
  return {
    s3Url: parsed.data.STORAGE_S3_URL,
    adminUrl: parsed.data.STORAGE_ADMIN_URL,
    adminToken: parsed.data.STORAGE_ADMIN_TOKEN,
    rootKeys: parsed.data.STORAGE_ROOT_KEYS,
  };
}
