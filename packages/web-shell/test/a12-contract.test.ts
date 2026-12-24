// Slice A-12-05's contract check: every answer the page tests use parses with the contract's own
// schema, what the pages ask parses with the server's, and every key a report can answer with has its
// word on the screen.

import {
  Report,
  ReportFile,
  ReportFileRequest,
  ReportGroupBy,
  ReportKey,
  ReportQuery,
  ReportRows,
  ReportsHome,
} from '@shifa/contracts';
import { createI18n } from '@shifa/i18n/runtime';
import { describe, expect, it } from 'vitest';
import { GROUPS, NO_FILTERS, queryAgain, queryOf } from '../src/reporting/filters.ts';
import { codeText, GROUP_WORD, labelOf, REPORT_WORDS } from '../src/reporting/text.ts';
import { file, HOME, MORE_ROWS, ROWS, UNBOOKED_ROWS } from './a12-reporting-api.ts';
import { DOC_A, ID, REPORTS, REVENUE, SHAHBA } from './a12-reporting-support.ts';

const parses = (schema: { parse: (v: unknown) => unknown }, value: unknown) => {
  expect(() => schema.parse(value)).not.toThrow();
};

describe('the contract of the reports', () => {
  it('answers: the home, the nine reports, their rows and the files', () => {
    parses(ReportsHome, HOME);
    for (const report of Object.values(REPORTS)) parses(Report, report);
    for (const rows of [ROWS, MORE_ROWS, UNBOOKED_ROWS]) parses(ReportRows, rows);
    for (const state of ['preparing', 'ready', 'failed', 'expired'] as const)
      parses(ReportFile, file(1, { state }));
  });

  it('asks what the server takes, with any filter and any grouping', () => {
    const chosen = {
      ...NO_FILTERS,
      period: 'custom' as const,
      from: '2026-01-01',
      to: '2026-12-31',
      branchId: SHAHBA,
      memberId: DOC_A,
      currency: 'SYP' as const,
    };
    for (const key of ReportKey.options) {
      for (const groupBy of [undefined, ...GROUPS[key]])
        parses(
          ReportQuery,
          queryOf(key, { ...chosen, groupBy: groupBy ? { [key]: groupBy } : {} }, '2026-12-02'),
        );
      parses(ReportFileRequest, {
        commandId: ID(1),
        reportKey: key,
        filters: queryAgain(REPORTS[key].filters),
        format: 'xlsx',
      });
    }
  });

  it('has a word for each report, grouping, figure, column and code', () => {
    const { t } = createI18n();
    const text = (key: string, values?: Record<string, unknown>) =>
      t(key, { ns: 'reporting', ...values });
    expect(Object.keys(REPORT_WORDS).sort()).toEqual([...ReportKey.options].sort());
    expect(Object.keys(GROUP_WORD).sort()).toEqual([...ReportGroupBy.options].sort());
    const elsewhere = ['number', 'dueDate', 'countedOn', 'branch', 'approver', 'lateMovements'];
    const drawer = ['expected', 'counted', 'difference'];
    for (const report of Object.values(REPORTS))
      for (const { key } of [...report.figures, ...report.columns])
        if (![...elsewhere, ...drawer].includes(key)) expect(labelOf(text, key)).not.toBe(key);
    for (const { key } of [...REPORTS.appointments.byWeekday, ...REPORTS.appointments.byLeadTime])
      expect(codeText(text, key)).not.toBe(key);
    expect(labelOf(text, 'issued')).toBe('الإيراد');
    expect(REVENUE.figures[0]?.key).toBe('issued');
  });
});
