// Slice A-06-11b, the review's findings as tests: a refund whose answer was lost is the same refund
// after the dialog is closed and reopened, with its fields locked (security review B1, N1); a
// refused preview says why instead of leaving a dead end (review B2); an installment a payment
// reached in part stays locked when the plan is edited (review B3); a failed movements read is not
// "no movements" (review N3).
import { afterEach, describe, expect, it } from 'vitest';
import {
  accountApi,
  CHART,
  CHART_PATH,
  chartApi,
  dialogNamed,
  moreAction,
  movementsCard,
  onPlan,
  openInvoice,
  paidInvoice,
  refunded,
} from './a06-account-support.ts';
import { bodiesOf, buttonNamed, closePage, must, openPage } from './a06-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

const refund = () => dialogNamed('refund-dialog');
const sentRefunds = (api: Parameters<typeof bodiesOf>[0]) =>
  bodiesOf(api, '/billing/refunds') as { commandId: string }[];

async function openRefund(api: ReturnType<typeof accountApi>) {
  await openInvoice(api);
  await moreAction('استرداد');
  await flush(500);
}

describe('a refund whose answer was lost (security review B1, N1)', () => {
  it('is the same refund after the dialog is closed and reopened, its fields locked', async () => {
    const api = accountApi('accountant', paidInvoice());
    let first = true;
    api.answers['/api/billing/refunds'] = () => {
      if (first) {
        first = false;
        throw new TypeError('network');
      }
      return json(201, refunded());
    };
    await openRefund(api);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    await click(buttonNamed(refund(), 'إلغاء'));
    await flush(50);
    await moreAction('استرداد');
    await flush(500);
    expect(refund().querySelector('[data-kind="offline"]')).not.toBeNull();
    const radios = [...refund().querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(radios.every((r) => r.hasAttribute('data-disabled'))).toBe(true);
    await click(buttonNamed(refund(), 'إعادة المحاولة'));
    await flush(50);
    const [one, two] = sentRefunds(api);
    expect(two?.commandId).toBe(one?.commandId);
  });
});

describe('a refused preview (review B2)', () => {
  it('says the drawer is closed instead of offering nothing', async () => {
    const api = accountApi('accountant', paidInvoice());
    api.answers['/api/billing/refunds/preview'] = () =>
      json(409, { error: { code: 'no_open_session', message: 'Error' } });
    await openRefund(api);
    expect(refund().querySelector('[data-kind="no_open_session"]')).not.toBeNull();
    expect(buttonNamed(refund(), 'استرداد').disabled).toBe(true);
  });
});

describe('editing a plan an installment was paid into (review B3)', () => {
  it('keeps the part-paid installment locked', async () => {
    const base = onPlan();
    const plan = must(base.plan);
    const inv = onPlan({
      totals: { ...base.totals, paid: { currency: 'TRY', minor: '40000' } },
      plan: {
        ...plan,
        installments: plan.installments.map((i, n) =>
          n === 0 ? { ...i, paid: { currency: 'TRY' as const, minor: '10000' } } : i,
        ),
      },
    });
    await openInvoice(accountApi('receptionist', inv));
    await moreAction('خطة تقسيط');
    await click(buttonNamed(dialogNamed('plan-dialog'), 'تعديل الخطة'));
    const rows = [
      ...dialogNamed('plan-dialog').querySelectorAll<HTMLElement>('[data-slot="plan-row"]'),
    ];
    expect(rows.map((r) => r.dataset['locked'])).toEqual(['true', 'true', undefined, undefined]);
  });
});

describe('a failed movements read (review N3)', () => {
  it('says it failed rather than "no movements"', async () => {
    const api = chartApi('receptionist');
    api.answers[`/api/billing/patients/${CHART}/movements`] = () =>
      json(500, { error: { code: 'internal', message: 'Error' } });
    await openPage(api, CHART_PATH);
    await flush(80);
    const card = movementsCard();
    expect(card.querySelector('[data-kind="movements-failed"]')).not.toBeNull();
    expect(card.textContent).not.toContain('لا حركات بعد');
  });
});
