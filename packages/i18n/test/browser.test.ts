// Slice A-11a-05: the words a patient's browser reads, without the clinic's.
import { describe, expect, it } from 'vitest';
import { bookingText } from '../src/browser.ts';
import publicBooking from '../src/locales/ar/publicBooking.json' with { type: 'json' };
import publicSite from '../src/locales/ar/publicSite.json' with { type: 'json' };
import { createI18n } from '../src/runtime.ts';

describe('bookingText', () => {
  it('reads both namespaces, and no key is in the two', () => {
    expect(bookingText('reviewTitle')).toBe(publicBooking.reviewTitle);
    expect(bookingText('callClinic')).toBe(publicSite.callClinic);
    expect(Object.keys(publicBooking).filter((key) => key in publicSite)).toEqual([]);
  });

  it('words a message as the site drawn on the server does', () => {
    const values = { day: 'الخميس', time: '10:15' };
    expect(bookingText('whenNear', values)).toBe(
      createI18n().t('whenNear', { ns: 'publicSite', ...values }),
    );
  });

  it('counts in Arabic with Western digits', () => {
    expect(bookingText('freeCount', { count: 1 })).toBe('وقت واحد');
    expect(bookingText('freeCount', { count: 9 })).toBe('9 أوقات');
    expect(bookingText('freeCount', { count: 12 })).toBe('12 وقتًا');
  });

  it('leaves tags as text', () => {
    expect(bookingText('bookWithTitle', { doctor: '<b>س</b>' })).toContain('<b>س</b>');
  });
});
