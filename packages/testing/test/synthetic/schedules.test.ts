// A-04-03: the synthetic hours (spec A-04 "Synthetic data only; the generator produces
// schedules"). Every practitioner role gets a week with both modes, no two shifts of one week
// overlap on a day, a doctor's two branches in one clinic never overlap on a weekday, and each
// clinic has a leave, an extra shift and a closure ahead. Derived, deterministic, and the
// dataset itself is unchanged (its golden hash stays).
import { describe, expect, it } from 'vitest';
import { generateDataset, syntheticHours } from '../../src/index.ts';

const TODAY = '2026-11-30';
const dataset = generateDataset({ seed: 7, preset: 'demo' });
const hours = syntheticHours(dataset, TODAY);
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

describe('syntheticHours', () => {
  it('gives every practitioner role a week, the same for the same dataset', () => {
    expect(hours.schedules).toHaveLength(dataset.practitionerRoles.length);
    expect(syntheticHours(dataset, TODAY)).toEqual(hours);
    const modes = new Set(hours.schedules.flatMap((s) => s.shifts.map((x) => x.mode)));
    expect(modes).toEqual(new Set(['slot', 'queue']));
  });

  it('never overlaps shifts on a day, nor a doctor’s branches in one clinic', () => {
    const byDoctor = new Map<string, { weekday: number; start: number; end: number }[]>();
    for (const s of hours.schedules) {
      const key = `${s.tenantId}:${s.practitionerId}`;
      const list = byDoctor.get(key) ?? [];
      for (const shift of s.shifts) {
        const span = {
          weekday: shift.weekday,
          start: minutes(shift.start),
          end: minutes(shift.end),
        };
        const clash = list.some(
          (o) => o.weekday === span.weekday && o.start < span.end && span.start < o.end,
        );
        expect(clash, key).toBe(false);
        list.push(span);
      }
      byDoctor.set(key, list);
    }
  });

  it('has a leave, an extra shift and a closure ahead in each clinic', () => {
    for (const tenant of dataset.tenants) {
      const kinds = hours.exceptions.filter((e) => e.tenantId === tenant.id).map((e) => e.kind);
      expect(new Set(kinds), tenant.id).toEqual(new Set(['leave', 'extra', 'closure']));
    }
    expect(hours.exceptions.every((e) => e.from > TODAY && e.to >= e.from)).toBe(true);
  });
});
