// The site's words on the server (slice A-11a-03): the `publicSite` namespace of @shifa/i18n. No
// message reaches the browser but the few a small script is handed as props.
import type { PublicSiteKey } from '@shifa/i18n';
import { createI18n, FORMAT_LOCALE } from '@shifa/i18n/runtime';

export type SiteText = (key: PublicSiteKey, values?: Record<string, unknown>) => string;

const i18n = createI18n();
export const text: SiteText = (key, values) => i18n.t(key, { ns: 'publicSite', ...values });

/** Digits and dates keep their own order inside an Arabic sentence. */
export const ltr = (value: string): string => `\u2066${value}\u2069`;

const AND = new Intl.ListFormat(FORMAT_LOCALE, { type: 'conjunction' });
/** «فرع الشهباء وفرع الجميلية». */
export const listOf = (names: readonly string[]): string => AND.format(names);
