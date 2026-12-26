// A doctor's payout and the new rights where they already stood (slice A-12-06; spec A-12 criterion 54
// and its Permissions): the line «حصة طبيب» in the open drawer, among its movements and on the Z
// report, only once there is one; and the rows of the rights in the team screen.
import { createI18n } from '@shifa/i18n/runtime';
import { describe, expect, it } from 'vitest';
import { cardOf, moveAmount, moveKind } from '../src/billing/drawer/drawer-view.ts';
import type { PrintDoc } from '../src/billing/print/print-docs.ts';
import { zDoc } from '../src/billing/print/z-doc.ts';
import type { BillingText } from '../src/billing/text.ts';
import { PERMISSION_WORD } from '../src/team/data.ts';
import { must } from './a03-support.ts';
import { BLIND, BLIND_MOVES } from './a06-drawer-support.ts';
import { zReport } from './a06-print-support.ts';

const i18n = createI18n();
const text: BillingText = (key, values) => i18n.t(key, { ns: 'billing', ...values });
/** A session's sum as the API sends it: what doctors were paid, less what a reversal gave back. */
const PAID = { currency: 'USD' as const, minor: '4000' };
const GIVEN_BACK = { ...PAID, minor: '-4000' };
const BACK_LABEL = 'عكس دفعة حصة طبيب';

const zRow = (doc: PrintDoc, label = 'حصة طبيب') => {
  const table = must(
    doc.lines.find((l) => l.kind === 'table'),
    'table',
  );
  return table.rows.find((r) => r.cells[0] === label)?.cells;
};

describe('a doctor’s payout from a drawer', () => {
  it('is its own row on the currency it was paid in, before the count', () => {
    const cards = BLIND.map((c) =>
      cardOf(text, c.currency === 'USD' ? { ...c, doctorPayouts: PAID } : c),
    );
    expect(cards.map((c) => c.rows.filter((r) => r.label === 'حصة طبيب'))).toEqual([
      [],
      [],
      [{ label: 'حصة طبيب', value: '40.00' }],
    ]);
  });

  it('given back from an earlier drawer says so on its currency’s card', () => {
    const cards = BLIND.map((c) =>
      cardOf(text, c.currency === 'USD' ? { ...c, doctorPayouts: GIVEN_BACK } : c),
    );
    expect(cards.at(-1)?.rows.filter((r) => r.label.includes('حصة طبيب'))).toEqual([
      { label: BACK_LABEL, value: '40.00' },
    ]);
  });

  it('is a movement of its own, and so is its reversal', () => {
    // A movement is signed by the drawer: paid out is below zero.
    const move = { ...must(BLIND_MOVES[0], 'move'), kind: 'doctor_payout' as const };
    const out = { ...move, currency: 'USD' as const, amount: { ...PAID, minor: '-4000' } };
    const back = { ...out, amount: PAID };
    expect([moveKind(text, out, new Map()), moveAmount(text, out)]).toEqual([
      'حصة طبيب',
      '40.00 دولار',
    ]);
    expect(moveKind(text, back, new Map())).toBe('عكس دفعة حصة طبيب');
  });

  it('is a line of the Z report, which has none without it', () => {
    const z = zReport();
    expect(zRow(zDoc(text, z))).toBeUndefined();
    const paid = {
      ...z,
      perCurrency: z.perCurrency.map((c) =>
        c.currency === 'USD' ? { ...c, doctorPayouts: PAID } : c,
      ),
    };
    expect(zRow(zDoc(text, paid))).toEqual(['حصة طبيب', '0.00', '40.00', '0.00']);
    expect(zRow(zDoc(text, paid), BACK_LABEL)).toBeUndefined();
  });

  it('given back is a line of its own there, beside what was paid in another currency', () => {
    const z = zReport();
    const doc = zDoc(text, {
      ...z,
      perCurrency: z.perCurrency.map((c) => {
        if (c.currency === 'USD') return { ...c, doctorPayouts: GIVEN_BACK };
        if (c.currency === 'TRY') {
          return { ...c, doctorPayouts: { currency: 'TRY' as const, minor: '90000' } };
        }
        return c;
      }),
    });
    expect(zRow(doc)).toEqual(['حصة طبيب', '0.00', '0.00', '900.00']);
    expect(zRow(doc, BACK_LABEL)).toEqual([BACK_LABEL, '0.00', '40.00', '0.00']);
  });
});

describe('the rights of A-12 in the team screen', () => {
  it.each([
    ['reports.finance', 'التقارير المالية للعيادة'],
    ['reports.export', 'تصدير التقارير إلى ملفات'],
    ['commissions.pay', 'دفع حصص الأطباء'],
    ['commissions.own_live', 'رؤية الطبيب حصته في الشهر المفتوح'],
  ])('%s is «%s»', (key, word) => {
    expect(i18n.t(must(PERMISSION_WORD[key], key))).toBe(word);
  });
});
