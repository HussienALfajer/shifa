// What the owner chooses on «تطبيق المريض», apart from the page: the values sent, and whether they
// changed.
import type { Schemas } from '@shifa/api-client-ts';

type Settings = Schemas['PatientAppSettings'];
export type Values = Pick<Settings, 'kinds' | 'nearDefault' | 'selfCheckIn'>;
export type Kind = keyof Settings['kinds'];

export const KINDS = ['prescription', 'sickLeave', 'medicalReport', 'referral'] as const;

export const valuesOf = ({ kinds, nearDefault, selfCheckIn }: Values): Values => ({
  kinds,
  nearDefault,
  selfCheckIn,
});

export const sameValues = (a: Values, b: Values): boolean =>
  a.nearDefault === b.nearDefault &&
  a.selfCheckIn === b.selfCheckIn &&
  KINDS.every((kind) => a.kinds[kind] === b.kinds[kind]);
