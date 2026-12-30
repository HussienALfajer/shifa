// Spec B-02b criteria 5, 8, 11 (slice B-02-08): what a row of «حسابات تحتاج مراجعة» may be charged as is
// counted as the charge counts it, a reduction gives back only the excess that was shown, and a line
// names its teeth.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditOf } from '../billing/credit-support.ts';
import { issueOf, parsed, visitOf } from '../billing/invoices-support.ts';
import { add, dentalAudit } from '../clinical/teeth-support.ts';
import { snapshot } from '../offline/support.ts';
import { activeMember } from '../team/support.ts';
import {
  accountNow,
  agreed,
  agreedOne,
  atWork,
  bridgeOf,
  type ChargeWorld,
  chargeWorld,
  ended,
  endRaw,
  invoiceNow,
  linesOf,
  onlyInvoice,
  payIn,
  planOfWork,
  previewStop,
  pricesNow,
  pricesRaw,
  reviewsFor,
  scheduleOf,
  stopCharged,
} from './charge-support.ts';
import { refusal } from './support.ts';

let w: ChargeWorld;
beforeAll(async () => {
  w = await chargeWorld(2030_04_09);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const syp = (minor: string) => ({ currency: 'SYP', minor });
const ROOT = ['root_canal', 36, 'root_molar'] as const;

/** A bridge of three units, of a material the clinic has no price for. */
async function bridge() {
  const { patientId } = await planOfWork(w, [ROOT]);
  const work = await atWork(w, patientId, w.dentist);
  await work.send(add('missing', 15, 0).sent);
  const { sent } = await bridgeOf(
    work,
    [
      [14, 'abutment'],
      [15, 'pontic'],
      [16, 'abutment'],
    ],
    { detail: 'metal', status: 'done_here' },
  );
  await work.charged(sent);
  const [row] = await reviewsFor(w, patientId);
  if (!row) throw new Error('nothing to review');
  return { patientId, row };
}
/** Work taken back once its invoice was issued, `paid` of it paid. */
async function takenBack(paid: string) {
  const { patientId, records } = await planOfWork(w, [ROOT]);
  const work = await atWork(w, patientId, w.dentist);
  await work.done(records[0] ?? '', 36);
  const inv = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
  await payIn(w, inv.id, 'SYP', paid);
  await work.undo(records[0] ?? '', 36);
  const [row] = await reviewsFor(w, patientId);
  if (!row) throw new Error('nothing to review');
  return { inv, row };
}

describe('what a row may be charged as', () => {
  it('is counted by the unit of each treatment, as the charge is', async () => {
    const { row } = await bridge();
    expect(row).toMatchObject({ cause: 'no_price', treatment: { count: 3 } });
    const items = await pricesNow(w, row.id, w.desk.cookie);
    const of = (id: string) => items.find((i) => i.serviceId === id);
    expect(of(w.bridge)).toMatchObject({ count: 3, amount: { currency: 'USD', minor: '30000' } });
    expect(of(w.service.scaling)).toMatchObject({ count: 1, amount: syp('50000') });
    const body = { how: 'charge', serviceId: w.service.scaling, price: '50000', currency: 'SYP' };
    const { invoice } = await ended(w, row.id, body);
    expect(linesOf(invoice ?? undefined)).toEqual([[w.service.scaling, 1, '50000', 'chair']]);
    expect(refusal(await pricesRaw(w, row.id))).toEqual([409, 'ended']);
  });

  it('is of who charges in its branch, and is written in the read log', async () => {
    const { patientId, row } = await bridge();
    const cookie = (await w.member('accountant')).cookie;
    await pricesNow(w, row.id, cookie);
    await pricesNow(w, row.id, cookie);
    const views = (await auditOf(w.clinic.clinicId, 'dental.chart_viewed')).filter(
      (v) => v.targetId === patientId && (v.data as { part?: string }).part === 'reviews',
    );
    // The accountant of the clinic read the list to find the row.
    expect(views).toHaveLength(2);
    const branchId = w.money.second;
    const there = await activeMember(w.world, w.clinic, [{ role: 'accountant', branchId }]);
    expect((await pricesRaw(w, row.id, there.cookie)).statusCode).toBe(404);
    expect((await pricesRaw(w, row.id, w.other.cookie)).statusCode).toBe(404);
    const assistant = await w.member('assistant');
    expect(refusal(await pricesRaw(w, row.id, assistant.cookie))).toEqual([403, 'forbidden']);
  });

  it('is nothing for a line that is not done', async () => {
    const { row } = await takenBack('1000');
    expect(refusal(await pricesRaw(w, row.id))).toEqual([403, 'forbidden']);
  });
});

it('a payment that came after the excess was shown stops the reduction', async () => {
  const { inv, row } = await takenBack('100000');
  await payIn(w, inv.id, 'SYP', '50000');
  const body = { how: 'reduce', reason: 'لم يُنجز', excessAs: 'credit' };
  const late = await endRaw(w, row.id, { ...body, excess: '100000' });
  expect(refusal(late)).toEqual([409, 'stale']);
  expect((await invoiceNow(w, inv.id)).reductions).toEqual([]);
  const { reduction } = await ended(w, row.id, { ...body, excess: '150000' });
  expect(reduction?.excess).toMatchObject({ as: 'credit', amount: syp('150000') });
});

it('units that changed since the row was read stop its end', async () => {
  const { row } = await takenBack('1000');
  const body = { how: 'reduce', reason: 'لم يُنجز', excessAs: 'credit', excess: '1000' };
  expect(refusal(await endRaw(w, row.id, { ...body, units: 2 }))).toEqual([409, 'stale']);
  const { reduction } = await ended(w, row.id, { ...body, units: 1 });
  expect(reduction?.total).toEqual(syp('300000'));
});

it('an agreement that was reduced to nothing stays among the invoices of the plan', async () => {
  const { plan, itemId, inv } = await agreedOne(w, ROOT, { currency: 'SYP', total: '300000' });
  await payIn(w, inv.id, 'SYP', '100000');
  await stopCharged(w, plan.id, await previewStop(w, plan.id, [itemId]), {
    ...{ itemIds: [itemId], excessAs: 'credit' },
  });
  const account = await accountNow(w, plan.id);
  expect(account.invoices).toMatchObject([
    { id: inv.id, kind: 'agreement', total: syp('300000'), due: syp('0'), balance: syp('0') },
  ]);
  expect(BigInt(account.patientCredit.minor) > 0n).toBe(true);
});

it('who opens an invoice that names teeth is written, once a day', async () => {
  const { patientId, records } = await planOfWork(w, [ROOT]);
  const work = await atWork(w, patientId, w.dentist);
  await work.done(records[0] ?? '', 36);
  const { id } = await onlyInvoice(w, work.visitId);
  await invoiceNow(w, id);
  await invoiceNow(w, id);
  const seen = (await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed')).filter(
    (r) => (r.data as { invoiceId?: string }).invoiceId === id,
  );
  expect(seen).toMatchObject([{ targetId: patientId, data: { part: 'invoice' } }]);
});

it('a reception device keeps today’s invoices without their teeth', async () => {
  const { patientId } = await visitOf(w.money, '09:00');
  const { records } = await planOfWork(w, [ROOT], { patientId });
  const work = await atWork(w, patientId, w.dentist);
  await work.done(records[0] ?? '', 36);
  const inv = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
  expect(inv.lines.map((l) => l.teeth)).toEqual([[36]]);
  const { billing } = await snapshot(w.money.day, w.money.desk.cookie);
  const kept = billing?.openInvoices.find((i) => i.id === inv.id);
  expect(kept?.lines.map((l) => [l.serviceId, l.teeth])).toEqual([[inv.lines[0]?.serviceId, []]]);
});

it('nor why a treatment was stopped, which may be said of the patient', async () => {
  const { patientId } = await visitOf(w.money, '10:00');
  const { plan } = await planOfWork(w, [ROOT, ['extracted', 38, 'extraction']], { patientId });
  const [root = '', out = ''] = plan.items.map((i) => i.id);
  const [inv] = await agreed(w, plan, [root, out], [scheduleOf('SYP', '380000')]);
  const reason = 'لا يحتمل التخدير';
  await stopCharged(w, plan.id, await previewStop(w, plan.id, [out]), { itemIds: [out], reason });
  expect((await invoiceNow(w, inv?.id ?? '')).reductions).toMatchObject([{ reason }]);
  const read = await snapshot(w.money.day, w.money.desk.cookie);
  const kept = read.billing?.openInvoices.find((i) => i.id === inv?.id);
  expect(kept?.reductions).toMatchObject([{ number: 1, reason: '', total: syp('80000') }]);
  expect(JSON.stringify(read)).not.toContain(reason);
});

it('a line names the teeth of its work, and of an agreement those of its treatment', async () => {
  const { inv } = await takenBack('1000');
  expect((await invoiceNow(w, inv.id)).lines.map((l) => l.teeth)).toEqual([[36]]);
  const agreed = await agreedOne(w, ROOT, { currency: 'SYP', total: '300000' });
  expect(agreed.inv.lines.map((l) => l.teeth)).toEqual([[36]]);
});
