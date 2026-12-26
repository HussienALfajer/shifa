// Audit SCH-02 and BIL-2: how old an offline command may be, by type, and the device's time moved
// by its measured offset. No database: the upload itself is offline-old.test.ts and offline-day.test.ts.
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { clockOffset, correctedTime, dayOf } from '../../src/modules/queue/offline-age.ts';

const HOUR = 3_600_000;
const NOW = new Date('2026-12-26T06:00:00.000Z');
const ago = (hours: number) => new Date(NOW.getTime() - hours * HOUR).toISOString();
const MONEY = ['issue_invoice', 'pay', 'deposit', 'refund'] as const;

describe('dayOf', () => {
  it('takes money and a registration of a closed weekend, up to the limit', () => {
    for (const type of [...MONEY, 'register_patient'] as const) {
      expect(dayOf(type, ago(39), NOW)).toEqual(new Date(ago(39)));
      expect(dayOf(type, ago(OFFLINE_COMMAND_RULES.maxAgeDays * 24), NOW)).toBeInstanceOf(Date);
      expect(dayOf(type, ago(OFFLINE_COMMAND_RULES.maxAgeDays * 24 + 1), NOW)).toBe('too_old');
    }
  });

  it('answers a queue change of a day that is over as not_today, never as a refusal', () => {
    for (const type of ['arrive', 'add_walk_in', 'next', 'delay'] as const) {
      expect(dayOf(type, ago(12), NOW)).toEqual(new Date(ago(12)));
      expect(dayOf(type, ago(39), NOW)).toBe('not_today');
      expect(dayOf(type, ago(24 * 30), NOW)).toBe('not_today');
    }
  });

  it('counts a time ahead of the server’s as now', () => {
    expect(dayOf('arrive', ago(-2), NOW)).toEqual(NOW);
  });

  it('is never longer than a stored result is kept: a repeat never applies twice', () => {
    expect(OFFLINE_COMMAND_RULES.maxAgeDays).toBeLessThanOrEqual(OFFLINE_COMMAND_RULES.keepDays);
  });
});

describe('the device’s clock', () => {
  it('two days behind: its commands are moved to when they were made', () => {
    const offset = clockOffset(ago(48), NOW);
    expect(correctedTime(ago(50), offset, NOW)).toBe(ago(2));
    expect(dayOf('arrive', correctedTime(ago(50), offset, NOW), NOW)).toEqual(new Date(ago(2)));
  });

  it('ahead: moved back; never later than now', () => {
    const offset = clockOffset(ago(-3), NOW);
    expect(correctedTime(ago(-2), offset, NOW)).toBe(ago(1));
    expect(correctedTime(ago(-5), offset, NOW)).toBe(ago(0));
  });

  it('is left alone when it is right, or not told', () => {
    expect(clockOffset(ago(1 / 60), NOW)).toBe(0);
    expect(clockOffset(undefined, NOW)).toBe(0);
    expect(correctedTime(ago(5), 0, NOW)).toBe(ago(5));
  });
});
