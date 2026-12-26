// Slice A-03-09: what the A-03 screens work out on the client (screen contract, "A chart in an
// answer"): the age from `birthDate` and the Damascus day (years, or months under 2), the phone in
// its national form, and a typed search term's shape (criterion 21).
import { describe, expect, it } from 'vitest';
import { draftOf, updateBody } from '../src/patients/form/draft.ts';
import { ageOf, damascusDay, nationalPhone, termProblem } from '../src/patients/format.ts';
import { chart, ID } from './a03-support.ts';

describe('A-03 client formats', () => {
  it('works out the age in years, or months under 2', () => {
    expect(ageOf('1992-05-14', '2026-11-30')).toEqual({ value: 34, unit: 'years' });
    expect(ageOf('1992-12-01', '2026-11-30')).toEqual({ value: 33, unit: 'years' });
    expect(ageOf('2025-09-15', '2026-11-30')).toEqual({ value: 14, unit: 'months' });
    expect(ageOf('2026-11-20', '2026-11-30')).toEqual({ value: 0, unit: 'months' });
    expect(ageOf('2024-11-30', '2026-11-30')).toEqual({ value: 2, unit: 'years' });
  });

  it('takes today in Damascus, not on the device', () => {
    // 22:30 UTC on 29 November is already 30 November in Damascus (UTC+3).
    expect(damascusDay(Date.parse('2026-11-29T22:30:00Z'))).toBe('2026-11-30');
  });

  it('shows a phone in its national form', () => {
    expect(nationalPhone('+963930012345')).toBe('0930 012 345');
    // A landline by its city's code (A-11a-03: the phone patients see of a branch).
    expect(nationalPhone('+963210001234')).toBe('021 000 1234');
    expect(nationalPhone('+905320012345')).toBe('+90 532 001 23 45');
    expect(nationalPhone('+12025550100')).toBe('+12025550100');
  });

  it('sends a changed list of doctors with the one the form was filled from (audit PAT-07)', () => {
    const held = chart();
    const draft = draftOf(held);
    expect(updateBody(draft, held, [], null, false)).toEqual({ expectedUpdatedAt: held.updatedAt });
    expect(updateBody({ ...draft, doctors: [ID(51)] }, held, [], null, false)).toEqual({
      expectedUpdatedAt: held.updatedAt,
      treatingDoctorIds: [ID(51)],
      treatingDoctorsBefore: [ID(51), ID(52)],
    });
  });

  it('sends a name of two letters, a number from one digit', () => {
    expect(termProblem('')).toBe('empty');
    expect(termProblem('  ')).toBe('empty');
    expect(termProblem('ر')).toBe('short');
    expect(termProblem('ري')).toBeNull();
    expect(termProblem('7')).toBeNull();
    expect(termProblem('٧')).toBeNull();
  });
});
