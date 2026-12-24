// Firebase Cloud Messaging's keys (A-09-03, ADR-0038): the three values of a service account, all or
// none. None, as until the patient app (A-11): no push is sent and messages go on to WhatsApp.
import { createPrivateKey } from 'node:crypto';
import { z } from 'zod';
import { ConfigError } from './env.ts';

export interface PushConfig {
  projectId: string;
  clientEmail: string;
  /** PEM. */
  privateKey: string;
}

export const PUSH_KEYS = ['FCM_PROJECT_ID', 'FCM_CLIENT_EMAIL', 'FCM_PRIVATE_KEY'] as const;

const isKey = (pem: string): boolean => {
  try {
    return createPrivateKey(pem).asymmetricKeyType === 'rsa';
  } catch {
    return false;
  }
};

const schema = z.object({
  FCM_PROJECT_ID: z.string().regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/),
  FCM_CLIENT_EMAIL: z.email(),
  // One line in an environment file: its line ends written as \n.
  FCM_PRIVATE_KEY: z
    .string()
    .transform((v) => v.replaceAll('\\n', '\n'))
    .refine(isKey),
});

export function loadPushConfig(
  env: Readonly<Record<string, string | undefined>>,
): PushConfig | undefined {
  if (PUSH_KEYS.every((key) => env[key] === undefined || env[key] === '')) return undefined;
  const parsed = schema.safeParse(Object.fromEntries(PUSH_KEYS.map((k) => [k, env[k]])));
  if (!parsed.success) {
    const keys = new Set(parsed.error.issues.map((issue) => String(issue.path[0])));
    throw new ConfigError(`missing or invalid configuration: ${[...keys].sort().join(', ')}`);
  }
  const v = parsed.data;
  return {
    projectId: v.FCM_PROJECT_ID,
    clientEmail: v.FCM_CLIENT_EMAIL,
    privateKey: v.FCM_PRIVATE_KEY,
  };
}
