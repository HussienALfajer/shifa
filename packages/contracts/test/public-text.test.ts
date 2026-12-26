// What a public page may say (spec A-11a criterion 9; slice A-11a-02): no link and no phone however
// it is written, while a doctor's ordinary words, years and sentences pass.
import { describe, expect, it } from 'vitest';
import {
  addressProblem,
  PublicDay,
  publicPageUrl,
  publicSiteSuffix,
  publicText,
  publicTextProblem,
} from '../src/index.ts';
import { FAR_PAST_LINEAR, growthPastLinear } from './cost.ts';

describe('publicTextProblem', () => {
  it.each([
    'رئيس قسم الأسنان 2010-2015',
    'خبرة 1998 – 2004 في حلب',
    'من ٢٠١٠ - ٢٠١٥ ثم 2016-2020',
    'Member of the Syrian Society. Dental implants and care.',
    '20 years in the clinic. To book, call us',
    'Graduated 2005. Online consultations',
    'د. سامر، دوام 8.30 إلى 14.30',
  ])('lets «%s» stand', (text) => {
    expect(publicTextProblem(text)).toBeNull();
  });

  it.each([
    ['example.com', 'link'],
    ['example. com', 'link'],
    ['example . site', 'link'],
    ['wa .me/samer', 'link'],
    ['clinic.dental', 'link'],
    ['7 2010-2015', 'number'],
    ['2010-2015-20', 'number'],
    ['1912 2034 55', 'number'],
  ] as const)('refuses «%s»: %s', (text, problem) => {
    expect(publicTextProblem(text)).toBe(problem);
  });

  /** 1 is linear; the square of the length passes 10 on the way to a hundred times the text. */
  const growth = (check: (length: number) => unknown) =>
    growthPastLinear(check, { shortest: 1_000, longest: 100_000 });
  const letters = (length: number) => 'a'.repeat(length);
  const spaces = (length: number) => `1${' '.repeat(length - 2)}1`;

  it('reads a megabyte in time that grows with its length only', () => {
    // Read whole, within a limit that lets it through: the patterns themselves are linear.
    expect(growth((n) => publicTextProblem(letters(n), n))).toBeLessThan(FAR_PAST_LINEAR);
    expect(growth((n) => publicTextProblem(spaces(n), n))).toBeLessThan(FAR_PAST_LINEAR);
    const long = letters(1_000_000);
    expect(publicTextProblem(long)).toBe('too_long');
    expect(publicText(500).safeParse(long).success).toBe(false);
    expect(publicTextProblem(long, 1_000_000)).toBeNull();
    expect(publicTextProblem(spaces(1_000_000), 1_000_000)).toBeNull();
  });

  it('would catch a pattern that reads the text again from every place', () => {
    expect(growth((n) => / +x/.test(spaces(n)))).toBeGreaterThan(FAR_PAST_LINEAR);
  });
});

describe('addressProblem', () => {
  it.each(['grafana', 'admin-web', 'sso', 'shifa-aleppo'])('keeps «%s» for us', (address) => {
    expect(addressProblem(address)).toBe('reserved');
  });
});

describe('publicPageUrl', () => {
  it('puts the address in front of the site, on its own port too', () => {
    expect(publicPageUrl('https://shifa.example', 'najjar')).toBe('https://najjar.shifa.example');
    expect(publicPageUrl('http://localhost:5175', 'najjar', 'dr-2')).toBe(
      'http://najjar.localhost:5175/dr-2',
    );
    expect(publicSiteSuffix('https://shifa.example')).toBe('.shifa.example');
  });
});

describe('PublicDay', () => {
  it('is a day of the calendar', () => {
    expect(PublicDay.safeParse('2028-02-29').success).toBe(true);
    expect(PublicDay.safeParse('2027-02-30').success).toBe(false);
  });
});
