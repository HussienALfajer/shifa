// Which clinic an address belongs to (slice A-11a-03, spec A-11a criterion 7): `najjar.<site>` is
// the clinic `najjar`; the platform's own name has no page of its own yet.
export interface SiteEnv {
  /** `https://shifa.example`. */
  site: string;
  /** The API as this server reaches it. */
  api: string;
}

const origin = (name: string, value: string): string => {
  let url: URL | undefined;
  try {
    url = new URL(value);
  } catch {
    url = undefined;
  }
  if (url === undefined || !/^https?:$/.test(url.protocol) || url.origin !== value) {
    throw new Error(`missing or invalid configuration: ${name}`);
  }
  return value;
};

/** The API's rule (`isDeployed()` of its `config/env.ts`): any other name is a deployment. */
const NOT_DEPLOYED = ['', 'development', 'local', 'test', 'ci'];

/** Both keys have a default on a developer's computer only: a server names its own. */
export function readEnv(env: Readonly<Record<string, string | undefined>>): SiteEnv {
  const place = (env['DEPLOYMENT_ENVIRONMENT'] ?? '').trim().toLowerCase();
  const deployed = !NOT_DEPLOYED.includes(place);
  const read = (name: string, local: string) => origin(name, env[name] ?? (deployed ? '' : local));
  const site = read('BOOKING_WEB_URL', 'http://localhost:5175');
  // Browsers keep a permanent redirect: one to http:// would stay after the value is corrected.
  if (deployed && !site.startsWith('https:')) {
    throw new Error('missing or invalid configuration: BOOKING_WEB_URL');
  }
  return {
    site,
    api: read('SHIFA_API_URL', 'http://127.0.0.1:3000'),
  };
}

export type Place =
  | { kind: 'clinic'; address: string }
  /** The platform's own name. */
  | { kind: 'platform' }
  /** Not a name of ours. */
  | { kind: 'unknown' };

const LABEL = /^[a-z0-9-]{1,63}$/;

/** The host as the visitor asked for it, port included, any case, with or without a last dot. */
export function placeOf(host: string | null, site: string): Place {
  const own = new URL(site).host;
  const asked = (host ?? '').toLowerCase().replace(/\.(?=:|$)/, '');
  if (asked === own) return { kind: 'platform' };
  if (!asked.endsWith(`.${own}`)) return { kind: 'unknown' };
  const label = asked.slice(0, -own.length - 1);
  return LABEL.test(label) ? { kind: 'clinic', address: label } : { kind: 'unknown' };
}
