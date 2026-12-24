import { describe, expect, it } from 'vitest';
import { OfflineChange } from '../src/offline.ts';

const id = '3c4d5e6f-7081-4b92-8c3d-4e5f60718293';
const patient = {
  id,
  displayName: 'ريم أحمد الحلبي',
  fileNumber: 1042,
  contactPhone: '+963940012345',
  sex: 'female',
  ageYears: 34,
  noShowCount: 2,
  optIn: null,
};

describe('OfflineChange', () => {
  it('accepts data that fits its entity, and a delete without data', () => {
    expect(
      OfflineChange.safeParse({ entity: 'patient', id, op: 'upsert', data: patient }).success,
    ).toBe(true);
    expect(
      OfflineChange.safeParse({ entity: 'doctor', id, op: 'delete', data: null }).success,
    ).toBe(true);
  });

  it('refuses data of another entity', () => {
    const doctorAsPatient = { entity: 'doctor', id, op: 'upsert', data: patient };
    expect(OfflineChange.safeParse(doctorAsPatient).success).toBe(false);
  });

  it('refuses an upsert without data and a delete with data', () => {
    expect(
      OfflineChange.safeParse({ entity: 'patient', id, op: 'upsert', data: null }).success,
    ).toBe(false);
    expect(
      OfflineChange.safeParse({ entity: 'patient', id, op: 'delete', data: patient }).success,
    ).toBe(false);
  });
});
