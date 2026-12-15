// Spec A-06 criteria 29 and 53 (slice A-06-07; contract rows «عمولة الأطباء» `rules`, `ruleNew`,
// `ruleDenied`; A-06-01 gaps 59–62): `GET /billing/commission-rules` lists every member holding a
// doctor role with the day they joined, the rule in force, the history and, for a doctor with no
// rule, what was collected on their lines since they joined net of refunds; `POST` adds a rule
// (append-only, one per member and date): `pct_range`, `lab_pct_range`, `before_month_start` (a
// first rule from `joinedAt`), `not_a_doctor`, `rule_date_taken`; audited; denied without
// `billing.setup.manage`.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The day the doctors joined as commission reads it: today in the clinic's default zone, not in
// the queue tests' moving zone (which is already tomorrow after about 18:00 UTC).
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: DEFAULT_TIME_ZONE }).format(new Date());

import {
  auditOf,
  creditError,
  creditReason,
  dayPlus,
  refunded,
  refundOf,
  ruleBody,
  ruleOf,
  rulesBody,
  rulesOf,
} from './credit-support.ts';
import {
  issued,
  money,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_95);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const doctorOf = async (memberId: string) => {
  const found = rulesBody(await rulesOf(w)).doctors.find((d) => d.memberId === memberId);
  if (!found) throw new Error('doctor not listed');
  return found;
};

describe('GET /billing/commission-rules', () => {
  it('lists the doctors with what was collected since they joined, net of refunds', async () => {
    const before = await doctorOf(w.otherDoctor.membershipId);
    expect(before).toMatchObject({
      joinedAt: DAY,
      current: null,
      history: [],
      collectedSinceJoin: [],
    });
    expect(before.name).toEqual(expect.any(String));
    const { invoice } = await issued(w, '09:00', [{ serviceId: w.services.visit }], {
      doctor: w.otherDoctor,
    });
    paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
      }),
    );
    await openSession(w, w.accountant);
    // 1,500 SYP ÷ 130 = 11.54 USD paid; 5 USD back: 150,000 × 500 ÷ 1,154 = 64,991.3 → 64,991.
    refunded(
      await refundOf(w, { invoiceId: invoice.id, lines: [{ currency: 'USD', amount: '500' }] }),
    );
    const after = await doctorOf(w.otherDoctor.membershipId);
    expect(after.collectedSinceJoin).toEqual([money('SYP', '85009')]);
    const accountantListed = rulesBody(await rulesOf(w)).doctors.some(
      (d) => d.memberId === w.accountant.membershipId,
    );
    expect(accountantListed).toBe(false);
  });

  it('is denied without billing.setup.manage', async () => {
    for (const cookie of [w.desk.cookie, w.accountant.cookie, w.doctor.cookie]) {
      expect((await rulesOf(w, cookie)).statusCode).toBe(403);
      const res = await ruleOf(
        w,
        { memberId: w.doctor.membershipId, pct: '40', effectiveFrom: DAY, lab: 'off' },
        cookie,
      );
      expect(res.statusCode).toBe(403);
    }
  });
});

describe('POST /billing/commission-rules', () => {
  it('adds a rule from the day the doctor joined and keeps the history', async () => {
    const early = await ruleOf(w, {
      memberId: w.doctor.membershipId,
      pct: '40',
      effectiveFrom: dayPlus(DAY, -1),
      lab: 'off',
    });
    expect(early.statusCode).toBe(400);
    expect(creditReason(early)).toBe('before_month_start');
    const first = ruleBody(
      await ruleOf(w, {
        memberId: w.doctor.membershipId,
        pct: '40',
        effectiveFrom: DAY,
        lab: 'percent',
        labPct: '50',
      }),
    );
    expect(first.current).toMatchObject({
      pct: '40',
      effectiveFrom: DAY,
      lab: 'percent',
      labPct: '50',
    });
    expect(first.current?.byName).toEqual(expect.any(String));
    const taken = await ruleOf(w, {
      memberId: w.doctor.membershipId,
      pct: '45',
      effectiveFrom: DAY,
      lab: 'off',
    });
    expect(taken.statusCode).toBe(400);
    expect(creditReason(taken)).toBe('rule_date_taken');
    const next = ruleBody(
      await ruleOf(w, {
        memberId: w.doctor.membershipId,
        pct: '45.5',
        effectiveFrom: dayPlus(DAY, 1),
        lab: 'full',
      }),
    );
    expect(next.current?.pct).toBe('40');
    expect(next.history.map((r) => [r.effectiveFrom, r.pct, r.lab])).toEqual([
      [dayPlus(DAY, 1), '45.5', 'full'],
      [DAY, '40', 'percent'],
    ]);
    const rows = (await auditOf(w.day.clinic.clinicId, 'billing.commission_rule_set')).filter(
      (r) => r.targetId === w.doctor.membershipId,
    );
    expect(rows).toHaveLength(2);
  });

  it('checks the percentages and the member', async () => {
    const base = { memberId: w.otherDoctor.membershipId, effectiveFrom: DAY };
    const cases: [Record<string, unknown>, string][] = [
      [{ ...base, pct: '100.5', lab: 'off' }, 'pct_range'],
      [{ ...base, pct: '40', lab: 'percent' }, 'lab_pct_range'],
      [{ ...base, pct: '40', lab: 'percent', labPct: '101' }, 'lab_pct_range'],
      [{ ...base, pct: '40', lab: 'off', labPct: '20' }, 'lab_pct_range'],
      [{ ...base, memberId: w.accountant.membershipId, pct: '40', lab: 'off' }, 'not_a_doctor'],
    ];
    for (const [body, reason] of cases) {
      const res = await ruleOf(w, body);
      expect(res.statusCode, reason).toBe(400);
      expect(creditReason(res), JSON.stringify(creditError(res))).toBe(reason);
    }
  });
});
