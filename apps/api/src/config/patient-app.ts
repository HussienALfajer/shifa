// What the patient app is told of itself (A-11b-04; spec A-11b criteria 24, 34, 65): the oldest version
// the server answers, the newest, whether the service is stopped for work, whom to call, where the
// app is, and the day it went live, before which no paper appears by itself. Every key is optional:
// without any, every version is answered.
import { z } from 'zod';
import { ConfigError } from './env.ts';

export interface PatientAppConfig {
  oldest: string;
  latest: string;
  maintenanceUntil: Date | null;
  supportPhone: string | null;
  /** The lowest Android API level the newest version runs on. */
  minSdk: number | undefined;
  /** Where the app is installed from; null until it is published. */
  url: string | null;
  /** `YYYY-MM-DD` in Damascus. */
  since: string;
}

export const PATIENT_APP_KEYS = [
  'PATIENT_APP_OLDEST',
  'PATIENT_APP_LATEST',
  'PATIENT_APP_MAINTENANCE_UNTIL',
  'PATIENT_APP_SUPPORT_PHONE',
  'PATIENT_APP_MIN_SDK',
  'PATIENT_APP_URL',
  'PATIENT_APP_SINCE',
] as const;

const Version = z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/);
const schema = z
  .object({
    PATIENT_APP_OLDEST: Version.default('0.0.0'),
    PATIENT_APP_LATEST: Version.default('0.0.0'),
    PATIENT_APP_MAINTENANCE_UNTIL: z.iso.datetime({ offset: true }).optional(),
    PATIENT_APP_SUPPORT_PHONE: z
      .string()
      .regex(/^\+[1-9]\d{7,14}$/)
      .optional(),
    PATIENT_APP_MIN_SDK: z.coerce.number().int().min(21).max(100).optional(),
    PATIENT_APP_URL: z.url({ protocol: /^https$/ }).optional(),
    PATIENT_APP_SINCE: z.iso.date().default('2026-12-25'),
  })
  .refine((v) => !isOlder(v.PATIENT_APP_LATEST, v.PATIENT_APP_OLDEST), {
    path: ['PATIENT_APP_LATEST'],
  });

/** Whether version `a` came before `b`. */
export function isOlder(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number)) as [number[], number[]];
  for (let i = 0; i < 3; i += 1) {
    const [p = 0, q = 0] = [x[i], y[i]];
    if (p !== q) return p < q;
  }
  return false;
}

/** The first version that knows the paper kind `teeth` (B-01-08). */
export const TEETH_SINCE = '0.2.0';
/** The first version that knows the paper kind `plan` (B-02-06). */
export const PLANS_SINCE = '0.3.0';
/** The first version that knows the paper kind `consent` (B-02-06); sent since B-02-09. */
export const CONSENTS_SINCE = '0.3.0';
type SaidVersion = string | null | undefined;
/** Whether an app of `version` is of `since` or later; one that does not say its version is not. */
const isFrom = (version: SaidVersion, since: string): boolean =>
  typeof version === 'string' && Version.safeParse(version).success && !isOlder(version, since);
/** Whether an app of `version` can show a mouth, a plan of treatment, or a consent. */
export const knowsTeeth = (version: SaidVersion): boolean => isFrom(version, TEETH_SINCE);
export const knowsPlans = (version: SaidVersion): boolean => isFrom(version, PLANS_SINCE);
export const knowsConsents = (version: SaidVersion): boolean => isFrom(version, CONSENTS_SINCE);
/** Of the paper kinds that not every app knows, which do; absent: every app knows it. */
export const KNOWS_KIND: Readonly<Record<string, ((version: SaidVersion) => boolean) | undefined>> =
  { teeth: knowsTeeth, plan: knowsPlans, consent: knowsConsents };

export function loadPatientAppConfig(
  env: Readonly<Record<string, string | undefined>>,
): PatientAppConfig {
  const given = PATIENT_APP_KEYS.flatMap((key) => (env[key] ? [[key, env[key]]] : []));
  const parsed = schema.safeParse(Object.fromEntries(given));
  if (!parsed.success) {
    const keys = new Set(parsed.error.issues.map((issue) => String(issue.path[0])));
    throw new ConfigError(`missing or invalid configuration: ${[...keys].sort().join(', ')}`);
  }
  const v = parsed.data;
  return {
    oldest: v.PATIENT_APP_OLDEST,
    latest: v.PATIENT_APP_LATEST,
    maintenanceUntil: v.PATIENT_APP_MAINTENANCE_UNTIL
      ? new Date(v.PATIENT_APP_MAINTENANCE_UNTIL)
      : null,
    supportPhone: v.PATIENT_APP_SUPPORT_PHONE ?? null,
    minSdk: v.PATIENT_APP_MIN_SDK,
    url: v.PATIENT_APP_URL ?? null,
    since: v.PATIENT_APP_SINCE,
  };
}
