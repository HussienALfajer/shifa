// Who stands in front of the API (docs/process/edge.md). Unset in development: nobody, and every
// X-Forwarded-For is ignored. Deployed it is required: without it the limits per address would count
// every visitor as the proxy, and 30 failed sign-ins would lock out every clinic.
import { parseTrustedProxies } from '../platform/trusted-proxies.ts';
import { ConfigError, isDeployed } from './env.ts';

const KEY = 'API_TRUSTED_PROXIES';

export function loadTrustedProxies(env: Readonly<Record<string, string | undefined>>): string[] {
  const value = env[KEY] ?? '';
  if (value === '' && !isDeployed(env)) return [];
  const proxies = parseTrustedProxies(value);
  if (proxies === undefined) throw new ConfigError(`missing or invalid configuration: ${KEY}`);
  return proxies;
}
