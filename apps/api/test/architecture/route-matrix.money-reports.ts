// Rows and samples of the route matrix for the financial and activity reports (spec A-12; slice
// A-12-02). A report's right depends on its key, so its row here is the one of `revenue`
// (`reports.finance`); test/reports/access.test.ts holds the nine of them by role.
import { randomUUID } from 'node:crypto';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** Any of `reports.finance`, `reports.activity`, `billing.view`: every clinic role but the assistant. */
const readers: MatrixRow = {
  anonymous: 401,
  owner: 200,
  doctor: 200,
  receptionist: 200,
  assistant: 403,
  accountant: 200,
  platform_admin: 403,
};

/** `reports.finance`: the owner and the accountant. */
const finance: MatrixRow = { ...readers, doctor: 403, receptionist: 403 };

export const MONEY_REPORT_ROWS: Matrix = {
  'GET /reports': readers,
  'GET /reports/:key': finance,
  'GET /reports/:key/rows': finance,
  // `billing.charge`; the sample names no installment: 404
  'POST /reports/installments/:installmentId/calls': {
    ...readers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    accountant: 404,
  },
};

export const MONEY_REPORT_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /reports/:key': () => ({ url: '/reports/revenue' }),
  'GET /reports/:key/rows': () => ({ url: '/reports/revenue/rows?rowsKey=collected' }),
  'POST /reports/installments/:installmentId/calls': () => ({
    url: `/reports/installments/${randomUUID()}/calls`,
    body: { commandId: randomUUID(), result: 'no_answer' },
  }),
};
