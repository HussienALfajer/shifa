// Slice A-11a-03: hosts, configuration, and how days, hours, prices and phones are written.
import { describe, expect, it } from 'vitest';
import { amountWords, doctorName, feeLine, phoneWords, shortBranch } from '../src/lib/say.ts';
import { placeOf, readEnv } from '../src/lib/site.ts';
import { text } from '../src/lib/text.ts';
import {
  type Clock,
  clockIn,
  dayLine,
  hoursRows,
  nextLine,
  soonness,
  whenLine,
} from '../src/lib/time.ts';

const SITE = 'https://shifa.invalid';
const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, '');
/** Thursday 24 December 2026, 23:30 in Aleppo. */
const clock: Clock = { text, zone: 'Asia/Damascus', now: new Date('2026-12-24T20:30:00Z') };

describe('placeOf', () => {
  it('reads the clinic from the host, any case, with a port or a last dot', () => {
    const clinic = { kind: 'clinic', address: 'najjar' };
    expect(placeOf('najjar.shifa.invalid', SITE)).toEqual(clinic);
    expect(placeOf('NAJJAR.Shifa.invalid.', SITE)).toEqual(clinic);
    expect(placeOf('najjar.localhost:5175', 'http://localhost:5175')).toEqual(clinic);
  });

  it('is the platform at its own name and nothing anywhere else', () => {
    expect(placeOf('shifa.invalid', SITE)).toEqual({ kind: 'platform' });
    for (const host of [
      null,
      '',
      'a.b.shifa.invalid',
      'evilshifa.invalid',
      'najjar.shifa.invalid.evil.invalid',
      'na_jjar.shifa.invalid',
      '.shifa.invalid',
      'najjar.shifa.invalid:81',
    ]) {
      expect(placeOf(host, SITE), String(host)).toEqual({ kind: 'unknown' });
    }
  });
});

describe('readEnv', () => {
  it('has defaults on a developer’s computer and none on a server', () => {
    expect(readEnv({})).toEqual({ site: 'http://localhost:5175', api: 'http://127.0.0.1:3000' });
    const deployed = { DEPLOYMENT_ENVIRONMENT: 'production' };
    expect(() => readEnv(deployed)).toThrow('BOOKING_WEB_URL');
    // A name nobody foresaw is a server's, as for the API.
    expect(() => readEnv({ DEPLOYMENT_ENVIRONMENT: 'live' })).toThrow('BOOKING_WEB_URL');
    expect(readEnv({ DEPLOYMENT_ENVIRONMENT: 'development' })).toEqual(readEnv({}));
    expect(() => readEnv({ ...deployed, BOOKING_WEB_URL: SITE })).toThrow('SHIFA_API_URL');
    expect(() => readEnv({ BOOKING_WEB_URL: `${SITE}/x` })).toThrow('BOOKING_WEB_URL');
    const plainHttp = { BOOKING_WEB_URL: 'http://shifa.invalid', SHIFA_API_URL: 'http://api:3000' };
    expect(() => readEnv({ ...deployed, ...plainHttp })).toThrow('BOOKING_WEB_URL');
    expect(readEnv({ ...deployed, ...plainHttp, BOOKING_WEB_URL: SITE }).site).toBe(SITE);
  });
});

describe('days and times in the branch’s zone', () => {
  it('says today, tomorrow with its day, and a date after that', () => {
    expect(plain(whenLine(clock, '2026-12-24T20:45:00Z'))).toBe('اليوم 23:45');
    expect(plain(whenLine(clock, '2026-12-24T21:15:00Z'))).toBe('غدًا الجمعة 00:15');
    expect(plain(whenLine(clock, '2026-12-26T08:30:00Z'))).toBe('السبت 26/12، 11:30');
    expect(plain(whenLine(clock, '2027-01-02T08:30:00Z'))).toBe('السبت 2/1/2027، 11:30');
    expect(plain(dayLine(clock, '2026-12-25'))).toBe('غدًا الجمعة 25/12');
    expect(clockIn('Europe/Istanbul', new Date('2026-12-24T21:00:00Z'))).toBe('00:00');
  });

  it('puts what is nearest in one line', () => {
    const line = (next: Parameters<typeof nextLine>[1]) => {
      const { label, value } = nextLine(clock, next);
      return `${label}: ${plain(value)}`;
    };
    expect(line({ kind: 'queue', now: 12, nextNumber: 31 })).toBe(
      'الدور اليوم: الآن 12 · التالي في الحجز 31',
    );
    expect(line({ kind: 'queue', now: null, nextNumber: 1 })).toBe(
      'الدور اليوم: التالي في الحجز 1',
    );
    expect(line({ kind: 'full', opensAt: null })).toBe('الدور اليوم: اكتملت أرقام اليوم');
    expect(line({ kind: 'none', searchedUntil: '2027-01-22' })).toBe(
      'أقرب موعد: لا وقت متاح حتى 22/1/2027',
    );
  });

  it('puts the soonest first', () => {
    const order = [
      null,
      { kind: 'none' as const },
      // Saturday's queue, asked for on Thursday, comes after Friday's appointment.
      {
        kind: 'queue' as const,
        date: '2026-12-26',
        startsAt: '2026-12-26T06:00:00Z',
        expectedAt: '2026-12-26T06:30:00Z',
      },
      { kind: 'slot' as const, startsAt: '2026-12-25T08:30:00Z' },
      { kind: 'queue' as const, date: '2026-12-24', expectedAt: '2026-12-24T20:40:00Z' },
    ];
    expect([...order].sort((a, b) => soonness(a) - soonness(b))).toEqual([...order].reverse());
  });

  it('names the day of a queue that opens another day', () => {
    const at = (date: string) =>
      plain(nextLine(clock, { kind: 'queue', date, now: null, nextNumber: 1 }).label);
    expect(at('2026-12-24')).toBe('الدور اليوم');
    expect(at('2026-12-25')).toBe('الدور غدًا الجمعة 25/12');
    expect(at('2026-12-26')).toBe('الدور السبت 26/12');
  });
});

describe('hoursRows', () => {
  const open = (weekday: number, ...ranges: string[]) => ({
    weekday,
    ranges: ranges.map((r) => ({ start: r.slice(0, 5), end: r.slice(6) })),
  });

  it('joins neighbouring days with the same hours and marks today', () => {
    const rows = hoursRows(clock, [
      ...[0, 1, 2, 3].map((d) => open(d, '09:00-13:00', '17:00-20:00')),
      open(4, '09:00-13:00'),
      open(5, '09:00-13:00'),
      open(6),
    ]);
    expect(rows.map((r) => [r.days, r.times === null ? null : plain(r.times), r.today])).toEqual([
      ['السبت إلى الثلاثاء', '09:00–13:00، 17:00–20:00', false],
      ['الأربعاء والخميس', '09:00–13:00', true],
      ['الجمعة', null, false],
    ]);
  });
});

describe('what is said', () => {
  it('writes prices without conversion, decimals only when there are some', () => {
    expect(amountWords('15000000', 'SYP')).toBe('150,000');
    expect(amountWords('1550', 'USD')).toBe('15.50');
    expect(amountWords('5', 'USD')).toBe('0.05');
    const fee = { kind: 'service', name: 'المعاينة', amount: '1500', currency: 'USD' } as const;
    expect(plain(feeLine(text, fee))).toBe('المعاينة 15 $');
    expect(feeLine(text, { kind: 'at_clinic' })).toBe('السعر في العيادة');
  });

  it('writes phones as people read them', () => {
    expect(phoneWords('+963930012345')).toBe('0930 012 345');
    expect(phoneWords('+963212000456')).toBe('021 200 0456');
    expect(phoneWords('+905320012345')).toBe('+905320012345');
  });

  it('writes the title once', () => {
    const named = (name: string) => doctorName({ title: 'د.', name });
    expect(named('دالية حداد')).toBe('د. دالية حداد');
    expect(named('د. سامر حداد')).toBe('د. سامر حداد');
    expect(named('أ. د. سامر حداد')).toBe('أ. د. سامر حداد');
  });

  it('leaves out a word said already', () => {
    expect(shortBranch('فرع الشهباء')).toBe('الشهباء');
    expect(shortBranch('المركز')).toBe('المركز');
  });
});
