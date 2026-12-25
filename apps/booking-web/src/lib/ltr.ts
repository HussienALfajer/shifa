// What the server and a patient's browser share of the words (slice A-11a-05): no message here.
import type { PublicSiteKey } from '@shifa/i18n';

export type SiteText = (key: PublicSiteKey, values?: Record<string, unknown>) => string;

/** Digits and dates keep their own order inside an Arabic sentence. */
export const ltr = (value: string): string => `\u2066${value}\u2069`;
