// A-09-02 configuration (ADR-0036, MSG-32): the gateway's seven keys are set together or not at all;
// no secret opens two things; outside production only the allowlist ever receives a message.
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config/env.ts';
import { loadWhatsAppConfig, WHATSAPP_KEYS } from '../src/config/whatsapp.ts';

const VALID = {
  WHATSAPP_PLATFORM_URL: 'http://waha-platform:3000/',
  WHATSAPP_PLATFORM_API_KEY: 'a'.repeat(40),
  WHATSAPP_PLATFORM_HMAC_KEY: 'b'.repeat(40),
  WHATSAPP_CLINICS_URL: 'http://waha-clinics:3000',
  WHATSAPP_CLINICS_API_KEY: 'c'.repeat(40),
  WHATSAPP_CLINICS_HMAC_KEY: 'd'.repeat(40),
  WHATSAPP_WEBHOOK_HOST: 'api:3000',
};
const ONE = '+963980077060';
const TWO = '+963980077061';

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(ConfigError);
    return (err as Error).message;
  }
  throw new Error('expected a ConfigError');
}
const refused = (change: Record<string, string | undefined>) =>
  messageOf(() => loadWhatsAppConfig({ ...VALID, ...change }));

describe('WhatsApp gateway configuration', () => {
  it('reads the seven keys, and is off without any', () => {
    expect(loadWhatsAppConfig(VALID)).toEqual({
      containers: {
        platform: {
          url: 'http://waha-platform:3000',
          apiKey: 'a'.repeat(40),
          hmacKey: 'b'.repeat(40),
        },
        clinics: {
          url: 'http://waha-clinics:3000',
          apiKey: 'c'.repeat(40),
          hmacKey: 'd'.repeat(40),
        },
      },
      webhookHost: 'api:3000',
      allowlist: new Set(),
    });
    expect(loadWhatsAppConfig({})).toBeUndefined();
    expect(
      loadWhatsAppConfig(Object.fromEntries(WHATSAPP_KEYS.map((key) => [key, '']))),
    ).toBeUndefined();
  });

  it('refuses a missing key and a bad value by name, never quoting it', () => {
    for (const key of WHATSAPP_KEYS) {
      expect(refused({ [key]: undefined })).toBe(`missing or invalid configuration: ${key}`);
    }
    const cases: [Record<string, string>, string][] = [
      [{ WHATSAPP_CLINICS_URL: 'http://user:secret-word@waha:3000' }, 'WHATSAPP_CLINICS_URL'],
      [{ WHATSAPP_PLATFORM_URL: 'ftp://waha' }, 'WHATSAPP_PLATFORM_URL'],
      [{ WHATSAPP_CLINICS_API_KEY: 'short-key' }, 'WHATSAPP_CLINICS_API_KEY'],
      [{ WHATSAPP_WEBHOOK_HOST: 'http://api:3000' }, 'WHATSAPP_WEBHOOK_HOST'],
      [{ WHATSAPP_ALLOWLIST: '0980077060' }, 'WHATSAPP_ALLOWLIST'],
    ];
    for (const [change, key] of cases) {
      const message = refused(change);
      expect(message).toBe(`missing or invalid configuration: ${key}`);
      for (const value of Object.values(change)) expect(message).not.toContain(value);
    }
  });

  it('refuses one secret for two things', () => {
    expect(refused({ WHATSAPP_CLINICS_API_KEY: VALID.WHATSAPP_PLATFORM_API_KEY })).toBe(
      'missing or invalid configuration: WHATSAPP_CLINICS_API_KEY, WHATSAPP_PLATFORM_API_KEY',
    );
    for (const other of ['BETTER_AUTH_SECRET', 'STORAGE_ADMIN_TOKEN', 'PDF_PASSWORD']) {
      expect(refused({ [other]: VALID.WHATSAPP_CLINICS_HMAC_KEY }), other).toBe(
        'missing or invalid configuration: WHATSAPP_CLINICS_HMAC_KEY',
      );
    }
  });

  it('lets everyone receive in production only, and never without a list elsewhere', () => {
    const list = (env: Record<string, string>) =>
      loadWhatsAppConfig({ ...VALID, ...env })?.allowlist;
    expect(list({ WHATSAPP_ALLOWLIST: `${ONE},${TWO}` })).toEqual(new Set([ONE, TWO]));
    expect(list({ DEPLOYMENT_ENVIRONMENT: 'staging' })).toEqual(new Set());
    expect(list({ DEPLOYMENT_ENVIRONMENT: 'production' })).toBeNull();
    // A list set in production still holds.
    expect(list({ DEPLOYMENT_ENVIRONMENT: 'production', WHATSAPP_ALLOWLIST: ONE })).toEqual(
      new Set([ONE]),
    );
  });

  it('counts the keys as known, so a near miss is refused', () => {
    const base = { DATABASE_URL: 'postgres://shifa_app:pw@db.internal:5432/shifa' };
    expect(() => loadConfig({ ...base, ...VALID, WHATSAPP_ALLOWLIST: ONE })).not.toThrow();
    expect(messageOf(() => loadConfig({ ...base, WHATSAPP_ALOWLIST: ONE }))).toBe(
      'unknown configuration key(s): WHATSAPP_ALOWLIST',
    );
  });
});
