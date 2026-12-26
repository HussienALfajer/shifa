// Slice A-06-13 checkpoint 1 (spec A-06 criteria 27, 48; OD-225; drawings `A06Rates` «فاتورة
// جديدة» and offline, `A06Invoice` offline, `A06Pay` offline, `A06SheetReceipt` offline): when the
// internet drops on the reception device, «الحسابات» works from the store. «فاتورة جديدة» opens a
// draft for a patient of today with the visit's doctor and the type's service first; issued here
// it is «فاتورة مؤقتة 12» (an `issue_invoice` with the stored prices and the rates seen); paid here
// at the last synced rates it is «إيصال مؤقت 7» (a `pay` naming the issue command, the held
// session, what was due and the rates with their values), printed «دون اتصال · سعر آخر مزامنة
// 09:05». An invoice the store holds is paid the same way, behind nothing on the server.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, openStore, pendingCommands } from '../src/offline/store.ts';
import { person } from './a03-support.ts';
import { chooseOption } from './a04-book-support.tsx';
import { invoice } from './a06-invoice-support.ts';
import {
  at,
  BILLING,
  buttonNamed,
  closePage,
  DOCTOR,
  hasButton,
  ID,
  must,
  openPage,
  PATIENT_A,
  SYP_RATE,
  TRY_RATE,
} from './a06-support.ts';
import {
  APPOINTMENT_A,
  atFixtureTime,
  type CashBench,
  CONSULT,
  cashBench,
  DOCTOR_ID,
  INVOICE_ID,
  KEY,
  offlineBilling,
  offlineSnapshot,
  PATIENT_ID,
  SESSION_ID,
  until,
} from './a06o-support.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

const printed: string[] = [];
const restore: (() => void)[] = [];

/** `print` on the print page's iframe: what it printed is kept as text. */
function stubPrint() {
  const proto = HTMLIFrameElement.prototype;
  const before = must(Object.getOwnPropertyDescriptor(proto, 'contentWindow'));
  Object.defineProperty(proto, 'contentWindow', {
    configurable: true,
    get(this: HTMLIFrameElement) {
      const win = before.get?.call(this) as Window | null;
      if (win) {
        Object.defineProperty(win, 'print', {
          value: () => {
            printed.push(win.document.body.textContent);
          },
          configurable: true,
        });
      }
      return win;
    },
  });
  restore.push(() => {
    Object.defineProperty(proto, 'contentWindow', before);
  });
}

beforeEach(() => {
  atFixtureTime();
  stubPrint();
});

afterEach(async () => {
  for (const undo of restore.splice(0)) undo();
  printed.length = 0;
  await closePage();
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
  await deleteStore(KEY);
  vi.useRealTimers();
});

/** «الحسابات» opened online (the device takes today), then the internet drops. */
async function offlineHome(snapshot = offlineSnapshot()): Promise<CashBench> {
  const bench = cashBench();
  bench.api.answers['/api/offline/snapshot'] = () => json(200, snapshot);
  await openPage(bench.api, BILLING);
  await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the snapshot');
  await flush(150);
  bench.net.cut = true;
  window.dispatchEvent(new Event('offline'));
  await until(() => document.querySelector('[data-device-billing="true"]') !== null, 'offline');
  await flush(100);
  return bench;
}

async function queued() {
  const db = await openStore(KEY);
  const list = await pendingCommands(db);
  db.close();
  return list.map((e) => e.command);
}

const home = () => must(document.querySelector<HTMLElement>('[data-device-billing="true"]'));
const newInvoice = () => must(document.querySelector<HTMLElement>('[data-testid="new-invoice"]'));
const drawer = () => must(document.querySelector<HTMLElement>('[data-testid="invoice-drawer"]'));
const payDialog = () => must(document.querySelector<HTMLElement>('[data-testid="pay-dialog"]'));

const pickPatient = (name: string) =>
  pickIn(must(newInvoice().querySelector<HTMLInputElement>('[role="combobox"]')), name);

async function pickIn(input: HTMLInputElement, name: string) {
  input.focus();
  await type(input, name.split(' ')[0] ?? name);
  await flush(50);
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
    o.textContent.includes(name),
  );
  await click(must(found, name));
  await flush(50);
}

const OTHER_DOCTOR = { memberId: ID(35), name: `د. ${person('female').display}` };
const twoDoctors = (extra: Parameters<typeof offlineSnapshot>[0] = {}) =>
  offlineSnapshot({ doctors: [{ memberId: DOCTOR_ID, name: DOCTOR }, OTHER_DOCTOR], ...extra });

/** With the visit's doctor, unless another is chosen. */
async function openNewInvoice(doctor?: string) {
  await click(buttonNamed(home(), 'فاتورة جديدة'));
  await flush(50);
  await pickPatient(PATIENT_A);
  if (doctor !== undefined) await chooseOption(newInvoice(), 'الطبيب', doctor);
  await click(buttonNamed(newInvoice(), 'فتح الفاتورة'));
  await flush(100);
}

async function paySyp(amount: string) {
  const row = must(
    payDialog().querySelector<HTMLElement>(
      '[data-slot="tender"][data-currency="SYP"]:not([data-non-cash])',
    ),
  );
  await type(must(row.querySelector<HTMLInputElement>('input')), amount);
  await flush(50);
  await click(buttonNamed(payDialog(), 'قبض وطباعة الإيصال'));
  await until(() => document.querySelector('[data-testid="pay-saved"]') !== null, 'saved');
  await flush(100);
}

describe('«الحسابات» on the device offline', () => {
  it('shows the rates as last synced and today’s unpaid invoices from the store', async () => {
    await offlineHome();
    const text = home().textContent;
    expect(text).toContain('دون اتصال · آخر مزامنة 10:28');
    expect(text).toContain('يعمل البيع دون اتصال بآخر سعر وصل لهذا الجهاز:');
    // The store's invoice, not the server's list (which no longer answers).
    expect(text).toContain('2026-000184');
    expect(text).not.toContain('2026-000181');
  });

  it('opens «فاتورة جديدة» for a patient of today with the visit’s doctor, saying it is offline', async () => {
    await offlineHome();
    await click(buttonNamed(home(), 'فاتورة جديدة'));
    await flush(50);
    expect(newInvoice().textContent).toContain('دون اتصال:');
    expect(newInvoice().textContent).toContain('تُصدر الفاتورة على هذا الجهاز برقم مؤقت');
    await pickPatient(PATIENT_A);
    await click(buttonNamed(newInvoice(), 'فتح الفاتورة'));
    await flush(100);
    // The type's service first, at the stored price.
    expect(drawer().textContent).toContain('فاتورة جديدة');
    expect(drawer().textContent).toContain('معاينة');
    expect(drawer().textContent).toContain('1,500.00');
  });
});

describe('an offline sale', () => {
  it('issues a provisional invoice: an `issue_invoice` with the stored prices and the rates seen', async () => {
    await offlineHome();
    await openNewInvoice();
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await until(() => drawer().textContent.includes('فاتورة مؤقتة 12'), 'the provisional invoice');
    expect(drawer().textContent).toContain('رقم مؤقت');
    expect(drawer().textContent).toContain('صدرت على هذا الجهاز دون اتصال:');
    const [issue] = await queued();
    expect(issue?.type).toBe('issue_invoice');
    expect(issue?.payload).toMatchObject({
      patientRef: PATIENT_ID,
      doctorMemberId: DOCTOR_ID,
      currency: 'SYP',
      provisionalNumber: 12,
      lines: [{ serviceId: CONSULT, quantity: 1, unitPrice: '150000' }],
    });
    expect(issue?.payload.ratesSeen).toContainEqual({
      rateId: SYP_RATE.id,
      receive: SYP_RATE.receive,
      give: SYP_RATE.give,
    });
    expect(issue?.payload.ratesSeen).toContainEqual({
      rateId: TRY_RATE.id,
      receive: TRY_RATE.receive,
      give: TRY_RATE.give,
    });
  });

  it('opens the invoice the server already issued for the visit, not a second', async () => {
    const issued = invoice({ appointmentId: APPOINTMENT_A });
    await offlineHome(offlineSnapshot({ billing: offlineBilling({ openInvoices: [issued] }) }));
    await openNewInvoice();
    expect(drawer().textContent).toContain('فاتورة 2026-000184');
    expect(drawer().textContent).toContain('لهذا الموعد فاتورة صادرة');
    expect(hasButton(drawer(), 'إصدار دون دفع')).toBe(false);
  });

  it('opens the invoice issued here for the visit, not a second', async () => {
    await offlineHome();
    await openNewInvoice();
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await until(() => drawer().textContent.includes('فاتورة مؤقتة 12'), 'the provisional invoice');
    // Just issued here: nothing to explain.
    expect(drawer().textContent).not.toContain('لهذا الموعد فاتورة صادرة');
    await click(buttonNamed(drawer(), 'إغلاق'));
    await until(() => document.querySelector('[data-testid="invoice-drawer"]') === null, 'closed');
    await openNewInvoice();
    expect(drawer().textContent).toContain('فاتورة مؤقتة 12');
    expect(await queued()).toHaveLength(1);
  });

  it('for another doctor, takes no visit of the patient’s along: theirs is not that doctor’s', async () => {
    await offlineHome(twoDoctors());
    await openNewInvoice(OTHER_DOCTOR.name);
    // Nor the visit's type, whose service would be the first line.
    expect(drawer().textContent).toContain('لا خدمات بعد');
    await pickIn(field(drawer(), 'أضف خدمة'), 'تصوير شعاعي');
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await until(() => drawer().textContent.includes('فاتورة مؤقتة 12'), 'the provisional invoice');
    const [issue] = await queued();
    expect(issue?.payload).toMatchObject({
      doctorMemberId: OTHER_DOCTOR.memberId,
      appointmentId: null,
    });
    // The visit itself is still to be charged.
    await click(buttonNamed(drawer(), 'إغلاق'));
    await until(() => document.querySelector('[data-testid="invoice-drawer"]') === null, 'closed');
    await openNewInvoice();
    expect(drawer().textContent).toContain('فاتورة جديدة');
    expect(drawer().textContent).not.toContain('لهذا الموعد فاتورة صادرة');
  });

  it('with two visits in a day, charges the one of the chosen doctor, once', async () => {
    const issued = invoice({ appointmentId: APPOINTMENT_A });
    const visits = offlineSnapshot().appointments;
    const later = {
      ...must(visits[0]),
      id: ID(59),
      memberId: OTHER_DOCTOR.memberId,
      startsAt: at('11:00'),
      endsAt: at('11:15'),
    };
    await offlineHome(
      twoDoctors({
        appointments: [...visits, later],
        billing: offlineBilling({ openInvoices: [issued] }),
      }),
    );
    await openNewInvoice(DOCTOR);
    expect(drawer().textContent).toContain('فاتورة 2026-000184');
    expect(drawer().textContent).toContain('لهذا الموعد فاتورة صادرة');
    await click(buttonNamed(drawer(), 'إغلاق'));
    await until(() => document.querySelector('[data-testid="invoice-drawer"]') === null, 'closed');
    // The later visit, the other doctor's, is offered first and has none yet.
    await openNewInvoice();
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await until(() => drawer().textContent.includes('فاتورة مؤقتة 12'), 'the provisional invoice');
    const [issue] = await queued();
    expect(issue?.payload).toMatchObject({
      doctorMemberId: OTHER_DOCTOR.memberId,
      appointmentId: later.id,
    });
  });

  it('refuses a discount above the invoice, says so, and keeps the draft as it was', async () => {
    await offlineHome();
    await openNewInvoice();
    await click(buttonNamed(drawer(), 'إضافة خصم'));
    await type(field(drawer(), 'الخصم'), '1600');
    await click(buttonNamed(drawer(), 'تطبيق'));
    await flush(50);
    expect(field(drawer(), 'الخصم').getAttribute('aria-invalid')).toBe('true');
    expect(drawer().textContent).toContain('الخصم أكبر من مجموع الفاتورة. المطلوب مبلغ أقل.');
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await until(() => drawer().textContent.includes('فاتورة مؤقتة 12'), 'the provisional invoice');
    const [issue] = await queued();
    expect(issue?.payload).not.toHaveProperty('discount');
  });

  it('takes the payment at the last synced rates and prints «إيصال مؤقت 7» «دون اتصال»', async () => {
    await offlineHome();
    await openNewInvoice();
    await click(buttonNamed(drawer(), 'إصدار ودفع'));
    await until(() => document.querySelector('[data-testid="pay-dialog"]') !== null, 'the dialog');
    await flush(50);
    expect(payDialog().textContent).toContain('يُحفظ على هذا الجهاز:');
    expect(document.body.textContent).toContain('دون اتصال · أسعار 09:05');
    await paySyp('1500');
    const [issue, pay] = await queued();
    expect(pay?.type).toBe('pay');
    expect(pay?.payload).toMatchObject({
      invoiceRefs: [issue?.commandId],
      sessionId: SESSION_ID,
      tenders: [{ currency: 'SYP', amount: '150000' }],
      dueSeen: '150000',
      provisionalNumber: 7,
    });
    expect(pay?.payload.ratesSeen).toContainEqual({
      rateId: SYP_RATE.id,
      receive: SYP_RATE.receive,
      give: SYP_RATE.give,
    });
    const saved = must(document.querySelector<HTMLElement>('[data-testid="pay-saved"]'));
    expect(saved.textContent).toContain('إيصال مؤقت 7');
    await until(() => printed.length > 0, 'the print');
    expect(printed[0]).toContain('إيصال مؤقت');
    expect(printed[0]).toContain('دون اتصال');
    expect(printed[0]).toContain('09:05');
  });

  it('pays an invoice the store holds, gives the change at the synced rate, and lists it paid', async () => {
    await offlineHome();
    const row = must(
      [...home().querySelectorAll<HTMLTableRowElement>('tbody tr')].find((tr) =>
        tr.textContent.includes('2026-000184'),
      ),
    );
    await click(must(row.querySelector('button')));
    await until(() => document.querySelector('[data-testid="pay-dialog"]') !== null, 'the dialog');
    await paySyp('2300');
    const [pay] = await queued();
    expect(pay?.payload).toMatchObject({
      invoiceRefs: [INVOICE_ID],
      dueSeen: '222625',
      tenders: [{ currency: 'SYP', amount: '230000' }],
      changeCurrencies: ['SYP'],
    });
    // 2,300 on 2,226.25: the change in pounds at the synced rate, on «إيصال مؤقت 7».
    const saved = must(document.querySelector<HTMLElement>('[data-testid="pay-saved"]'));
    expect(saved.querySelector('[data-slot="pay-saved-change"]')?.textContent).toContain('ل.س');
    expect(saved.textContent).toContain('إيصال مؤقت 7');
    await click(buttonNamed(saved, 'تم'));
    await flush(100);
    expect(home().textContent).not.toContain('2026-000184');
  });

  it('sends nothing to the server while offline', async () => {
    const bench = await offlineHome();
    await openNewInvoice();
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await until(() => drawer().textContent.includes('فاتورة مؤقتة 12'), 'the provisional invoice');
    expect(bench.lost['/api/billing/invoices']).toBeUndefined();
  });
});
