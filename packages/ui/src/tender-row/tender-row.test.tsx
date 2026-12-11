// TenderRow «سطر القبض» (A-06-01, sheet A06SheetTenderRow, approved by the owner 2026-12-11): one
// currency in the payment dialog. States empty, filled, blocked (no rate today), another rate for
// this payment, transfer or wallet; notes add, «كاملًا» sets the whole balance.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { TenderRow, type TenderRowProps } from './tender-row.tsx';

function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
const USD: TenderRowProps = {
  name: 'دولار أمريكي',
  symbol: 'دولار',
  rateText: 'نقبض 145.25 ل.س لكل دولار',
  notes: [1, 5, 10, 20, 50, 100],
  full: 16,
};

describe.each(DIRS)('TenderRow in a %s page', (dir) => {
  it('empty: a group named by the currency, the amount field and the notes', async () => {
    const screen = await renderDir(<TenderRow {...USD} />, { dir });
    await expect.element(screen.getByRole('group', { name: 'دولار أمريكي' })).toBeVisible();
    const row = one('[data-slot="tender-row"]');
    expect(row.dataset['state']).toBe('empty');
    expect(row.textContent).toContain('نقبض 145.25 ل.س لكل دولار');
    const field = screen.getByRole('spinbutton', {
      name: dir === 'rtl' ? 'المقبوض دولار' : 'Received دولار',
    });
    await expect.element(field).toHaveValue('');
    const notes = screen.getByRole('group', {
      name: dir === 'rtl' ? 'فئات دولار أمريكي' : 'دولار أمريكي notes',
    });
    expect(notes.element().querySelectorAll('button')).toHaveLength(7);
    await screen.unmount();
  });

  it('notes add to the amount and «كاملًا» sets the whole balance', async () => {
    const onValueChange = vi.fn();
    const screen = await renderDir(<TenderRow {...USD} onValueChange={onValueChange} />, { dir });
    const add = (n: string) =>
      screen.getByRole('button', { name: dir === 'rtl' ? `أضف ${n} دولار` : `Add ${n} دولار` });
    await add('10').click();
    await add('5').click();
    expect(onValueChange).toHaveBeenLastCalledWith(15);
    const field = screen.getByRole('spinbutton');
    await expect.element(field).toHaveValue('15');
    expect(one('[data-slot="tender-row"]').dataset['state']).toBe('filled');
    expect(getComputedStyle(one('[data-slot="tender-row"]')).borderTopColor).toBe(
      tokenColor('--shifa-color-brand-primary', one('[data-slot="tender-row"]')),
    );
    await screen.getByRole('button', { name: dir === 'rtl' ? 'كاملًا 16' : 'In full 16' }).click();
    expect(onValueChange).toHaveBeenLastCalledWith(16);
    await expect.element(field).toHaveValue('16');
    await screen.unmount();
  });

  it('typed amounts accept Arabic-Indic digits and are reported', async () => {
    const onValueChange = vi.fn();
    const screen = await renderDir(<TenderRow {...USD} onValueChange={onValueChange} />, { dir });
    const field = screen.getByRole('spinbutton');
    await userEvent.type(field, '٢٠');
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(20);
    await screen.unmount();
  });

  it('controlled: shows `value` and the equivalent from the preview', async () => {
    const screen = await renderDir(
      <TenderRow {...USD} value={10} equivalent="يعادل 1,452.50 ل.س" />,
      { dir },
    );
    await expect.element(screen.getByRole('spinbutton')).toHaveValue('10');
    expect(one('[data-slot="tender-equivalent"]').textContent).toBe('يعادل 1,452.50 ل.س');
    await screen.unmount();
  });

  it('blocked: no field and no notes, the reason in the danger colour', async () => {
    const screen = await renderDir(<TenderRow {...USD} blocked="موقوف: لا سعر لليوم." />, { dir });
    const row = one('[data-slot="tender-row"]');
    expect(row.dataset['state']).toBe('blocked');
    expect(screen.getByRole('spinbutton').query()).toBeNull();
    expect(row.querySelectorAll('button')).toHaveLength(0);
    const why = [...row.querySelectorAll('span')].find(
      (s) => s.textContent === 'موقوف: لا سعر لليوم.',
    );
    expect(why).toBeDefined();
    if (why)
      expect(getComputedStyle(why).color).toBe(tokenColor('--shifa-color-status-danger-fg', why));
    await screen.unmount();
  });

  it('another rate: the rate and a required reason; both report', async () => {
    const onRateChange = vi.fn();
    const onReasonChange = vi.fn();
    const screen = await renderDir(
      <TenderRow
        {...USD}
        defaultValue={10}
        override={{
          unit: 'ل.س لكل دولار',
          defaultRate: 146.5,
          hint: 'أعلى من سعر اليوم بـ 0.86 بالمئة؛ الحد 3 بالمئة.',
          onRateChange,
          onReasonChange,
        }}
      />,
      { dir },
    );
    expect(one('[data-slot="tender-row"]').dataset['state']).toBe('override');
    const rate = screen.getByRole('spinbutton', {
      name: dir === 'rtl' ? 'سعر هذه الدفعة' : 'Rate for this payment',
    });
    await expect.element(rate).toHaveValue('146.5');
    await userEvent.clear(rate);
    await userEvent.type(rate, '147');
    await userEvent.tab();
    expect(onRateChange).toHaveBeenLastCalledWith(147);
    expect(document.body.textContent).toContain('الحد 3 بالمئة');
    const reason = screen.getByRole('combobox', {
      name: dir === 'rtl' ? 'سبب السعر الآخر' : 'Reason for another rate',
    });
    await expect.element(reason).toHaveAttribute('aria-required', 'true');
    await reason.click();
    await screen
      .getByRole('option', {
        name: dir === 'rtl' ? 'سعر متفق عليه مع المريض' : 'Rate agreed with the patient',
      })
      .click();
    expect(onReasonChange).toHaveBeenLastCalledWith('agreed');
    await screen.unmount();
  });

  it('transfer or wallet: a reference field kept with the receipt, no notes', async () => {
    const onRef = vi.fn();
    const screen = await renderDir(
      <TenderRow
        name="تحويل / محفظة"
        symbol="ل.س"
        rateText="بالليرة السورية، دون تقريب"
        step={0.25}
        defaultValue={2226.25}
        reference={{ defaultValue: 'محفظة · 4471', onValueChange: onRef }}
      />,
      { dir },
    );
    const ref = screen.getByRole('textbox', {
      name: dir === 'rtl' ? 'رقم العملية أو اسم المحفظة' : 'Transaction number or wallet name',
    });
    await expect.element(ref).toHaveValue('محفظة · 4471');
    await userEvent.type(ref, '2');
    expect(onRef).toHaveBeenLastCalledWith('محفظة · 44712');
    expect(screen.getByRole('button', { name: /^(أضف|Add) / }).query()).toBeNull();
    await screen.unmount();
  });

  it('blocked with another rate (accounts): the reason stays, the row stays open', async () => {
    const screen = await renderDir(
      <TenderRow
        {...USD}
        blocked="موقوف: لا سعر لليوم."
        override={{ unit: 'ل.س لكل دولار', reasonError: 'اختر السبب.' }}
      />,
      { dir },
    );
    const row = one('[data-slot="tender-row"]');
    expect(row.dataset['state']).toBe('override');
    expect(row.textContent).toContain('موقوف: لا سعر لليوم.');
    await expect.element(screen.getByRole('spinbutton', { name: /دولار/ }).first()).toBeVisible();
    expect(row.textContent).toContain('اختر السبب.');
    await screen.unmount();
  });

  it('is tighter in the compact density', async () => {
    const comfy = await renderDir(<TenderRow {...USD} />, { dir });
    const tall = one('[data-slot="tender-row"]').getBoundingClientRect().height;
    await comfy.unmount();
    const compact = await renderDir(<TenderRow {...USD} />, { dir, density: 'compact' });
    expect(one('[data-slot="tender-row"]').getBoundingClientRect().height).toBeLessThan(tall);
    await compact.unmount();
  });

  it.each(['light', 'dark'] as const)('is axe-clean in %s', async (theme) => {
    const screen = await renderDir(
      <div className="flex flex-col gap-2">
        <TenderRow {...USD} />
        <TenderRow {...USD} name="ليرة سورية" defaultValue={800} equivalent="يعادل 800.00 ل.س" />
        <TenderRow {...USD} name="ليرة تركية" blocked="موقوف: لا سعر لليوم." />
        <TenderRow {...USD} name="يورو" override={{ unit: 'ل.س لكل دولار', defaultRate: 146.5 }} />
        <TenderRow
          name="تحويل / محفظة"
          symbol="ل.س"
          rateText="بالليرة السورية، دون تقريب"
          defaultValue={2226.25}
          reference={{ defaultValue: 'محفظة · 4471' }}
        />
      </div>,
      { dir, theme },
    );
    await expectAxeClean(screen.container);
    await screen.unmount();
  });
});
