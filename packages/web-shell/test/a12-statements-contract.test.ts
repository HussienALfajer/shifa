// Slice A-12-06's contract check: every answer the statements' and the export's page tests use parses
// with the contract's own schema, and what the pages send parses with the server's.
import {
  ClinicExportNotices,
  ClinicExportPage,
  ClinicExportRestart,
  ClinicExportStart,
  ExportJob,
  MyStatements,
  PayoutPreview,
  Statement,
  StatementList,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { suggestPassword } from '../src/clinic-export/password.ts';
import { exportPage, job, notices } from './a12-export-support.ts';
import { ID } from './a12-reporting-support.ts';
import { approved, list, mine, partlyPaid, preview, statement } from './a12-statements-support.ts';

const parses = (schema: { parse: (v: unknown) => unknown }, value: unknown) => {
  expect(() => schema.parse(value)).not.toThrow();
};

describe('the contract of the statements and the export', () => {
  it('answers the statements', () => {
    parses(StatementList, list());
    for (const s of [statement(), approved(), partlyPaid()]) parses(Statement, s);
    parses(MyStatements, mine({ live: { month: '2026-12', share: statement().share } }));
    parses(PayoutPreview, preview());
  });

  it('answers the export, in every state', () => {
    for (const state of ExportJob.shape.state.options) parses(ExportJob, job(state));
    parses(ClinicExportPage, exportPage({ current: job('running'), log: [job('deleted')] }));
    parses(ClinicExportNotices, notices);
  });

  it('takes the password it suggests', () => {
    const archivePassword = suggestPassword();
    parses(ClinicExportRestart, { archivePassword });
    parses(ClinicExportStart, {
      commandId: ID(1),
      withFiles: true,
      archivePassword,
      password: 'synthetic-only',
      code: '123456',
    });
  });
});
