// Spec B-02b criteria 5, 8, 11 (slice B-02-08): what a row of «حسابات تحتاج مراجعة» may be charged as is
// counted as the charge counts it, a reduction gives back only the excess that was shown, and a line
// names its teeth.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditOf } from '../billing/credit-support.ts';
import { issueOf, parsed } from '../billing/invoices-support.ts';
import { add } from '../clinical/teeth-support.ts';
import { activeMember } from '../team/support.ts';
import {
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
  pricesNow,
  pricesRaw,
  reviewsFor,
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

it('a line names the teeth of its work, and of an agreement those of its treatment', async () => {
  const { inv } = await takenBack('1000');
  expect((await invoiceNow(w, inv.id)).lines.map((l) => l.teeth)).toEqual([[36]]);
  const agreed = await agreedOne(w, ROOT, { currency: 'SYP', total: '300000' });
  expect(agreed.inv.lines.map((l) => l.teeth)).toEqual([[36]]);
});
