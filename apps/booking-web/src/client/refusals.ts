'use client';
// What stops a booking and what only holds it up (slice A-11a-05): the API's refusals as the states of
// the drawing `A11Book`.
import type { BookingLimit, NextFree } from '@shifa/contracts';
import type { Refusal } from './call.ts';

/** A page of its own in place of the step. */
export type Stop =
  | { kind: 'ended' | 'taken'; nearest: readonly NextFree[] }
  | { kind: 'limit'; limit: BookingLimit }
  | { kind: 'call'; phone: string | null }
  | { kind: 'off' };

/** Said above the step's own button. */
export type Trouble =
  | { kind: 'lost' }
  | { kind: 'fail' }
  | { kind: 'busy' }
  | { kind: 'many'; until: string | undefined }
  | { kind: 'down' }
  | { kind: 'badPhone' }
  | { kind: 'privacy' };

/** The hold's end needs a read of its own for the nearest times; undefined for a trouble. */
export function stopOf(error: Refusal): Stop | undefined {
  const { code, nearest = [] } = error;
  if (code === 'slot_taken' || code === 'queue_full') return { kind: 'taken', nearest };
  if (code === 'hold_ended') return { kind: 'ended', nearest };
  if (code === 'online_off') return { kind: 'off' };
  if (code === 'call_clinic') return { kind: 'call', phone: error.clinicPhone ?? null };
  if (code !== 'limit_reached' || !error.bookingLimit) return undefined;
  return { kind: 'limit', limit: error.bookingLimit };
}

export function troubleOf(status: number, error: Refusal): Trouble {
  if (status === 429) return { kind: 'many', until: error.until };
  if (error.code === 'busy') return { kind: 'busy' };
  if (error.code === 'privacy_changed') return { kind: 'privacy' };
  return error.code === 'verification_down' ? { kind: 'down' } : { kind: 'fail' };
}
