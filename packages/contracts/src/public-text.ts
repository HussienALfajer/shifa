// Rules of what the public pages say, shared by the pages (said while typing) and the server
// (spec A-11a criteria 7, 9; the screen contract's `badText`, `bad`). A doctor's text and the
// clinic's «ماذا تحضر معك» hold no link and no phone number: the clinic's own number stands beside
// them. An address is 3 to 30 Latin letters, digits or hyphens and none of the platform's names.
import { z } from 'zod';

export const PUBLIC_RULES = {
  textMax: 500,
  bringMax: 200,
  landmarkMax: 120,
  addressMin: 3,
  addressMax: 30,
  /** How long an old address leads to the new one (gap 15). */
  redirectMonths: 12,
  /** Of a published change (spec criterion 8). */
  freshSeconds: 60,
  /** Dates one public free-time read asks for at most. */
  freeDays: 14,
  /** The doctor's photo as the page sends it, after its square crop. */
  photoMaxBytes: 1_000_000,
} as const;

/** Arabic-Indic and Persian digits as ASCII. */
const asciiDigits = (text: string) =>
  text
    .replace(/[\u0660-\u0669]/g, (d) => String((d.codePointAt(0) ?? 0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String((d.codePointAt(0) ?? 0) - 0x06f0));

/** Marks nobody sees, used to break a word or a number apart. */
const HIDDEN = /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]|[\uFE00-\uFE0F]/g;

/** Endings a link is written with; «Dr. Samer» is none of them. */
const ENDINGS =
  'com|net|org|info|biz|sy|tr|me|io|co|ly|gl|gg|to|link|app|site|online|shop|store|page|website|web|dev|xyz|top|club|clinic|health|doctor|care|dental|chat|bio|cc|tv|ws|ru|de|uk|eu';
/** Endings that are no words: written apart from their dot they are still a link. */
const APART = 'com|net|org|sy|xyz';
/**
 * A scheme, `www.`, an at sign, or a word, a dot and one of the endings (`wa.me/…`, `site .me`).
 * A sentence may end and the next begin with «To» or «Dental».
 */
const LINK = new RegExp(
  `[a-z0-9+.-]://|(?:^|[^a-z])www\\.|@|[\\p{L}\\p{N}-](?:\\s?[.\\u3002](?:${ENDINGS})|\\s[.\\u3002]\\s(?:${ENDINGS})|[.\\u3002]\\s(?:${APART}))(?![\\p{L}\\p{N}])`,
  'iu',
);

/** Two years with a dash between («2010-2015»), with no other digit beside them. */
const YEARS =
  /(?<!\d[\s()+./_*\u2010-\u2015-]{0,3})(?:19|20)\d\d\s?[\u2010-\u2015-]\s?(?:19|20)\d\d(?![\s()+./_*\u2010-\u2015-]{0,3}\d)/g;
/** Six digits or more with only spaces or number signs between them: a phone, never a year. */
const NUMBER = /\d(?:[\s()+./_*\u2010-\u2015-]{0,3}\d){5,}/;

export type PublicTextProblem = 'link' | 'number' | 'too_long';

/** Why a text may not stand on a public page, or null. */
export function publicTextProblem(
  text: string,
  max: number = PUBLIC_RULES.textMax,
): PublicTextProblem | null {
  // Before any pattern reads it: a body may be a megabyte.
  if (text.length > max * 4) return 'too_long';
  const seen = asciiDigits(text.normalize('NFKC').replace(HIDDEN, ''));
  if (LINK.test(seen)) return 'link';
  if (NUMBER.test(seen.replace(YEARS, '…'))) return 'number';
  return Array.from(text.trim()).length > max ? 'too_long' : null;
}

/** A text for a public page: 1 to `max` characters, with the reason when it is refused. */
export const publicText = (max: number) =>
  z
    .string()
    .max(max * 4)
    .regex(/\S/)
    .superRefine((text, ctx) => {
      const reason = publicTextProblem(text, max);
      if (reason) ctx.addIssue({ code: 'custom', params: { reason } });
    });

/** Names of the platform and of its parts, and words that would read as one of them. */
const RESERVED: ReadonlySet<string> = new Set([
  ...['shifa', 'shefa', 'chifa', 'admin', 'administrator', 'root', 'system', 'platform'],
  ...['www', 'web', 'app', 'apps', 'api', 'cdn', 'static', 'assets', 'img', 'images', 'media'],
  ...['mail', 'email', 'smtp', 'imap', 'pop', 'mx', 'ns', 'ns1', 'ns2', 'dns', 'ftp', 'vpn', 'ssh'],
  ...['clinic', 'clinics', 'doctor', 'doctors', 'patient', 'patients', 'book', 'booking', 'my'],
  ...['login', 'signin', 'signup', 'register', 'auth', 'account', 'accounts', 'password', 'verify'],
  ...['privacy', 'terms', 'legal', 'about', 'contact', 'help', 'support', 'status', 'blog', 'news'],
  ...['test', 'dev', 'staging', 'demo', 'beta', 'local', 'localhost', 'internal', 'files', 'maps'],
  ...['pay', 'payment', 'payments', 'billing', 'security', 'abuse', 'postmaster', 'webmaster'],
  ...['autodiscover', 'autoconfig', 'wpad', 'sso', 'storage', 'docs', 'grafana', 'realtime'],
  ...['adminweb', 'clinicweb', 'bookingweb', 'backup', 'metrics', 'errors', 'monitor', 'proxy'],
  ...['screen', 'display', 'queue', 'ticket', 'public', 'health', 'ministry', 'moh', 'gov'],
]);

export const AddressProblem = z
  .enum(['taken', 'reserved', 'shape'])
  .meta({ id: 'AddressProblem', description: 'Why a public address may not be chosen.' });
export type AddressProblem = z.infer<typeof AddressProblem>;

/** The address as it is kept and compared. */
export const cleanAddress = (typed: string) => typed.trim().toLowerCase();

/** Why `address` (cleaned) may not be chosen whatever is taken, or null. */
export function addressProblem(address: string): Exclude<AddressProblem, 'taken'> | null {
  const { addressMin, addressMax } = PUBLIC_RULES;
  if (address.length < addressMin || address.length > addressMax) return 'shape';
  // A host label: no hyphen at an end, and none of the encoded names (`xn--`).
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(address)) return 'shape';
  if (RESERVED.has(address) || RESERVED.has(address.replaceAll('-', ''))) return 'reserved';
  return address.startsWith('shifa-') || address.endsWith('-shifa') ? 'reserved' : null;
}

/**
 * Where the clinics' pages live: the origin an address goes in front of («https://shifa.example»
 * gives «https://najjar.shifa.example»). The API's BOOKING_WEB_URL.
 */
export const PublicSiteOrigin = z
  .string()
  .regex(/^https?:\/\/[^/?#]+$/)
  .meta({ id: 'PublicSiteOrigin' });

/** What follows the address in every clinic's name: «.shifa.example». */
export const publicSiteSuffix = (site: string) => `.${site.replace(/^https?:\/\//, '')}`;

/** The clinic's page, or its doctor's. */
export const publicPageUrl = (site: string, address: string, slug?: string) =>
  `${site.startsWith('http:') ? 'http' : 'https'}://${address}${publicSiteSuffix(site)}${slug === undefined ? '' : `/${slug}`}`;

/** As typed; its shape is answered by the check, never by 400. */
export const TypedAddress = z.string().min(1).max(100).meta({ id: 'TypedAddress' });
