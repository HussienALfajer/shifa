// '@shifa/i18n/browser' (slice A-11a-05): the words of a patient's booking and «مواعيدي» in the
// browser (apps/booking-web). The runtime loads every screen of the clinic, half a megabyte; a phone
// on 3G takes these two namespaces and the formatter alone. Same rules: ICU, tags left as text,
// Western digits.
import { IntlMessageFormat } from 'intl-messageformat';
import type { PublicBookingKey, PublicSiteKey } from '../generated/keys.ts';
import { FORMAT_LOCALE } from './format-locale.ts';
import publicBooking from './locales/ar/publicBooking.json' with { type: 'json' };
import publicSite from './locales/ar/publicSite.json' with { type: 'json' };

export type BookingKey = PublicBookingKey | PublicSiteKey;
export type BookingText = (key: BookingKey, values?: Record<string, unknown>) => string;

const MESSAGES: Readonly<Record<BookingKey, string>> = { ...publicSite, ...publicBooking };
const formats = new Map<BookingKey, IntlMessageFormat>();

export const bookingText: BookingText = (key, values) => {
  const message = MESSAGES[key];
  if (!message.includes('{')) return message;
  let format = formats.get(key);
  if (format === undefined) {
    format = new IntlMessageFormat(message, FORMAT_LOCALE, undefined, { ignoreTag: true });
    formats.set(key, format);
  }
  return String(format.format(values as Record<string, string | number>));
};
