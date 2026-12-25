// A-11b-04 configuration (spec A-11b criteria 24, 34): every key of the patient app is optional, and a
// bad one is named, never quoted.
import { describe, expect, it } from 'vitest';
import { ConfigError } from '../src/config/env.ts';
import { isOlder, loadPatientAppConfig } from '../src/config/patient-app.ts';

describe('patient app configuration', () => {
  it('answers every version without any key', () => {
    expect(loadPatientAppConfig({ PATIENT_APP_URL: '' })).toEqual({
      oldest: '0.0.0',
      latest: '0.0.0',
      maintenanceUntil: null,
      supportPhone: null,
      minSdk: undefined,
      url: null,
      since: '2026-12-25',
    });
  });

  it('reads the keys', () => {
    expect(
      loadPatientAppConfig({
        PATIENT_APP_OLDEST: '1.2.0',
        PATIENT_APP_LATEST: '1.10.0',
        PATIENT_APP_MAINTENANCE_UNTIL: '2027-01-01T03:00:00+03:00',
        PATIENT_APP_SUPPORT_PHONE: '+963930000123',
        PATIENT_APP_MIN_SDK: '26',
        PATIENT_APP_URL: 'https://app.example.com/install',
        PATIENT_APP_SINCE: '2027-01-02',
      }),
    ).toMatchObject({
      oldest: '1.2.0',
      latest: '1.10.0',
      maintenanceUntil: new Date('2027-01-01T00:00:00Z'),
      minSdk: 26,
      since: '2027-01-02',
    });
  });

  it.each([
    ['PATIENT_APP_OLDEST', '1.2'],
    ['PATIENT_APP_SUPPORT_PHONE', '0930'],
    ['PATIENT_APP_URL', 'http://app.example.com'],
    ['PATIENT_APP_SINCE', 'soon'],
  ])('names %s and not what it held', (key, value) => {
    const load = () => loadPatientAppConfig({ [key]: value });
    expect(load).toThrow(ConfigError);
    expect(load).toThrow(key);
    expect(load).not.toThrow(value);
  });

  it('refuses a newest version older than the oldest one answered', () => {
    expect(() =>
      loadPatientAppConfig({ PATIENT_APP_OLDEST: '1.10.0', PATIENT_APP_LATEST: '1.9.9' }),
    ).toThrow('PATIENT_APP_LATEST');
  });

  it('compares versions by number', () => {
    expect([
      isOlder('1.9.0', '1.10.0'),
      isOlder('1.10.0', '1.9.0'),
      isOlder('1.0.0', '1.0.0'),
    ]).toEqual([true, false, false]);
  });
});
