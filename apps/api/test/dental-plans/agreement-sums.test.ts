// Spec B-02b criteria 9, 12, 13 (slice B-02-07): what an agreement refuses because of its chart
// or its length, and, over plans picked by a seeded source, that the lines, the discounts and
// the installments of each currency's invoice make the sum the patient said yes to. A failure names
// its seed.
import { randomUUID } from 'node:crypto';
import { INVOICE_RULES } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { okBody } from '../clinical/drugs-support.ts';
import { get, post } from '../queue/support.ts';
import { randomOf } from '../reports/random.ts';
import {
  accountNow,
  agreed,
  agreeRaw,
  type ChargeWorld,
  chargeWorld,
  planOfWork,
  previewStopRaw,
  scheduleOf,
  WEEK,
} from './charge-support.ts';
import {
  type Listed,
  made,
  mouthWith,
  offered,
  planned,
  refusal,
  said,
  saved,
  setBilling,
} from './support.ts';

let w: ChargeWorld;
let me: string;
beforeAll(async () => {
  w = await chargeWorld(2030_04_10);
  me = w.dentist.cookie;
  await setBilling(w, { discountLimitPct: '100' });
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const fresh = (key: Listed, recordIds: readonly string[] = [], discount: unknown = null) => ({
  ...{ id: randomUUID(), serviceId: w.service[key], recordIds, phase: 0 },
  ...{ choice: null, discount },
});
/** A plan of these treatments of a mouth, all said yes to. */
async function yesTo(items: readonly unknown[], records: Parameters<typeof mouthWith>[1] = []) {
  const patientId = await mouthWith(w, records);
  const draft = await saved(w, me, await made(w, me, patientId, []), { items });
  const plan = await offered(w, me, draft, WEEK);
  return said(
    w,
    me,
    plan,
    plan.items.map((i) => [i.id, 'yes'] as const),
  );
}

describe('what an agreement refuses (criterion 12)', () => {
  it('an archived chart; its account is read still, and nothing of it is stopped', async () => {
    const { plan, patientId } = await planOfWork(w, [['crown', 16, 'crown_zirconia']]);
    const chart = okBody(await get(w.world.app, `/patients/${patientId}`, w.owner));
    const { updatedAt: expectedUpdatedAt } = chart as { updatedAt: string };
    const res = await post(
      w.world.app,
      `/patients/${patientId}/archive`,
      { expectedUpdatedAt },
      w.owner,
    );
    expect(res.statusCode).toBe(200);
    const ids = plan.items.map((i) => i.id);
    const agree = await agreeRaw(w, plan, ids, [scheduleOf('USD', '15000')]);
    expect(refusal(agree)).toEqual([409, 'patient_archived']);
    expect(refusal(await previewStopRaw(w, plan.id))).toEqual([409, 'patient_archived']);
    expect((await accountNow(w, plan.id)).invoices).toEqual([]);
  });

  it('more treatments of a currency than an invoice holds; as many as it holds are agreed', async () => {
    const most = INVOICE_RULES.linesMax;
    const plan = await yesTo(Array.from({ length: most + 1 }, () => fresh('scaling')));
    const ids = plan.items.map((i) => i.id);
    const all = await agreeRaw(w, plan, ids, [scheduleOf('SYP', String(50_000 * (most + 1)))]);
    expect(refusal(all)).toEqual([409, 'invoice_full']);
    const [inv] = await agreed(w, plan, ids.slice(1), [scheduleOf('SYP', String(50_000 * most))]);
    expect(inv?.lines).toHaveLength(most);
  });
});

describe('an agreement on any treatments (criteria 9, 13)', () => {
  const PRICED: readonly (readonly [chartItem: string, key: Listed])[] = [
    ['root_canal', 'root_molar'],
    ['extracted', 'extraction'],
    ['crown', 'crown_zirconia'],
    ['crown', 'crown_metal'],
  ];
  const TEETH = [16, 17, 26, 27, 36, 37, 46, 47];
  it.each([1, 2, 3, 4, 5, 6])('makes the sum the patient said yes to (seed %i)', async (seed) => {
    const random = randomOf(seed);
    const picked = TEETH.slice(0, random.between(2, TEETH.length)).map((tooth) => {
      const [chartItem, key] = random.pick(PRICED);
      return { key, record: planned(chartItem, tooth) };
    });
    const items = picked.map(({ key, record }) => {
      const value = random.pick([null, '3.33', '12.5', '33.33', '50']);
      const discount = value === null ? null : { kind: 'percent', value };
      return fresh(key, [record.recordId], discount);
    });
    const plan = await yesTo(
      items,
      picked.map((p) => p.record),
    );
    const sums = new Map<string, bigint>();
    for (const { net } of plan.items) {
      if (!net) throw new Error('a treatment without its price');
      sums.set(net.currency, (sums.get(net.currency) ?? 0n) + BigInt(net.minor));
    }
    const ids = plan.items.map((i) => i.id);
    const parts = [...sums].map(([currency, sum]) => {
      const down = (sum * BigInt(random.between(0, 60))) / 100n;
      return scheduleOf(currency, sum.toString(), down.toString());
    });
    const invoices = await agreed(w, plan, ids, parts);
    expect(new Map(invoices.map((i) => [i.currency, BigInt(i.totals.total.minor)]))).toEqual(sums);
    for (const inv of invoices) {
      const { subtotal, discount, total } = inv.totals;
      const lines = inv.lines.reduce((sum, l) => sum + BigInt(l.total.minor), 0n);
      expect(lines).toBe(BigInt(total.minor));
      expect(BigInt(subtotal.minor) - BigInt(discount.minor)).toBe(BigInt(total.minor));
      const scheduled = (inv.plan?.installments ?? []).reduce(
        (sum, i) => sum + BigInt(i.amount.minor),
        BigInt(inv.plan?.downPayment.amount.minor ?? 0),
      );
      expect(scheduled).toBe(BigInt(total.minor));
      expect([inv.state, inv.due]).toEqual(['issued', total]);
    }
  });
});
