// A-04-04: a synthetic week of appointments (spec A-04 "the generator produces schedules and a
// week of appointments"). Deterministic; inside the doctors' shifts; no two slot bookings of one
// doctor overlap (start to end + buffer, the exclusion constraints' rule); queue numbers run
// 1, 2, … per occurrence; nothing on a date of the doctor's leave or the branch's closure; every
// chart belongs to the booking's clinic.
import { describe, expect, it } from 'vitest';
import { generateDataset, syntheticAppointments, syntheticHours } from '../../src/index.ts';

const TODAY = '2026-11-30';
const dataset = generateDataset({ seed: 7, preset: 'demo' });
const hours = syntheticHours(dataset, TODAY);
const week = syntheticAppointments(dataset, hours, TODAY);
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

describe('syntheticAppointments', () => {
  it('books slots and queue numbers in every clinic, the same for the same dataset', () => {
    expect(week.length).toBeGreaterThan(0);
    expect(syntheticAppointments(dataset, hours, TODAY)).toEqual(week);
    for (const tenant of dataset.tenants) {
      const own = week.filter((a) => a.tenantId === tenant.id);
      expect(
        own.some((a) => a.start !== null),
        tenant.id,
      ).toBe(true);
      expect(
        own.some((a) => a.queueNumber !== null),
        tenant.id,
      ).toBe(true);
    }
    const charts = new Map(dataset.charts.map((c) => [c.id, c.tenantId]));
    expect(week.every((a) => charts.get(a.chartId) === a.tenantId)).toBe(true);
    expect(week.every((a) => a.date > TODAY)).toBe(true);
  });

  it('never overlaps one doctor’s slot bookings, whatever the branch', () => {
    const byDoctorDay = new Map<string, { start: number; end: number }[]>();
    for (const a of week) {
      if (a.start === null) continue;
      const key = `${a.tenantId}:${a.practitionerId}:${a.date}`;
      const span = {
        start: minutes(a.start),
        end: minutes(a.start) + a.durationMinutes + a.bufferMinutes,
      };
      const list = byDoctorDay.get(key) ?? [];
      expect(
        list.some((o) => o.start < span.end && span.start < o.end),
        key,
      ).toBe(false);
      list.push(span);
      byDoctorDay.set(key, list);
    }
  });

  it('numbers each queue occurrence 1, 2, … without a gap', () => {
    const byOccurrence = new Map<string, number[]>();
    for (const a of week) {
      if (a.queueNumber === null) continue;
      const key = `${a.tenantId}:${a.practitionerId}:${a.branchId}:${a.date}:${String(a.queueShiftStart)}`;
      byOccurrence.set(key, [...(byOccurrence.get(key) ?? []), a.queueNumber]);
    }
    expect(byOccurrence.size).toBeGreaterThan(0);
    for (const numbers of byOccurrence.values()) {
      expect(numbers).toEqual(numbers.map((_, i) => i + 1));
    }
  });

  it('books nothing on a date of the doctor’s leave or the branch’s closure', () => {
    for (const e of hours.exceptions.filter((x) => x.kind !== 'extra')) {
      const hit = week.filter(
        (a) =>
          a.tenantId === e.tenantId &&
          e.from <= a.date &&
          a.date <= e.to &&
          (e.kind === 'leave' ? a.practitionerId === e.practitionerId : a.branchId === e.branchId),
      );
      expect(hit, `${e.kind} ${e.from}`).toEqual([]);
    }
  });
});
