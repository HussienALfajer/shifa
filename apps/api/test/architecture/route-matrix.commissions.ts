// Rows and samples of the route matrix for the doctors' statements and the report files (spec A-12
// Permissions; slice A-12-03). The samples name nobody of the clinic, so those who may ask get 404;
// the test app stores no files, so a file is 503.
import { randomUUID } from 'node:crypto';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** `commissions.view`: the owner and the accountant. */
const viewers: MatrixRow = {
  anonymous: 401,
  owner: 200,
  doctor: 403,
  receptionist: 403,
  assistant: 403,
  accountant: 200,
  platform_admin: 403,
};
const ofNobody: MatrixRow = { ...viewers, owner: 404, accountant: 404 };
/** `commissions.approve`: the owner's alone. */
const approver: MatrixRow = { ...ofNobody, accountant: 403 };
/** `commissions.own`: the doctor's alone. */
const own: MatrixRow = { ...viewers, owner: 403, doctor: 200, accountant: 403 };
/** `reports.export`. */
const files: MatrixRow = { ...viewers, owner: 503, accountant: 503 };

export const COMMISSION_ROWS: Matrix = {
  'GET /commissions/statements': viewers,
  // A-13-02: the ended months not approved
  'GET /commissions/statements/waiting': viewers,
  'GET /commissions/statements/:memberId/:month': ofNobody,
  'POST /commissions/statements/:memberId/:month/approve': approver,
  'POST /commissions/statements/:memberId/:month/payouts/preview': ofNobody,
  'POST /commissions/statements/:memberId/:month/payouts': ofNobody,
  'POST /commissions/payouts/:id/reverse': ofNobody,
  'PUT /commissions/live/:memberId': approver,
  'GET /commissions/mine': own,
  // A month nobody approved
  'GET /commissions/mine/:month': { ...own, doctor: 404 },
  'POST /reports/files': files,
  'GET /reports/files': files,
  'POST /reports/files/:id/link': files,
};

const month = () => `/commissions/statements/${randomUUID()}/2026-01`;

export const COMMISSION_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /commissions/statements/:memberId/:month': () => ({ url: month() }),
  'POST /commissions/statements/:memberId/:month/approve': () => ({
    url: `${month()}/approve`,
    body: { commandId: randomUUID(), expectTotal: { currency: 'USD', minor: '0' } },
  }),
  'POST /commissions/statements/:memberId/:month/payouts/preview': () => ({
    url: `${month()}/payouts/preview`,
    body: { source: 'outside', currency: 'USD', all: true },
  }),
  'POST /commissions/statements/:memberId/:month/payouts': () => ({
    url: `${month()}/payouts`,
    body: {
      commandId: randomUUID(),
      expectVersion: 1,
      source: 'outside',
      currency: 'USD',
      amount: '100',
      rateId: null,
      note: 'حوالة',
    },
  }),
  'POST /commissions/payouts/:id/reverse': () => ({
    url: `/commissions/payouts/${randomUUID()}/reverse`,
    body: { commandId: randomUUID(), reason: 'خطأ في المبلغ' },
  }),
  'PUT /commissions/live/:memberId': () => ({
    url: `/commissions/live/${randomUUID()}`,
    body: { on: true },
  }),
  'GET /commissions/mine/:month': () => ({ url: '/commissions/mine/2026-01' }),
  'POST /reports/files': () => ({
    url: '/reports/files',
    body: { commandId: randomUUID(), reportKey: 'revenue', filters: {}, format: 'xlsx' },
  }),
  'POST /reports/files/:id/link': () => ({ url: `/reports/files/${randomUUID()}/link`, body: {} }),
};
