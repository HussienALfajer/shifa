// Spec B-02b criteria 3, 6, 8 (slice B-02-07) beside the invoice drawer: what reception adds in another
// currency than the draft's passes the rules of any draft there, and the lab cost it wrote on a line
// goes with the work the line is of.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditOf } from '../billing/credit-support.ts';
import { invoiceError, issueOf, parsed, putOf } from '../billing/invoices-support.ts';
import { ask } from '../clinical/teeth-support.ts';
import {
  atWork,
  type ChargeWorld,
  chargeWorld,
  invoicesOf,
  onlyInvoice,
  planOfWork,
  type Working,
} from './charge-support.ts';
import { setBilling, setPrice } from './support.ts';

let w: ChargeWorld;
beforeAll(async () => {
  w = await chargeWorld(2030_04_14);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const CROWN = ['crown', 17, 'crown_zirconia'] as const;

describe('a service of another currency added in the drawer (criterion 3)', () => {
  /** A crown’s draft in dollars, saved with a consultation in pounds beside it. */
  const besideCrown = async (
    line: Record<string, unknown>,
    body = {},
    cookie = w.desk.cookie,
    first?: (work: Working, patientId: string) => Promise<unknown>,
  ) => {
    const { patientId, records } = await planOfWork(w, [CROWN]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 17);
    const draft = await onlyInvoice(w, work.visitId);
    await first?.(work, patientId);
    const kept = draft.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity }));
    const added = { serviceId: w.money.services.visit, quantity: 1, ...line };
    const res = await putOf(w.money, draft, { lines: [...kept, added], ...body }, cookie);
    const all = await invoicesOf(w, work.visitId);
    return { res, pounds: all.find((i) => i.currency === 'SYP') };
  };
  const ALL_OFF = { discount: { kind: 'percent', value: '100' } };

  it('takes its discount under the same limit, with a reason and who approved it', async () => {
    expect((await setBilling(w, { discountLimitPct: '10' })).statusCode).toBe(200);
    try {
      const { res, pounds } = await besideCrown(ALL_OFF);
      expect([res.statusCode, invoiceError(res).code]).toEqual([403, 'discount_above_limit']);
      expect(pounds).toBeUndefined();
      const small = await besideCrown({ discount: { kind: 'percent', value: '10' } });
      expect([small.res.statusCode, small.pounds?.totals.total.minor]).toEqual([200, '135000']);
      const bare = await besideCrown(ALL_OFF, {}, w.owner);
      expect(bare.res.statusCode).toBe(400);
      const given = await besideCrown(ALL_OFF, { discountReasonCode: 'humanitarian' }, w.owner);
      expect(given.pounds).toMatchObject({
        ...{ totals: { total: { minor: '0' } }, discountReasonCode: 'humanitarian' },
      });
      expect((await issueOf(w.money, given.pounds ?? { id: '', version: 0 })).statusCode).toBe(200);
    } finally {
      await setBilling(w, { discountLimitPct: '100' });
    }
  });

  it('keeps the lab cost that was typed, in its own currency', async () => {
    // 1.30 dollars at 130.
    const { res, pounds } = await besideCrown({ labCost: '130' });
    expect(res.statusCode).toBe(200);
    expect(pounds?.lines.map((l) => l.labCost?.minor)).toEqual(['16900']);
    // Also where an emptied draft of a third currency takes it.
    expect((await setPrice(w, 'extraction', '20000', 'TRY')).statusCode).toBe(200);
    try {
      const again = await besideCrown({ labCost: '130' }, {}, w.desk.cookie, async (work) => {
        const { recordId } = await work.chair('extracted', 38, {
          ...{ ask: true, reasonText: 'كسر', charges: [{ serviceId: w.service.extraction }] },
        });
        await work.undo(recordId, 38);
        const all = await invoicesOf(w, work.visitId);
        expect(all.map((i) => [i.currency, i.lines.length])).toEqual([
          ['USD', 1],
          ['TRY', 0],
        ]);
      });
      expect(again.pounds?.lines.map((l) => l.labCost?.minor)).toEqual(['16900']);
    } finally {
      await setPrice(w, 'extraction', '80000');
    }
  });
});

describe('the lab cost reception wrote on a line that leaves its draft', () => {
  const cleared = async () =>
    (await auditOf(w.clinic.clinicId, 'billing.lab_cost_set')).filter((r) => r.data['cleared']);

  it('goes with the line of the corrected work, and is said to be gone with work taken back', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const { crown_zirconia: zirconia, crown_metal: metal } = w.service;
    const as = (serviceId: string) => ({ ask: true, charges: [{ serviceId }] });
    const crown = await work.chair('crown', 25, { detail: 'zirconia', ...as(zirconia) });
    const lab = async () => {
      const all = await invoicesOf(w, work.visitId);
      return all.flatMap((i) => i.lines.map((l) => [l.serviceId, l.labCost?.minor ?? null]));
    };
    const draft = (await invoicesOf(w, work.visitId)).find((i) => i.currency === 'USD');
    if (!draft) throw new Error('no draft in dollars');
    const lines = draft.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity }));
    const costly = lines.map((l) => ({ ...l, labCost: '5000' }));
    parsed(await putOf(w.money, draft, { lines: costly }));
    const before = (await cleared()).length;
    await work.charged(
      ask('change', crown.recordId, 25, await work.versionOf(25), {
        detail: 'metal',
        ...as(metal),
      }),
    );
    expect((await lab()).at(-1)).toEqual([metal, '5000']);
    expect(await cleared()).toHaveLength(before);
    await work.charged(ask('remove', crown.recordId, 25, await work.versionOf(25)));
    expect(await lab()).toEqual([]);
    const rows = await cleared();
    expect(rows).toHaveLength(before + 1);
    expect(rows.at(-1)?.data).toEqual({ currency: 'USD', cleared: true });
  });
});
