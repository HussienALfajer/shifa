// The WhatsApp gateway's keys (A-09-02, ADR-0036, docs/process/whatsapp-gateway.md): all seven or
// none. None: no number can be linked, verification answers 503 and papers carry no QR. Some, or two
// secrets alike: refused by name. Outside production only the phones of WHATSAPP_ALLOWLIST ever
// receive a message (MSG-32); unset there means nobody.
import type { WhatsAppContainer } from '@shifa/contracts';
import { z } from 'zod';
import { ConfigError, httpUrl, serverSecret } from './env.ts';

/** One WAHA container on the private network. */
export interface GatewayContainer {
  url: string;
  apiKey: string;
  /** Signs its webhooks (HMAC-SHA512 over the raw body). */
  hmacKey: string;
}

export interface WhatsAppConfig {
  containers: Readonly<Record<WhatsAppContainer, GatewayContainer>>;
  /** The Host the containers call the API by; any other host has no webhook. */
  webhookHost: string;
  /** Phones that may receive a message; null in production: everyone who opted in. */
  allowlist: ReadonlySet<string> | null;
}

export const WHATSAPP_KEYS = [
  'WHATSAPP_PLATFORM_URL',
  'WHATSAPP_PLATFORM_API_KEY',
  'WHATSAPP_PLATFORM_HMAC_KEY',
  'WHATSAPP_CLINICS_URL',
  'WHATSAPP_CLINICS_API_KEY',
  'WHATSAPP_CLINICS_HMAC_KEY',
  'WHATSAPP_WEBHOOK_HOST',
] as const;
const ALLOWLIST = 'WHATSAPP_ALLOWLIST';
const SECRETS = WHATSAPP_KEYS.filter((key) => key.endsWith('_KEY'));

const containerUrl = () =>
  z
    .string()
    .refine((v) => httpUrl(v, (u) => u.username === '' && u.password === ''))
    .transform((v) => v.replace(/\/+$/, ''));

const schema = z.object({
  WHATSAPP_PLATFORM_URL: containerUrl(),
  WHATSAPP_PLATFORM_API_KEY: serverSecret(),
  WHATSAPP_PLATFORM_HMAC_KEY: serverSecret(),
  WHATSAPP_CLINICS_URL: containerUrl(),
  WHATSAPP_CLINICS_API_KEY: serverSecret(),
  WHATSAPP_CLINICS_HMAC_KEY: serverSecret(),
  WHATSAPP_WEBHOOK_HOST: z.string().regex(/^[a-z0-9.-]{1,253}(:\d{1,5})?$/),
  // Comma-separated E.164 numbers.
  [ALLOWLIST]: z
    .string()
    .regex(/^(\+[1-9]\d{7,14}(,\+[1-9]\d{7,14})*)?$/)
    .default(''),
});

const refuse = (keys: readonly string[]): never => {
  throw new ConfigError(
    `missing or invalid configuration: ${[...new Set(keys)].sort().join(', ')}`,
  );
};

export function loadWhatsAppConfig(
  env: Readonly<Record<string, string | undefined>>,
): WhatsAppConfig | undefined {
  if (WHATSAPP_KEYS.every((key) => env[key] === undefined || env[key] === '')) return undefined;
  const parsed = schema.safeParse(
    Object.fromEntries([...WHATSAPP_KEYS, ALLOWLIST].map((k) => [k, env[k]])),
  );
  if (!parsed.success) return refuse(parsed.error.issues.map((issue) => String(issue.path[0])));
  // Each container has its own keys, and none is another secret of the API: a container's
  // environment must open nothing but itself.
  const others = [
    'BETTER_AUTH_SECRET',
    'AUTH_HMAC_KEY',
    'REALTIME_API_KEY',
    'REALTIME_TOKEN_SECRET',
    'STORAGE_ADMIN_TOKEN',
    'STORAGE_ROOT_KEYS',
    'PDF_PASSWORD',
  ];
  const reused = SECRETS.filter((key) =>
    [...SECRETS.filter((k) => k !== key), ...others].some((k) => env[k] === env[key]),
  );
  if (reused.length > 0) return refuse(reused);
  const v = parsed.data;
  const production = ['production', 'prod'].includes(
    (env['DEPLOYMENT_ENVIRONMENT'] ?? '').trim().toLowerCase(),
  );
  const listed = v[ALLOWLIST].split(',').filter((phone) => phone !== '');
  return {
    containers: {
      platform: {
        url: v.WHATSAPP_PLATFORM_URL,
        apiKey: v.WHATSAPP_PLATFORM_API_KEY,
        hmacKey: v.WHATSAPP_PLATFORM_HMAC_KEY,
      },
      clinics: {
        url: v.WHATSAPP_CLINICS_URL,
        apiKey: v.WHATSAPP_CLINICS_API_KEY,
        hmacKey: v.WHATSAPP_CLINICS_HMAC_KEY,
      },
    },
    webhookHost: v.WHATSAPP_WEBHOOK_HOST,
    allowlist: production && listed.length === 0 ? null : new Set(listed),
  };
}
