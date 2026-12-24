// Spec A-08 criteria 19, 20, 47, 48 (slice A-08-05): the three report templates are frozen as the
// visit note's are, their fields take what they are for, the end day of a leave is its last day off
// over month and year ends, and what a report needs before it is issued.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  daysInWords,
  LINK_IDS,
  leaveOf,
  missingFields,
  PUBLISHED_REPORT_WORDING,
  PUBLISHED_REPORTS,
  REPORT_LINK_IDS,
  reportDefinition,
  reportProblem,
  reportTemplate,
  TemplateError,
  writtenFields,
} from '../src/index.ts';
import { frozenProblems } from './freeze.ts';

const frozen = JSON.parse(
  readFileSync(new URL('../frozen-reports.json', import.meta.url), 'utf8'),
) as Record<string, string>;

const leave = (leave_start: string, leave_days: string) =>
  leaveOf([
    { linkId: 'leave_start', text: leave_start },
    { linkId: 'leave_days', text: leave_days },
  ]);

describe('the published report templates (criteria 19, 47)', () => {
  it('every version and linkId is frozen, and none is one of the note’s', () => {
    expect(frozenProblems(PUBLISHED_REPORTS, frozen, REPORT_LINK_IDS)).toEqual([]);
    for (const [linkId, meaning] of Object.entries(REPORT_LINK_IDS)) {
      expect(frozen[`linkId:${linkId}`], linkId).toBe(meaning);
      expect(LINK_IDS, linkId).not.toHaveProperty(linkId);
    }
  });

  it('each kind has its fields, and what it needs is among them', () => {
    const fields = (kind: Parameters<typeof reportTemplate>[0]) =>
      reportTemplate(kind).sections.map((s) => s.linkId);
    expect(fields('sick_leave')).toEqual([
      'leave_start',
      'leave_days',
      'employer',
      'reason',
      'diagnosis',
      'closing',
    ]);
    expect(fields('medical_report')).toEqual([
      'addressee',
      'history',
      'findings',
      'diagnosis',
      'recommendation',
      'closing',
    ]);
    expect(fields('referral')).toEqual([
      'addressee',
      'reason',
      'summary',
      'medications',
      'allergies',
      'closing',
    ]);
    for (const { required, sections } of PUBLISHED_REPORTS) {
      const known = sections.map((s) => s.linkId);
      expect(required.flat().every((linkId) => known.includes(linkId))).toBe(true);
    }
  });

  it('every suggested wording has its field in the report it is for', () => {
    for (const { id, kind, field } of PUBLISHED_REPORT_WORDING.flatMap((l) => l.items)) {
      expect(
        reportTemplate(kind).sections.map((s) => s.linkId),
        id,
      ).toContain(field);
    }
  });

  it('refuses a version that was never published', () => {
    expect(() => reportDefinition({ url: 'shifa:core/referral', version: 9 })).toThrow(
      TemplateError,
    );
  });
});

describe('what a field takes', () => {
  const problem = (kind: Parameters<typeof reportTemplate>[0], linkId: string, text: string) =>
    reportProblem(reportTemplate(kind), { linkId, text });

  it('a day of the calendar and 1 to 365 whole days', () => {
    expect(problem('sick_leave', 'leave_start', '2028-02-29')).toBeNull();
    for (const day of ['2027-02-29', '2027-2-1', '1999-12-31', '2101-01-01', 'غدًا']) {
      expect(problem('sick_leave', 'leave_start', day), day).toBe('day_range');
    }
    expect(problem('sick_leave', 'leave_days', '365')).toBeNull();
    for (const days of ['0', '366', '1.5', '-1', '03', '٣']) {
      expect(problem('sick_leave', 'leave_days', days), days).toBe('days_range');
    }
  });

  it('words up to its own limit, and no field of another report', () => {
    expect(problem('referral', 'reason', 'ا'.repeat(2000))).toBeNull();
    expect(problem('referral', 'reason', 'ا'.repeat(2001))).toBe('section_too_long');
    expect(problem('referral', 'leave_days', '3')).toBe('unknown_link_id');
    expect(problem('sick_leave', 'leave_start', '')).toBeNull();
  });
});

describe('the days of a leave (criteria 20, 48)', () => {
  it('counts the first day: one day ends the day it starts', () => {
    expect(leave('2027-03-10', '1')).toEqual({
      from: '2027-03-10',
      to: '2027-03-10',
      days: 1,
      firstDayAfter: '2027-03-11',
    });
  });

  it('ends over a month end, a leap day and a year end', () => {
    expect(leave('2027-01-30', '3')).toMatchObject({
      to: '2027-02-01',
      firstDayAfter: '2027-02-02',
    });
    expect(leave('2028-02-28', '2')).toMatchObject({
      to: '2028-02-29',
      firstDayAfter: '2028-03-01',
    });
    expect(leave('2027-02-28', '2')).toMatchObject({
      to: '2027-03-01',
      firstDayAfter: '2027-03-02',
    });
    expect(leave('2027-12-30', '5')).toMatchObject({
      to: '2028-01-03',
      firstDayAfter: '2028-01-04',
    });
    expect(leave('2027-01-01', '365')).toMatchObject({ to: '2027-12-31' });
  });

  it('is none while a field is missing or wrong', () => {
    expect(leave('2027-03-10', '')).toBeNull();
    expect(leave('2027-02-30', '3')).toBeNull();
    expect(leaveOf([])).toBeNull();
  });

  it('says the days as Arabic does', () => {
    expect([1, 2, 3, 10, 11, 99, 100, 103, 111].map(daysInWords)).toEqual([
      'يوم واحد',
      'يومان',
      '3 أيام',
      '10 أيام',
      '11 يومًا',
      '99 يومًا',
      '100 يوم',
      '103 أيام',
      '111 يومًا',
    ]);
  });
});

describe('what a report needs before it is issued (criterion 47)', () => {
  const missing = (kind: Parameters<typeof reportTemplate>[0], answers: Record<string, string>) =>
    missingFields({
      template: reportTemplate(kind),
      answers: Object.entries(answers).map(([linkId, text]) => ({ linkId, text })),
    });

  it('a leave its days, a letter its reader, reason and allergies', () => {
    expect(missing('sick_leave', {})).toEqual(['leave_start', 'leave_days']);
    expect(missing('sick_leave', { leave_start: '2027-03-10', leave_days: '3' })).toEqual([]);
    expect(missing('referral', { addressee: 'د. سامي', reason: '  ' })).toEqual([
      'reason',
      'allergies',
    ]);
  });

  it('a medical report one section of the four', () => {
    expect(missing('medical_report', { addressee: 'من يهمّه الأمر' })).toEqual([
      'history',
      'findings',
      'diagnosis',
      'recommendation',
    ]);
    expect(missing('medical_report', { addressee: 'من يهمّه الأمر', findings: 'سليم' })).toEqual([]);
  });

  it('prints what is written, in the template’s order', () => {
    const fields = writtenFields({
      template: reportTemplate('medical_report'),
      answers: [
        { linkId: 'recommendation', text: 'راحة' },
        { linkId: 'findings', text: '' },
        { linkId: 'history', text: 'سعال' },
      ],
    });
    expect(fields.map((f) => f.linkId)).toEqual(['history', 'recommendation']);
  });
});
