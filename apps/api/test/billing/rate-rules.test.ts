// Spec A-06 criteria 5–8, 34, 50 (slice A-06-03): the pure rules of exchange rates. The rate in
// force is the latest whose effective time is not in the future, a branch's over the clinic's
// until it is ended; its state is `fresh`, `stale` (older than the clinic's hours) or `none_today`
// (none since the branch day began: the old one is kept beside, struck through); a rate later
// today is `next`. Entry guards: the first rate in a scope has none; a value about ×100 or ÷100 of
// the previous one is refused (`old_pound`, never overridable); a change over the confirmation
// limit needs confirming. An override is within the clinic's maximum of the rate in force, or of
// the last rate before today when there is none today. Cross rates go through the base.
import { crossRate, type RateTable } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import {
  checkEntry,
  chooseRate,
  latestAt,
  overrideVerdict,
  type RateRow,
} from '../../src/modules/billing/rate-rules.ts';

const BRANCH = '00000000-0000-4000-8000-0000000000b1';
const DAY_START = new Date('2026-12-13T21:00:00Z'); // 00:00 on 14 December in Damascus
const NOW = new Date('2026-12-14T07:00:00Z'); // 10:00 there

let n = 0;
function row(over: Partial<RateRow> & { effectiveAt: Date }): RateRow {
  n += 1;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    currency: 'SYP',
    branchId: null,
    receive: '145.25',
    give: '145.25',
    createdAt: over.effectiveAt,
    endsBranchOverride: false,
    ...over,
  };
}

const at = (iso: string) => new Date(iso);
const choose = (rows: RateRow[], now = NOW, branchId: string = BRANCH) =>
  chooseRate(rows, { currency: 'SYP', branchId, now, dayStart: DAY_START, staleHours: 8 });

describe('latestAt', () => {
  it('takes the latest effective time not in the future; the later entry wins a tie', () => {
    const a = row({ effectiveAt: at('2026-12-14T05:00:00Z') });
    const b = row({ effectiveAt: at('2026-12-14T06:00:00Z') });
    const future = row({ effectiveAt: at('2026-12-14T09:30:00Z') });
    expect(latestAt([a, future, b], NOW)?.id).toBe(b.id);
    const tie = row({ effectiveAt: b.effectiveAt, createdAt: at('2026-12-14T06:30:00Z') });
    expect(latestAt([tie, a, b], NOW)?.id).toBe(tie.id);
    expect(latestAt([future], NOW)).toBeNull();
  });
});

describe('chooseRate', () => {
  it('is none_today with nothing at all, and with only a rate from before the branch day', () => {
    expect(choose([])).toMatchObject({
      state: 'none_today',
      current: null,
      lastRateBeforeToday: null,
    });
    const yesterday = row({ effectiveAt: at('2026-12-13T15:00:00Z') });
    const chosen = choose([yesterday]);
    expect(chosen.state).toBe('none_today');
    expect(chosen.current).toBeNull();
    expect(chosen.lastRateBeforeToday?.id).toBe(yesterday.id);
  });

  it('is fresh within the stale hours and stale after them, never none_today on the same day', () => {
    const early = row({ effectiveAt: at('2026-12-13T21:30:00Z') }); // 00:30 local
    expect(choose([early], at('2026-12-14T05:00:00Z')).state).toBe('fresh');
    expect(choose([early], at('2026-12-14T05:31:00Z')).state).toBe('stale');
    expect(choose([early], at('2026-12-14T05:31:00Z')).current?.id).toBe(early.id);
  });

  it('keeps a rate later today as next, not in force before its time', () => {
    const now = row({ effectiveAt: at('2026-12-14T06:00:00Z') });
    const later = row({ effectiveAt: at('2026-12-14T09:30:00Z'), receive: '146', give: '146' });
    const chosen = choose([now, later]);
    expect(chosen.current?.id).toBe(now.id);
    expect(chosen.next?.id).toBe(later.id);
    const after = choose([now, later], at('2026-12-14T09:30:00Z'));
    expect(after.current?.id).toBe(later.id);
    expect(after.next).toBeNull();
  });

  it('puts the branch rate over the clinic’s, with the clinic’s beside it, until it is ended', () => {
    const clinic = row({ effectiveAt: at('2026-12-14T05:00:00Z') });
    const branch = row({
      effectiveAt: at('2026-12-14T05:30:00Z'),
      branchId: BRANCH,
      receive: '150',
      give: '150',
    });
    const other = row({
      effectiveAt: at('2026-12-14T06:00:00Z'),
      branchId: '00000000-0000-4000-8000-0000000000b2',
      receive: '160',
      give: '160',
    });
    const chosen = choose([clinic, branch, other]);
    expect(chosen.current?.id).toBe(branch.id);
    expect(chosen.clinicRate?.id).toBe(clinic.id);
    // A newer clinic rate does not end the branch's.
    const newer = row({ effectiveAt: at('2026-12-14T06:30:00Z') });
    expect(choose([clinic, branch, newer]).current?.id).toBe(branch.id);
    const ended = row({
      effectiveAt: at('2026-12-14T06:40:00Z'),
      branchId: BRANCH,
      receive: null,
      give: null,
      endsBranchOverride: true,
    });
    const back = choose([clinic, branch, newer, ended]);
    expect(back.current?.id).toBe(newer.id);
    expect(back.clinicRate).toBeNull();
  });

  it('reads another currency’s rows as absent', () => {
    const tr = row({ effectiveAt: at('2026-12-14T05:00:00Z'), currency: 'TRY' });
    expect(choose([tr]).state).toBe('none_today');
  });
});

describe('checkEntry', () => {
  const previous = { receive: '145.25', give: '144.50' };

  it('applies no guard to the first rate of a scope', () => {
    expect(
      checkEntry({
        previous: null,
        receive: '14525',
        give: '14525',
        confirmPct: '10',
        confirmed: false,
      }),
    ).toEqual({
      verdict: 'ok',
      changePct: null,
    });
  });

  it('refuses a value about ×100 or ÷100 of the previous one, confirmed or not', () => {
    for (const receive of ['14525', '1.4525', '7300', '2.9']) {
      expect(
        checkEntry({ previous, receive, give: receive, confirmPct: '10', confirmed: true }).verdict,
      ).toBe('old_pound');
    }
    // The give side alone about ×100 is refused too.
    expect(
      checkEntry({ previous, receive: '146', give: '1.45', confirmPct: '10', confirmed: true })
        .verdict,
    ).toBe('old_pound');
  });

  it('asks to confirm a change over the limit, signed, to two places', () => {
    expect(
      checkEntry({ previous, receive: '165', give: '165', confirmPct: '10', confirmed: false }),
    ).toEqual({
      verdict: 'large_change',
      changePct: '13.60',
    });
    expect(
      checkEntry({ previous, receive: '165', give: '165', confirmPct: '10', confirmed: true }),
    ).toEqual({
      verdict: 'ok',
      changePct: '13.60',
    });
    expect(
      checkEntry({ previous, receive: '130', give: '130', confirmPct: '10', confirmed: false }),
    ).toEqual({
      verdict: 'large_change',
      changePct: '-10.50',
    });
    // Exactly at the limit is not over it.
    expect(
      checkEntry({
        previous: { receive: '100', give: '100' },
        receive: '110',
        give: '110',
        confirmPct: '10',
        confirmed: false,
      }),
    ).toEqual({
      verdict: 'ok',
      changePct: '10.00',
    });
    expect(
      checkEntry({
        previous,
        receive: '145.25',
        give: '145.25',
        confirmPct: '10',
        confirmed: false,
      }).changePct,
    ).toBe('0.00');
  });
});

describe('overrideVerdict', () => {
  const current = row({ effectiveAt: at('2026-12-14T05:00:00Z'), receive: '145', give: '144' });
  const yesterday = row({ effectiveAt: at('2026-12-13T15:00:00Z'), receive: '140', give: '140' });

  it('measures the deviation from the rate in force, within the maximum inclusive', () => {
    const fresh = choose([current]);
    expect(overrideVerdict(fresh, '149.35', '3')).toEqual({ ok: true, reference: '145' });
    expect(overrideVerdict(fresh, '140.65', '3')).toEqual({ ok: true, reference: '145' });
    expect(overrideVerdict(fresh, '149.36', '3')).toEqual({ ok: false, reference: '145' });
    expect(overrideVerdict(fresh, '140.64', '3')).toEqual({ ok: false, reference: '145' });
  });

  it('measures from the last rate before today when there is none today, and refuses with neither', () => {
    expect(overrideVerdict(choose([yesterday]), '144.2', '3')).toEqual({
      ok: true,
      reference: '140',
    });
    expect(overrideVerdict(choose([]), '145', '3')).toEqual({ ok: false, reference: null });
  });
});

describe('cross rates through the base (criterion 6)', () => {
  it('gives TRY in SYP at full precision', () => {
    const table: RateTable = {
      base: 'USD',
      rates: { SYP: { receive: '145.25', give: '144.5' }, TRY: { receive: '41.27', give: '41' } },
    };
    expect(crossRate(table, 'TRY', 'SYP', 'receive').toString()).toBe(
      '3.519505694208868427429125272595105403441',
    );
    expect(crossRate(table, 'TRY', 'SYP', 'receive').times('41.27').toString()).toBe('145.25');
  });
});
