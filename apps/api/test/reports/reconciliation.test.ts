// The property behind «الإيراد والتحصيل» (spec A-12 criteria 5, 9, 10; slice A-12-02): whatever a
// desk does (a fixed seed: invoices of two doctors with discounts, mixed tenders, change, rounding
// or credit, deposits on drafts, credit used, refunds), money received is what it became, to the
// unit, in each reporting currency; a figure is the sum of its groups, of its days and of its rows.
// The documents are spread over last month in the order they were made, under rates that move.
import { type Invoice, PaymentResult } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { shiftMonth } from '../../src/modules/reports/periods.ts';
import { depositOf, refundOf } from '../billing/credit-support.ts';
import { issueOf, openOf, parsed, putOf, readOf, voidOf } from '../billing/invoices-support.ts';
import {
  issued,
  issuedFor,
  openSession,
  type PaymentWorld,
  paymentWorld,
  payOf,
  receiptsOf,
  setKey,
} from '../billing/payments-support.ts';
import { DAY } from '../queue/support.ts';
import { randomOf } from './random.ts';
import {
  type Asked,
  allRows,
  cellText,
  figure,
  issuedOn,
  rateFrom,
  receivedOn,
  reportOf,
  sumOf,
} from './reports-support.ts';

const STEPS = 90;
const LAST = shiftMonth(DAY.slice(0, 7), -1);
const random = randomOf(12_02);

let w: PaymentWorld;
let who: Asked;
/** The documents in the order they were made. */
const made: { doc: 'invoice' | 'receipt'; id: string; voided?: boolean }[] = [];
const tally: Record<string, number> = {};

interface Chart {
  patientId: string;
  invoices: string[];
}
const charts: Chart[] = [];

const someLines = () =>
  [w.services.visit, w.services.implant, w.services.cleaning]
    .filter((_, i) => i === 0 || random.below(2) === 0)
    .map((serviceId) => ({ serviceId, quantity: random.between(1, 3) }));

const someTenders = () => {
  const of = {
    SYP: () => random.between(1, 900) * 1000,
    TRY: () => random.between(1, 500) * 100,
    USD: () => random.between(1, 200) * 100,
  };
  const chosen = (['SYP', 'TRY', 'USD'] as const).filter(() => random.below(2) === 0);
  return (chosen.length > 0 ? chosen : (['USD'] as const)).map((currency) => ({
    currency,
    amount: String(of[currency]()),
  }));
};

/** Keeps what was written; a refusal is fine as long as it is a rule's, not a failure. */
function kept(step: string, res: { statusCode: number; body: string }): boolean {
  if (res.statusCode >= 500) throw new Error(`${step}: ${res.body}`);
  if (res.statusCode === 201) tally[step] = (tally[step] ?? 0) + 1;
  return res.statusCode === 201;
}

const receiptIn = (body: string): string =>
  (JSON.parse(body) as { receipt: { id: string } }).receipt.id;

async function invoiceFor(chart: Chart): Promise<void> {
  const inv = await issuedFor(w, chart.patientId, someLines(), {
    doctor: random.below(2) === 0 ? w.doctor : w.otherDoctor,
    ...(random.below(3) === 0
      ? { discount: { kind: 'percent' as const, value: String(random.between(1, 9)) } }
      : {}),
  });
  chart.invoices.push(inv.id);
  made.push({ doc: 'invoice', id: inv.id });
}

async function payment(chart: Chart): Promise<void> {
  const open: Invoice[] = [];
  for (const id of chart.invoices) {
    const inv = parsed(await readOf(w, id));
    if (inv.state === 'issued' || inv.state === 'partly_paid') open.push(inv);
  }
  if (open.length === 0) return invoiceFor(chart);
  const invoiceIds = open.slice(0, random.between(1, open.length)).map((i) => i.id);
  const res =
    random.below(5) === 0
      ? await depositOf(w, {
          kind: 'payment',
          invoiceIds,
          useCredit: String(random.between(1, 2000)),
          tenders: random.below(2) === 0 ? [] : someTenders(),
          changeCurrencies: ['USD', 'SYP'],
          residue: random.pick(['rounding', 'credit'] as const),
        })
      : await payOf(w, {
          invoiceIds,
          tenders: someTenders(),
          changeCurrencies: random.pick([['SYP'], ['USD', 'SYP'], ['TRY'], []]),
          residue: random.pick(['rounding', 'credit'] as const),
        });
  if (kept('payment', res)) {
    made.push({ doc: 'receipt', id: PaymentResult.parse(res.json()).receipt.id });
  }
}

/** A deposit on a draft, issued at once or later at the end of the run, or never. */
async function draftDeposit(chart: Chart): Promise<void> {
  const opened = parsed(
    await openOf(w, { patientId: chart.patientId, doctorMemberId: w.doctor.membershipId }),
    201,
  );
  const draft = parsed(await putOf(w, opened, { lines: someLines() }));
  const res = await depositOf(w, { invoiceIds: [draft.id], tenders: someTenders() });
  if (!kept('deposit', res)) return;
  made.push({ doc: 'receipt', id: receiptIn(res.body) });
  if (random.below(4) === 0) {
    const back = await refundOf(w, {
      invoiceId: draft.id,
      lines: [{ currency: 'USD', amount: String(random.between(1, 3) * 100) }],
    });
    if (kept('deposit back', back)) made.push({ doc: 'receipt', id: receiptIn(back.body) });
  }
  if (random.below(4) === 0) return;
  parsed(await issueOf(w, parsed(await readOf(w, draft.id))));
  chart.invoices.push(draft.id);
  made.push({ doc: 'invoice', id: draft.id });
}

async function creditMoves(chart: Chart): Promise<void> {
  const res =
    random.below(2) === 0
      ? await depositOf(w, { patientId: chart.patientId, tenders: someTenders() })
      : await refundOf(w, {
          patientId: chart.patientId,
          lines: [{ currency: 'USD', amount: String(random.between(1, 5) * 100) }],
        });
  if (kept('credit', res)) made.push({ doc: 'receipt', id: receiptIn(res.body) });
}

async function refund(chart: Chart): Promise<void> {
  const id = chart.invoices.at(-1);
  if (!id) return;
  const to = random.pick(['cash', 'credit'] as const);
  const res = await refundOf(w, {
    invoiceId: id,
    to,
    lines: [{ currency: random.pick(['USD', 'SYP']), amount: String(random.between(1, 9) * 1000) }],
  });
  if (kept(`refund to ${to}`, res)) made.push({ doc: 'receipt', id: receiptIn(res.body) });
}

async function voiding(chart: Chart): Promise<void> {
  const inv = await issuedFor(w, chart.patientId, someLines());
  if ((await voidOf(w, inv, {})).statusCode !== 200) throw new Error('not voided');
  made.push({ doc: 'invoice', id: inv.id, voided: true });
}

beforeAll(async () => {
  w = await paymentWorld(2027_12_02);
  who = { app: w.day.world.app, cookie: w.owner };
  await setKey(w, w.accountant, 'billing.refund', true);
  await openSession(w, w.accountant);
  for (const time of ['09:00', '09:10', '09:20', '09:30']) {
    const { patientId, invoice } = await issued(w, time, someLines());
    charts.push({ patientId, invoices: [invoice.id] });
    made.push({ doc: 'invoice', id: invoice.id });
  }
  for (let step = 0; step < STEPS; step += 1) {
    const chart = random.pick(charts);
    await random.pick([
      invoiceFor,
      payment,
      payment,
      payment,
      draftDeposit,
      creditMoves,
      refund,
      refund,
      voiding,
    ])(chart);
  }
  const { clinicId } = w.day.clinic;
  for (const day of ['01', '06', '11', '17', '24']) {
    await rateFrom(clinicId, 'SYP', `${String(random.between(90, 160))}.37`, `${LAST}-${day}`);
    await rateFrom(clinicId, 'TRY', `${String(random.between(30, 45))}.5`, `${LAST}-${day}`);
  }
  const minutes = (27 * 24 * 60) / made.length;
  for (const [i, { doc, id, voided }] of made.entries()) {
    const minute = Math.floor(i * minutes);
    const date = `${LAST}-${String(1 + Math.floor(minute / 1440)).padStart(2, '0')}`;
    const inDay = minute % 1440;
    const two = (n: number) => String(n).padStart(2, '0');
    const time = `${two(Math.floor(inDay / 60))}:${two(inDay % 60)}`;
    if (doc === 'receipt') await receivedOn(id, date, time);
    else await issuedOn(id, date, time, voided ? `${LAST}-28` : undefined);
  }
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const KINDS = ['issued', 'collected', 'discounts', 'voided'] as const;
const minor = (cell: Parameters<typeof cellText>[0]) => BigInt(cellText(cell) || '0');

describe.each(['USD', 'SYP', 'TRY'])('random receipts reported in %s', (currency) => {
  const query = { period: 'last_month', currency };

  it('received is what it became, to the unit', async () => {
    // The run made every kind of receipt.
    expect(Object.keys(tally).sort()).toEqual([
      'credit',
      'deposit',
      'deposit back',
      'payment',
      'refund to cash',
      'refund to credit',
    ]);
    const { reconciliation, unconverted } = await reportOf(who, 'revenue', query);
    expect(reconciliation).toMatchObject({ difference: { minor: '0' }, ok: true });
    expect(unconverted).toEqual([]);
    expect(BigInt(reconciliation?.received.minor ?? '0')).not.toBe(0n);
    if (currency !== 'USD') return;
    // The rounding is what the receipts themselves wrote (with a refund's exchange difference), not
    // where a difference hides: beside it only a cent at most for each deposit whose excess became
    // credit when its draft was issued.
    const receipts = await receiptsOf(w.day.clinic.clinicId);
    const own = (r: (typeof receipts)[number]) =>
      (r.roundingBaseMinor ?? 0n) + (r.exchangeBaseMinor ?? 0n);
    const stored = receipts.reduce((n, r) => n + own(r), 0n);
    const beside = BigInt(reconciliation?.rounding.minor ?? '0') - stored;
    const deposits = receipts.filter((r) => r.kind === 'deposit').length;
    expect(Math.abs(Number(beside))).toBeLessThanOrEqual(deposits);
  });

  it('every figure is the sum of its groups, its days and its rows', async () => {
    const whole = await reportOf(who, 'revenue', query);
    for (const groupBy of ['doctor', 'service', 'branch', 'day']) {
      const r = await reportOf(who, 'revenue', { ...query, groupBy });
      for (const kind of KINDS) {
        const i = r.columns.findIndex((c) => c.key === kind);
        const sum = r.groups.reduce((n, g) => n + minor(g.values[i]), 0n);
        expect([groupBy, kind, sum]).toEqual([groupBy, kind, minor(figure(whole, kind).value)]);
      }
    }
    whole.seriesKeys.forEach((kind, i) => {
      const sum = whole.series.reduce((n, p) => n + minor(p.values[i]), 0n);
      expect([kind, sum]).toEqual([kind, minor(figure(whole, kind).value)]);
    });
    for (const kind of [...KINDS, 'received']) {
      const rows = await allRows(who, 'revenue', { ...query, rowsKey: kind });
      expect([kind, sumOf(rows, 'amount')]).toEqual([kind, minor(figure(whole, kind).value)]);
      expect(minor(rows.total)).toBe(sumOf(rows, 'amount'));
      expect(rows.count).toBe(rows.items.length);
      expect(new Set(rows.items.map((r) => r.id)).size).toBe(rows.items.length);
    }
    const group = whole.groups[0];
    const rows = await allRows(who, 'revenue', { ...query, rowsKey: `issued:${group?.key ?? ''}` });
    expect(sumOf(rows, 'amount')).toBe(minor(group?.values[0]));
  });
});
