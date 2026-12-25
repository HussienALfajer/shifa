// The site's words on the server (slice A-11a-03): the `publicSite` namespace of @shifa/i18n. No
// message reaches the browser but the few a small script is handed as props.
import { createI18n, FORMAT_LOCALE } from '@shifa/i18n/runtime';
import { ltr, type SiteText } from './ltr.ts';

export { ltr, type SiteText };

const i18n = createI18n();
export const text: SiteText = (key, values) => i18n.t(key, { ns: 'publicSite', ...values });

const AND = new Intl.ListFormat(FORMAT_LOCALE, { type: 'conjunction' });
/** «فرع الشهباء وفرع الجميلية». */
export const listOf = (names: readonly string[]): string => AND.format(names);
