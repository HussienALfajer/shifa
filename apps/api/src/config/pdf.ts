// The PDF service's keys (A-08-04, ADR-0058, docs/process/pdf-service.md): all three or none. None:
// documents are issued and printed as always, and their stored copies wait. Some: refused by name.
import type { PdfServiceConfig } from '@shifa/print-templates/node';
import { z } from 'zod';
import { ConfigError, httpUrl, serverSecret } from './env.ts';

const KEYS = ['PDF_URL', 'PDF_USERNAME', 'PDF_PASSWORD'] as const;

const schema = z.object({
  // Its own user name and password below, never in the address (addresses are logged).
  PDF_URL: z.string().refine((v) => httpUrl(v, (u) => u.username === '' && u.password === '')),
  PDF_USERNAME: z.string().regex(/^[\w.-]{1,64}$/),
  PDF_PASSWORD: serverSecret(),
});

export function loadPdfConfig(
  env: Readonly<Record<string, string | undefined>>,
): PdfServiceConfig | undefined {
  if (KEYS.every((key) => env[key] === undefined || env[key] === '')) return undefined;
  const parsed = schema.safeParse(Object.fromEntries(KEYS.map((k) => [k, env[k]])));
  if (!parsed.success) {
    const keys = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))].sort();
    throw new ConfigError(`missing or invalid configuration: ${keys.join(', ')}`);
  }
  const { PDF_URL: url, PDF_USERNAME: username, PDF_PASSWORD: password } = parsed.data;
  return { url, username, password };
}
