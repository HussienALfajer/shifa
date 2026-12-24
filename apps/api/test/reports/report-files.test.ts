// «ملفاتي» (spec A-12 criteria 27–30, 42; slice A-12-03): a report made into a file in the
// background is what the page shows, line for line; its maker alone opens it, by a link, for a day;
// one that cannot be made is tried again and then says so. The storage is real, the PDF service a
// stand-in, and a day passes on a second job's clock.
import { randomUUID } from 'node:crypto';
import { FileLink, ReportFile, ReportFileList, type ReportRows } from '@shifa/contracts';
import { reportFile } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { FixedClock } from '@shifa/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PermissionCheck, type RequestScope, TenantDb } from '../../src/access/index.ts';
import { StoredFiles } from '../../src/modules/files/index.ts';
import { PdfRenderer } from '../../src/modules/print/index.ts';
import * as content from '../../src/modules/reports/report-file-content.ts';
import { ReportFileJob, retryAfter } from '../../src/modules/reports/report-file-job.ts';
import { ReportReads } from '../../src/modules/reports/report-reads.ts';
import { REPORT_WRITER, type ReportWriter } from '../../src/modules/reports/report-writer.ts';
import { auditOf } from '../billing/credit-support.ts';
import {
  issued,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  setKey,
} from '../billing/payments-support.ts';
import { createService } from '../billing/services-support.ts';
import { type FakePdfService, startFakePdfService } from '../clinical/pdf-service.ts';
import { objectCount } from '../files/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { get, post } from '../scheduling/support.ts';
import { allRows, reportOf } from './reports-support.ts';
import { refused } from './statements-support.ts';
import { sheetsOf, valuesOf } from './xlsx-reader.ts';

const HOUR = 3_600_000;
const FORMULA = '=1+1';

let garage: TestGarage;
let service: FakePdfService;
let w: PaymentWorld;
let job: ReportFileJob;
/** The scope of the last nudge: the guard issued it. */
let scope: RequestScope | undefined;

const db = () => superuserDb(workerDatabaseName());
const app = () => w.day.world.app;

beforeAll(async () => {
  [garage, service] = await Promise.all([startGarage(), startFakePdfService()]);
  w = await paymentWorld(2027_12_10, { storage: garage.config, pdf: service.config });
  job = app().app.get(ReportFileJob);
  const nudge = job.nudge.bind(job);
  vi.spyOn(job, 'nudge').mockImplementation((s) => {
    scope = s;
    nudge(s);
  });
  const odd = await createService(app(), w.owner, {
    name: FORMULA,
    currency: 'USD',
    price: '1250',
  });
  const one = await issued(w, '09:00', [{ serviceId: odd.id }, { serviceId: w.services.visit }]);
  const two = await issued(w, '09:10', [{ serviceId: w.services.implant }]);
  paid(
    await payOf(w, {
      invoiceIds: [two.invoice.id],
      tenders: [{ currency: 'USD', amount: '2000' }],
    }),
  );
  paid(
    await payOf(w, {
      invoiceIds: [one.invoice.id],
      tenders: [{ currency: 'SYP', amount: '100000' }],
    }),
  );
}, 300_000);

afterAll(async () => {
  await app().app.close();
  await Promise.all([garage.stop(), service.stop()]);
});

afterEach(() => {
  service.down = false;
});

const FILTERS = { period: 'today', currency: 'USD', groupBy: 'service' };
const ask = (body: Record<string, unknown> = {}, cookie = w.owner) =>
  post(
    app(),
    '/reports/files',
    { commandId: randomUUID(), reportKey: 'revenue', filters: FILTERS, format: 'xlsx', ...body },
    cookie,
  );
const fileOf = (res: LightMyRequestResponse): ReportFile => {
  if (res.statusCode !== 202) throw new Error(`file: ${String(res.statusCode)} ${res.body}`);
  return ReportFile.parse(res.json());
};
const mine = async (cookie = w.owner) =>
  ReportFileList.parse((await get(app(), '/reports/files', cookie)).json()).items;
const linkTo = (id: string, cookie = w.owner) =>
  post(app(), `/reports/files/${id}/link`, {}, cookie);
/** The file's bytes through its link, as the browser downloads them. */
async function opened(id: string, cookie = w.owner) {
  const res = await linkTo(id, cookie);
  if (res.statusCode !== 200) throw new Error(`link: ${String(res.statusCode)} ${res.body}`);
  const { url } = FileLink.parse(res.json());
  return get(app(), url.replace(/^.*?(?=\/files\/content\/)/, ''), cookie);
}
async function made(body: Record<string, unknown> = {}, cookie = w.owner): Promise<ReportFile> {
  const { id } = fileOf(await ask(body, cookie));
  await job.settled();
  const found = (await mine(cookie)).find((f) => f.id === id);
  if (!found) throw new Error('file not listed');
  return found;
}
/** Another process of the server, `hours` later. */
function later(hours: number): ReportFileJob {
  const from = app().app;
  return new ReportFileJob(
    from.get(TenantDb),
    new FixedClock(new Date(w.day.clock.now().getTime() + hours * HOUR)),
    from.get(PermissionCheck),
    from.get(ReportReads),
    from.get(StoredFiles),
    from.get(PdfRenderer),
    from.get<ReportWriter>(REPORT_WRITER),
  );
}
async function ranAt(hours: number): Promise<void> {
  if (!scope) throw new Error('no nudge yet');
  const other = later(hours);
  other.nudge(scope);
  await other.settled();
  await other.beforeApplicationShutdown();
}

const major = (minor: string | undefined) => String(Number(minor ?? '0') / 100);

describe('a report as a file', () => {
  it('Excel: the figures, groups and rows of the page, and text that is no formula', async () => {
    const asked = fileOf(await ask());
    expect(asked).toMatchObject({ state: 'preparing', bytes: null, expiresAt: null });
    await job.settled();
    const [ready] = await mine();
    expect(ready).toMatchObject({
      id: asked.id,
      state: 'ready',
      format: 'xlsx',
      reportKey: 'revenue',
      filters: { groupBy: 'service', currency: 'USD' },
    });
    expect(ready?.expiresAt).toBe(new Date(w.day.clock.now().getTime() + 24 * HOUR).toISOString());
    const file = await opened(asked.id);
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(file.rawPayload).toHaveLength(ready?.bytes ?? 0);

    const who = { app: app(), cookie: w.owner };
    const report = await reportOf(who, 'revenue', FILTERS);
    const collected = await allRows(who, 'revenue', { ...FILTERS, rowsKey: 'collected' });
    const invoices = await allRows(who, 'revenue', { ...FILTERS, rowsKey: 'issued' });
    const sheets = sheetsOf(file.rawPayload);
    expect(sheets.map((s) => s.name)).toEqual([
      'عن الملف',
      'حسب الخدمة',
      'الأرقام',
      'المبالغ بعملاتها',
      'من المقبوض إلى التحصيل',
      'الإيصالات',
      'الفواتير',
    ]);
    expect(sheets.every((s) => s.rightToLeft)).toBe(true);
    // Each group with its amounts, as the page has them.
    const [, groups, figures] = sheets;
    expect(valuesOf(groups).slice(1, -1)).toEqual(
      report.groups.map((g) => [
        g.label,
        ...g.values.flatMap((v) => (v.money ? [major(v.money.minor), v.money.currency] : ['', ''])),
      ]),
    );
    const odd = groups?.rows.find((r) => r[0]?.value === FORMULA)?.[0];
    expect(odd).toEqual({ type: 's', value: FORMULA });
    expect(
      valuesOf(figures)
        .slice(1)
        .map((r) => r[1]),
    ).toEqual([
      ...report.figures.map((f) => major(f.value.money?.minor)),
      major(report.doctorPayouts?.minor),
    ]);
    // Every row behind the figures, in the page's order.
    const amounts = (rows: ReportRows) => {
      const i = rows.columns.findIndex((c) => c.key === 'amount');
      return rows.items.map((r) => major(r.cells[i]?.money?.minor));
    };
    for (const [name, rows] of [
      ['الإيصالات', collected],
      ['الفواتير', invoices],
    ] as const) {
      const sheet = sheets.find((s) => s.name === name);
      const values = valuesOf(sheet);
      const at = values[0]?.indexOf('المبلغ') ?? -1;
      expect(at).toBeGreaterThan(0);
      expect(values.slice(1, 1 + rows.items.length).map((r) => r[at])).toEqual(amounts(rows));
      expect(values.at(-1)?.[at]).toBe(major(rows.total?.money?.minor));
    }
    expect(ready?.rows).toBe(collected.items.length + invoices.items.length);
  });

  it('PDF: the same report on the clinic’s paper', async () => {
    const before = service.pages.length;
    const ready = await made({ format: 'pdf' }, w.accountant.cookie);
    expect(ready).toMatchObject({ state: 'ready', format: 'pdf' });
    const page = service.pages[before] ?? '';
    expect(page).toContain('الإيراد والتحصيل');
    expect(page).toContain('من المقبوض إلى التحصيل');
    const file = await opened(ready.id, w.accountant.cookie);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('every report can be made in both kinds', async () => {
    const keys = ['receivables', 'installments', 'expenses', 'rounding', 'sessions'];
    for (const reportKey of [...keys, 'appointments', 'new_patients', 'follow_ups']) {
      const now = reportKey === 'receivables' || reportKey === 'installments';
      const filters = now ? {} : { period: 'today' };
      for (const format of ['xlsx', 'pdf']) {
        const ready = await made({ reportKey, filters, format });
        expect([reportKey, format, ready.state]).toEqual([reportKey, format, 'ready']);
        if (format === 'pdf') continue;
        // Headings and names of figures are words, never a key of the code.
        for (const sheet of sheetsOf((await opened(ready.id)).rawPayload)) {
          const [heads = [], ...rows] = valuesOf(sheet);
          const names = [...heads, ...rows.map((r) => r[0] ?? '')];
          for (const name of names) expect(name).not.toMatch(/^[a-z][A-Za-z0-9_]*$/);
        }
      }
    }
  });
});

describe('whose file it is', () => {
  it('nobody else’s exists, an owner’s included', async () => {
    const theirs = await made({}, w.accountant.cookie);
    expect((await mine()).map((f) => f.id)).not.toContain(theirs.id);
    expect((await linkTo(theirs.id)).statusCode).toBe(404);
    expect((await linkTo(theirs.id, w.foreign.owner.cookie)).statusCode).toBe(404);
    expect((await linkTo(randomUUID(), w.accountant.cookie)).statusCode).toBe(404);
  });

  it('the report’s own right, beside «تصدير»', async () => {
    // The accountant has no visit report, the desk no file at all.
    expect(
      (await ask({ reportKey: 'follow_ups', filters: {} }, w.accountant.cookie)).statusCode,
    ).toBe(403);
    expect((await ask({}, w.desk.cookie)).statusCode).toBe(403);
    const { tab } = await supportTabOn(w.day.world, w.day.clinic);
    expect((await get(app(), '/reports/files', tab)).statusCode).toBe(403);
  });

  it('a link needs the right still held', async () => {
    const file = await made({}, w.accountant.cookie);
    await setKey(w, w.accountant, 'reports.finance', false);
    expect((await linkTo(file.id, w.accountant.cookie)).statusCode).toBe(404);
    await setKey(w, w.accountant, 'reports.finance', true);
    expect((await linkTo(file.id, w.accountant.cookie)).statusCode).toBe(200);
    // Made with a role they no longer have: asked for again.
    const [row] = await db().select().from(reportFile).where(eq(reportFile.id, file.id));
    const { tenantId } = row ?? { tenantId: '' };
    const roles = [{ role: 'owner', tenantId, branchId: null }];
    await db()
      .update(reportFile)
      .set({ maker: { ...row?.maker, roles } })
      .where(eq(reportFile.id, file.id));
    expect(refused(await linkTo(file.id, w.accountant.cookie))).toMatchObject({
      status: 410,
      code: 'expired',
    });
  });

  it('asked for and opened are in the audit log, by ids and codes', async () => {
    const asked = await auditOf(w.day.clinic.clinicId, 'reports.file_asked');
    expect(asked[0]?.data).toMatchObject({ report: 'revenue', format: 'xlsx' });
    const links = await auditOf(w.day.clinic.clinicId, 'reports.file_opened');
    expect(links[0]).toMatchObject({
      targetId: asked[0]?.targetId,
      data: { report: 'revenue', format: 'xlsx' },
    });
  });
});

describe('limits', () => {
  it('the same command asks once; for another file it is refused', async () => {
    const commandId = randomUUID();
    const first = fileOf(await ask({ commandId }));
    expect(fileOf(await ask({ commandId })).id).toBe(first.id);
    const other = { ...FILTERS, period: 'last_month' };
    for (const body of [{ format: 'pdf' }, { filters: other }]) {
      expect(refused(await ask({ commandId, ...body })).code).toBe('command_id_taken');
    }
    await job.settled();
  });

  it('too many rows for the kind of file', async () => {
    const most = content.MOST_ROWS as { pdf: number };
    const { pdf } = most;
    most.pdf = 1;
    try {
      const rows = (await mine()).find((f) => f.reportKey === 'revenue')?.rows;
      expect(refused(await ask({ format: 'pdf' }))).toMatchObject({
        status: 409,
        code: 'too_many_rows',
        limit: 1,
        rows,
      });
      expect((await ask()).statusCode).toBe(202);
    } finally {
      most.pdf = pdf;
      await job.settled();
    }
  });

  it('five on their way at once', async () => {
    let release: (v: undefined) => void = () => undefined;
    service.held = new Promise((resolve) => {
      release = resolve;
    });
    const files: ReportFile[] = [];
    for (let i = 0; i < 5; i += 1) files.push(fileOf(await ask({ format: 'pdf' })));
    expect(refused(await ask({ format: 'pdf' }))).toMatchObject({
      status: 429,
      code: 'rate_limited',
    });
    expect(refused(await linkTo(files[4]?.id ?? '')).code).toBe('copy_pending');
    release(undefined);
    await job.settled();
    const states = (await mine()).filter((f) => files.some((x) => x.id === f.id));
    expect(states.map((f) => f.state)).toEqual(Array(5).fill('ready'));
  });
});

describe('what does not go well', () => {
  it('is tried three times, then says it failed', async () => {
    service.down = true;
    const { id } = fileOf(await ask({ format: 'pdf' }));
    await job.settled();
    const row = async () => (await db().select().from(reportFile).where(eq(reportFile.id, id)))[0];
    const first = await row();
    expect(first).toMatchObject({ state: 'preparing', attempts: 1 });
    expect(first?.nextAttemptAt.getTime()).toBe(w.day.clock.now().getTime() + retryAfter(1));
    await ranAt(1);
    expect(await row()).toMatchObject({ state: 'preparing', attempts: 2 });
    await ranAt(2);
    expect(await row()).toMatchObject({ state: 'failed', attempts: 3, fileId: null });
    expect((await mine()).find((f) => f.id === id)).toMatchObject({ state: 'failed' });
    expect((await linkTo(id)).statusCode).toBe(404);
  });

  it('one whose last try ended with its process is not taken again', async () => {
    const { id } = await made();
    await db()
      .update(reportFile)
      .set({ state: 'preparing', attempts: 3, bytes: null, expiresAt: null, fileId: null })
      .where(eq(reportFile.id, id));
    await ranAt(1);
    expect((await mine()).find((f) => f.id === id)).toMatchObject({ state: 'failed' });
  });

  it('one the service makes on its second try is ready', async () => {
    service.down = true;
    const { id } = fileOf(await ask({ format: 'pdf' }));
    await job.settled();
    service.down = false;
    await ranAt(1);
    expect((await mine()).find((f) => f.id === id)).toMatchObject({ state: 'ready' });
  });

  it('the figures did not move since: a file is of the days it was asked for', async () => {
    const rows = await db().select().from(reportFile);
    for (const r of rows) {
      const f = r.filters as { from: string | null; to: string | null };
      expect(f.from === null).toBe(f.to === null);
      // Ids and codes only: no name of anyone.
      expect(JSON.stringify(r.maker)).not.toMatch(/[\u0600-\u06ff]/);
    }
  });
});

describe('a day later', () => {
  it('the bytes are gone, then the line', async () => {
    const file = await made();
    const before = await objectCount(garage, w.day.clinic.clinicId);
    expect(before).toBeGreaterThan(0);
    await ranAt(23);
    expect((await opened(file.id)).statusCode).toBe(200);
    await ranAt(25.1);
    expect(await objectCount(garage, w.day.clinic.clinicId)).toBeLessThan(before);
    const rows = await db().select().from(reportFile).where(eq(reportFile.id, file.id));
    expect(rows).toMatchObject([{ state: 'expired', fileId: null }]);
    expect((await mine()).find((f) => f.id === file.id)).toMatchObject({ state: 'expired' });
    expect(refused(await linkTo(file.id))).toMatchObject({ status: 410, code: 'expired' });
    await ranAt(49);
    expect(await db().select().from(reportFile).where(eq(reportFile.id, file.id))).toEqual([]);
  });
});
