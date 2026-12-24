// A-08-04 configuration (ADR-0058): the PDF service's keys are optional together: none set runs the
// API without it (stored copies wait); some set, or an address that carries a password, stops the
// start, naming the keys only.
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config/env.ts';
import { loadPdfConfig } from '../src/config/pdf.ts';

const PASSWORD = 'p'.repeat(40);
const VALID = {
  PDF_URL: 'http://pdf.internal:3000',
  PDF_USERNAME: 'shifa',
  PDF_PASSWORD: PASSWORD,
};

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(ConfigError);
    return (err as Error).message;
  }
  throw new Error('expected a ConfigError');
}

describe('PDF service configuration', () => {
  it('reads the three keys, and is off without any', () => {
    expect(loadPdfConfig(VALID)).toEqual({
      url: 'http://pdf.internal:3000',
      username: 'shifa',
      password: PASSWORD,
    });
    expect(loadPdfConfig({})).toBeUndefined();
    expect(loadPdfConfig({ PDF_URL: '', PDF_PASSWORD: '' })).toBeUndefined();
  });

  it('refuses a partial set and bad values, never quoting them', () => {
    expect(messageOf(() => loadPdfConfig({ PDF_URL: VALID.PDF_URL }))).toBe(
      'missing or invalid configuration: PDF_PASSWORD, PDF_USERNAME',
    );
    const cases: [Partial<typeof VALID>, string][] = [
      [{ PDF_URL: 'ftp://pdf.internal' }, 'PDF_URL'],
      [{ PDF_URL: 'http://user:secret-word@pdf.internal' }, 'PDF_URL'],
      [{ PDF_USERNAME: 'a b' }, 'PDF_USERNAME'],
      [{ PDF_PASSWORD: 'short-password' }, 'PDF_PASSWORD'],
    ];
    for (const [change, key] of cases) {
      const message = messageOf(() => loadPdfConfig({ ...VALID, ...change }));
      expect(message).toBe(`missing or invalid configuration: ${key}`);
      for (const value of Object.values(change)) expect(message).not.toContain(value);
    }
  });

  it('counts the keys as known, so a near miss is refused', () => {
    const base = { DATABASE_URL: 'postgres://shifa_app:pw@db.internal:5432/shifa' };
    expect(() => loadConfig({ ...base, ...VALID })).not.toThrow();
    expect(messageOf(() => loadConfig({ ...base, PDF_PASWORD: 'x' }))).toBe(
      'unknown configuration key(s): PDF_PASWORD',
    );
  });
});
