// The turn on the day as the stand-in API tells it (fake-patient.ts): number 31, before its patient
// arrived.
import type { MyTurn } from '@shifa/contracts';
import { at, inMinutes } from './fake-patient.ts';

export const turnOf = (more: Partial<MyTurn> = {}): MyTurn => ({
  state: 'before_arrival',
  now: 24,
  yours: 31,
  ahead: 6,
  aheadEstimated: true,
  startsAt: at(0, '23:50'),
  expectedAt: at(0, '23:55'),
  delayMinutes: 0,
  room: 'غرفة 2',
  shiftStartsAt: at(0, '09:00'),
  delayReason: null,
  arrival: null,
  calls: [],
  leaveAt: null,
  alerts: { near: null, travelMinutes: null },
  allowed: ['cancel', 'alerts'],
  updatedAt: inMinutes(-1),
  ...more,
});
