// Spec A-05 criterion 28 (slice A-05-08; backlog A-03-02 security review L3): the chart replay
// hash is keyed. `requestHash(key, body)` is HMAC-SHA256 of the registration as parsed (keys
// sorted, `fields` keys too) under a server key derived from AUTH_HMAC_KEY: 64 hex digits, the
// same for the same body whatever its key order, different under another key, and never the
// unkeyed SHA-256 a dump could test guessed names and phones against.
import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { chartHashKey } from '../../src/modules/identity/index.ts';
import { requestHash } from '../../src/modules/patients/charts.ts';

const KEY = Buffer.alloc(32, 3);
const OTHER = Buffer.alloc(32, 4);
const body = {
  id: '3a0c7b52-6a7d-4d0e-9b8e-2f1a0c9d8e7f',
  givenName: 'سلمى',
  familyName: 'حداد',
  contactPhone: '0940012345',
  sex: 'female',
  ageYears: 31,
  fields: { b: 'x', a: 'y' },
};

describe('requestHash()', () => {
  it('is 64 hex digits, stable, whatever the key order of the body and its fields', () => {
    const hash = requestHash(KEY, body);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    const reordered = {
      fields: { a: 'y', b: 'x' },
      sex: 'female',
      ageYears: 31,
      contactPhone: '0940012345',
      familyName: 'حداد',
      givenName: 'سلمى',
      id: body.id,
    };
    expect(requestHash(KEY, reordered)).toBe(hash);
  });

  it('differs under another key and for another body', () => {
    expect(requestHash(OTHER, body)).not.toBe(requestHash(KEY, body));
    expect(requestHash(KEY, { ...body, givenName: 'سلوى' })).not.toBe(requestHash(KEY, body));
  });

  it('is not the unkeyed SHA-256 of the body (A-03-02 L3)', () => {
    const entries = Object.keys(body)
      .sort()
      .map((k) => [
        k,
        k === 'fields'
          ? Object.entries(body.fields).sort(([a], [b]) => a.localeCompare(b))
          : body[k as keyof typeof body],
      ]);
    const unkeyed = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
    expect(requestHash(KEY, body)).not.toBe(unkeyed);
    const keyed = createHmac('sha256', KEY).update(JSON.stringify(entries)).digest('hex');
    expect(requestHash(KEY, body)).toBe(keyed);
  });
});

describe('chartHashKey()', () => {
  it('derives its own key from AUTH_HMAC_KEY (label `shifa chart replay hash`)', () => {
    const secret = 'test-auth-hmac-key-0123456789abcdef01234';
    const key = chartHashKey(secret);
    expect(key).toEqual(createHmac('sha256', secret).update('shifa chart replay hash').digest());
    expect(key).not.toEqual(
      createHmac('sha256', secret).update('shifa queue ticket token').digest(),
    );
  });
});
