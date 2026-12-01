// The one status map (slice A-04-07 part 1): every status the contract names has its Badge tone,
// word and block mark, in the locked visit-queue colours; type colours fall back to slate.
import { AppointmentStatus } from '@shifa/contracts';
import { createI18n } from '@shifa/i18n/runtime';
import { BOOKING_HUES } from '@shifa/ui';
import { describe, expect, it } from 'vitest';
import { hueOf, STATUS_LOOK, statusLook } from '../src/appointments/status.ts';

const i18n = createI18n();

describe('status look', () => {
  it('covers every status of the contract and nothing else', () => {
    expect(Object.keys(STATUS_LOOK).sort()).toEqual([...AppointmentStatus.options].sort());
  });

  it('paints each status in its queue tone with its Arabic word', () => {
    const words = AppointmentStatus.options.map((s) => [
      statusLook(s).tone,
      i18n.t(statusLook(s).word, { ns: 'appointments' }),
    ]);
    expect(words).toEqual([
      ['queue-booked', 'محجوز'],
      ['queue-confirmed', 'مؤكد'],
      // A-05-02: the day's states
      ['queue-waiting', 'في الانتظار'],
      ['queue-in-room', 'في الغرفة'],
      ['queue-done', 'انتهى'],
      ['queue-no-show', 'لم يحضر'],
      ['queue-cancelled', 'ملغى'],
    ]);
  });

  it('checks only a confirmed block', () => {
    expect(AppointmentStatus.options.filter((s) => statusLook(s).confirmed)).toEqual(['confirmed']);
  });

  it('keeps a type colour of the palette and falls back to slate', () => {
    for (const hue of BOOKING_HUES) expect(hueOf(hue)).toBe(hue);
    expect(hueOf('magenta')).toBe('slate');
  });
});
