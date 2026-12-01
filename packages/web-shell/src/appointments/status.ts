// The one map from an appointment's state to its look (slice A-04-07): the Badge tone and word of
// each status, and how a calendar block marks it. Blocks, Badges and rows all read it, so A-05
// adds arrival, waiting, in room, done and no-show here and nowhere else.
import type { AppointmentsKey } from '@shifa/i18n';
import { type BadgeTone, BOOKING_HUES, type BookingHue } from '@shifa/ui';
import type { AppointmentStatus } from './data.ts';

export interface StatusLook {
  tone: BadgeTone;
  word: AppointmentsKey;
  /** The calendar block's check. */
  confirmed: boolean;
}

export const STATUS_LOOK: Record<AppointmentStatus, StatusLook> = {
  booked: { tone: 'queue-booked', word: 'statusBooked', confirmed: false },
  confirmed: { tone: 'queue-confirmed', word: 'statusConfirmed', confirmed: true },
  // A-05-02: the day's states (the locked visit-queue tones); A-05-14 draws the arrival column.
  waiting: { tone: 'queue-waiting', word: 'statusWaiting', confirmed: false },
  in_room: { tone: 'queue-in-room', word: 'statusInRoom', confirmed: false },
  done: { tone: 'queue-done', word: 'statusDone', confirmed: false },
  no_show: { tone: 'queue-no-show', word: 'statusNoShow', confirmed: false },
  cancelled: { tone: 'queue-cancelled', word: 'statusCancelled', confirmed: false },
};

export const statusLook = (status: AppointmentStatus): StatusLook => STATUS_LOOK[status];

/** A type's colour key as the API sends it; an unknown key falls back to slate. */
export function hueOf(colour: string): BookingHue {
  return (BOOKING_HUES as readonly string[]).includes(colour) ? (colour as BookingHue) : 'slate';
}
