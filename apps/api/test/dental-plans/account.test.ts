// Spec B-02b criteria 13, 16 (slice B-02-07): what a plan has agreed, done, charged, paid, left and paid
// ahead in each currency, worked by hand, and an installment past its day on the patient's header.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { shiftPlanBack } from '../billing/credit-support.ts';
import { issueOf, parsed } from '../billing/invoices-support.ts';
import { alerts, alertsOf } from '../clinical/history-support.ts';
import { dentalAudit, dentalPack } from '../clinical/teeth-support.ts';
import { DAY } from '../queue/support.ts';
import {
  accountNow,
  accountRaw,
  agreed,
  agreedOne,
  atWork,
  type ChargeWorld,
  chargeWorld,
  onlyInvoice,
  payIn,
  planOfWork,
  scheduleOf,
} from './charge-support.ts';
import { made, refusal } from './support.ts';

let w: ChargeWorld;
beforeAll(async () => {
  w = await chargeWorld(2030_04_04);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});
const usd = (minor: string) => ({ currency: 'USD', minor });
const syp = (minor: string) => ({ currency: 'SYP', minor });

describe('the account of a plan (criterion 16)', () => {
  it('says each currency apart: done at the visit, agreed ahead, and what is left', async () => {
    const { plan, patientId, records } = await planOfWork(w, [
      ['root_canal', 36, 'root_molar'],
      ['extracted', 38, 'extraction'],
      ['crown', 16, 'crown_zirconia'],
      ['crown', 26, 'crown_metal'],
    ]);
    const [, , crown = '', metal = ''] = plan.items.map((i) => i.id);
    // Both crowns, 210.00 USD, 60.00 of it paid; the first is done.
    const [agreement] = await agreed(w, plan, [crown, metal], [scheduleOf('USD', '21000', '6000')]);
    await payIn(w, agreement?.id ?? '', 'USD', '17000');
    // The next invoice is a later one: the clock stands still by itself.
    w.clock.advanceBy(1000);
    // The root canal is done and issued, 1,000.00 SYP of its 3,000.00 paid.
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    await work.done(records[2] ?? '', 16);
    const visit = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
    await payIn(w, visit.id, 'SYP', '100000');
    // The extraction is done and on a draft.
    await work.done(records[1] ?? '', 38);

    const account = await accountNow(w, plan.id);
    expect(account.parts).toEqual([
      {
        ...{ currency: 'SYP', agreed: syp('380000'), done: syp('380000') },
        ...{ invoiced: syp('300000'), paid: syp('100000'), left: syp('200000') },
        ...{ prepaid: syp('0'), overdue: null },
      },
      {
        // 150.00 went to the first crown and 20.00 to the second, which is not done.
        ...{ currency: 'USD', agreed: usd('21000'), done: usd('15000') },
        ...{ invoiced: usd('21000'), paid: usd('17000'), left: usd('4000') },
        ...{ prepaid: usd('2000'), overdue: null },
      },
    ]);
    expect(account.invoices.map((i) => [i.id, i.kind, i.state, i.balance.minor])).toEqual([
      [agreement?.id, 'agreement', 'partly_paid', '4000'],
      [visit.id, 'visit', 'partly_paid', '200000'],
      [expect.any(String), 'visit', 'draft', '80000'],
    ]);
    // The first installment is paid, and 35.00 of the second.
    expect(account.invoices[0]?.nextInstallment).toMatchObject({ amount: usd('4000') });
    const [row] = (await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed')).slice(-1);
    expect(row).toMatchObject({
      targetId: patientId,
      data: { part: 'plan_account', planId: plan.id },
    });
  });

  it('of a plan with nothing agreed is empty, and one never offered is its dentist’s alone', async () => {
    const { plan, patientId } = await planOfWork(w, [['root_canal', 36, 'root_molar']], { yes: 0 });
    expect(await accountNow(w, plan.id)).toEqual({
      ...{ planId: plan.id, parts: [], invoices: [] },
      patientCredit: { currency: 'USD', minor: '0' },
    });
    const draft = await made(w, w.dentist.cookie, patientId, []);
    expect(refusal(await accountRaw(w, draft.id))).toEqual([404, 'not_found']);
    expect((await accountNow(w, draft.id, w.dentist.cookie)).parts).toEqual([]);
    const assistant = await w.member('assistant');
    expect(refusal(await accountRaw(w, plan.id, assistant.cookie))).toEqual([403, 'forbidden']);
  });
});

describe('an installment past its day (criterion 13)', () => {
  it('is in the account and on the header of whoever reads invoices, pack or none', async () => {
    const { plan, patientId, inv } = await agreedOne(w, ['crown', 16, 'crown_zirconia'], {
      ...{ currency: 'USD', total: '15000', down: '5000' },
    });
    await payIn(w, inv.id, 'USD', '7000');
    const headOf = async (cookie: string) =>
      alerts(await alertsOf(w, cookie, patientId)).patient.overdue;
    expect(await headOf(w.dentist.cookie)).toEqual([]);
    await shiftPlanBack(inv.id, 30);
    // Due today is not late yet.
    expect(await headOf(w.dentist.cookie)).toEqual([]);
    await shiftPlanBack(inv.id, 1);
    const late = { amount: usd('3000'), since: before(DAY) };
    expect(await headOf(w.dentist.cookie)).toEqual([late]);
    const assistant = await w.member('assistant');
    expect(await headOf(assistant.cookie)).toBeUndefined();
    await dentalPack(w, false);
    try {
      const { parts, invoices } = await accountNow(w, plan.id);
      expect(parts[0]?.overdue).toEqual(late);
      expect(invoices[0]?.nextInstallment).toMatchObject({ state: 'overdue', overdueDays: 1 });
      expect(await headOf(w.dentist.cookie)).toEqual([late]);
    } finally {
      await dentalPack(w, true);
    }
  });
});
const before = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};
