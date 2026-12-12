// Spec A-06 criteria 23, 24, 46, 49 (slice A-06-05): the pure rules of cash sessions.
// * The expected balance of a currency is its float plus its cash movements; non-cash lines stay
//   outside it (gaps 18, 32).
// * The threshold is the clinic's units times the currency's cash unit, in minor units; a
//   difference is over it only when its absolute value is above it (exactly at it is not).
// * A count by notes is the sum of note × quantity; a note the currency does not have is refused.
// * A session is past its day once the branch's date (in its zone) is later than the date it
//   opened: Aleppo (Asia/Damascus) and Azaz (Europe/Istanbul), both at UTC+3, around midnight.
import { describe, expect, it } from 'vitest';
import {
  expectedOf,
  isOverThreshold,
  isPastBranchDay,
  NoteValueError,
  notesTotal,
  thresholdMinor,
} from '../../src/modules/billing/session-rules.ts';

describe('expectedOf', () => {
  it('adds cash movements to the float and leaves non-cash ones out', () => {
    expect(
      expectedOf(100000n, [
        { amountMinor: 50000n, nonCash: false },
        { amountMinor: -20000n, nonCash: false },
        { amountMinor: 90000n, nonCash: true },
        { amountMinor: -1n, nonCash: false },
      ]),
    ).toBe(129999n);
    expect(expectedOf(0n, [])).toBe(0n);
  });
});

describe('thresholdMinor and isOverThreshold', () => {
  it('is units × the cash unit in minor units, per currency', () => {
    expect(thresholdMinor('SYP', 2, '10')).toBe(2000n);
    expect(thresholdMinor('TRY', 2, '5')).toBe(1000n);
    expect(thresholdMinor('USD', 2, '1')).toBe(200n);
    expect(thresholdMinor('SYP', 0, '50')).toBe(0n);
    expect(thresholdMinor('TRY', 3, '0.5')).toBe(150n);
  });

  it('is over only above the threshold, either sign', () => {
    expect(isOverThreshold(1000n, 1000n)).toBe(false);
    expect(isOverThreshold(-1000n, 1000n)).toBe(false);
    expect(isOverThreshold(1001n, 1000n)).toBe(true);
    expect(isOverThreshold(-1001n, 1000n)).toBe(true);
    expect(isOverThreshold(0n, 0n)).toBe(false);
    expect(isOverThreshold(1n, 0n)).toBe(true);
  });
});

describe('notesTotal', () => {
  it('sums note × quantity in minor units', () => {
    expect(
      notesTotal('SYP', [
        { note: '500', quantity: 10 },
        { note: '100', quantity: 3 },
        { note: '10', quantity: 0 },
      ]),
    ).toBe(530000n);
    expect(notesTotal('USD', [{ note: '100', quantity: 2 }])).toBe(20000n);
    expect(notesTotal('TRY', [])).toBe(0n);
  });

  it('refuses a note the currency does not have, and the same note twice', () => {
    expect(() => notesTotal('SYP', [{ note: '1000', quantity: 1 }])).toThrow(NoteValueError);
    expect(() => notesTotal('USD', [{ note: '500', quantity: 1 }])).toThrow(NoteValueError);
    expect(() =>
      notesTotal('TRY', [
        { note: '20', quantity: 1 },
        { note: '20', quantity: 2 },
      ]),
    ).toThrow(NoteValueError);
    expect(() => notesTotal('SYP', [{ note: '10.0', quantity: 1 }])).toThrow(NoteValueError);
  });
});

describe('isPastBranchDay', () => {
  // 2026-12-14 23:59 and 2026-12-15 00:00 in UTC+3 are 20:59 and 21:00 UTC.
  const before = new Date('2026-12-14T20:59:00Z');
  const after = new Date('2026-12-14T21:00:00Z');

  it.each(['Asia/Damascus', 'Europe/Istanbul'])('turns at the branch’s midnight in %s', (zone) => {
    expect(isPastBranchDay('2026-12-14', before, zone)).toBe(false);
    expect(isPastBranchDay('2026-12-14', after, zone)).toBe(true);
    expect(isPastBranchDay('2026-12-13', before, zone)).toBe(true);
    expect(isPastBranchDay('2026-12-15', after, zone)).toBe(false);
  });

  it('follows the branch’s own zone, not the server’s', () => {
    // 21:30 UTC: already the 15th in Aleppo, still the 14th in a UTC branch.
    const late = new Date('2026-12-14T21:30:00Z');
    expect(isPastBranchDay('2026-12-14', late, 'Asia/Damascus')).toBe(true);
    expect(isPastBranchDay('2026-12-14', late, 'Etc/GMT')).toBe(false);
  });
});
