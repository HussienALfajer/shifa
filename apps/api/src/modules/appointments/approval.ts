// An online booking that waits for the clinic (spec A-11a criteria 22, 37; ADR-0063; slice A-11a-04).
// Its status is `booked` and it holds its time, but nobody confirms it, moves it, reminds of it or
// checks it in until it is accepted. A move asked for is a row of its own pointing at the
// appointment that keeps its time (`move_of_id`).
import type { WaitingApproval } from '@shifa/contracts';
import { appointment } from '@shifa/db';
import { isNull, ne, or } from 'drizzle-orm';
import type { AppointmentRow } from './appointment-store.ts';

type Asked = Pick<AppointmentRow, 'approval' | 'status'>;

export const isWaiting = (row: Asked): boolean =>
  row.approval === 'waiting' && row.status === 'booked';

export const waitingApproval = (
  row: Asked & Pick<AppointmentRow, 'decideBy' | 'moveOfId'>,
): WaitingApproval | null =>
  isWaiting(row) && row.decideBy !== null
    ? { decideBy: row.decideBy.toISOString(), moveOf: row.moveOfId }
    : null;

/** Rows that wait for nobody: what is reminded of, checked in and swept. */
export const standing = or(isNull(appointment.approval), ne(appointment.approval, 'waiting'));

/** Rows that are an appointment of their own, not a move asked for another. */
export const notAnAskedMove = isNull(appointment.moveOfId);
