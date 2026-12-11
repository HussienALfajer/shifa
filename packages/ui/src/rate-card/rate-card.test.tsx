// RateCard «أسعار اليوم» (A-06-01, sheet A06SheetRateCard, approved by the owner 2026-12-11): the
// card on «الحسابات» and the strip on «الدور اليوم». States fresh, a rate that starts later, old,
// none today, offline, branch rate, quick convert; both directions, both densities, light and dark.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { DOCTORS } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { RateCard, type RateCardProps, type RateCardRate } from './rate-card.tsx';

function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
const BY = DOCTORS[1]?.name.replace(/^د\.\s*/, '') ?? '';
const SYP: RateCardRate = {
  currency: 'SYP',
  name: 'ليرة سورية جديدة',
  symbol: 'ل.س',
  receive: '145.25',
  give: '144.50',
  since: `من 09:05 اليوم · ${BY}`,
};
const TRY: RateCardRate = {
  currency: 'TRY',
  name: 'ليرة تركية',
  symbol: 'ل.ت',
  receive: '41.80',
  give: '41.80',
  since: `من 09:05 اليوم · ${BY}`,
};
const FRESH: RateCardProps = {
  branch: 'فرع الشهباء',
  base: 'دولار أمريكي',
  baseUnit: 'دولار',
  asOf: 'الآن 10:40',
  rates: [SYP, TRY],
  cross: 'الليرة التركية عبر الدولار ≈ 3.47 ل.س',
  footnote: 'تُدخلها المحاسبة يدويًا، عدة مرات في اليوم إن لزم.',
  stripMeta: `من 09:05 · ${BY}`,
};
const NONE: RateCardProps = {
  ...FRESH,
  state: 'none',
  notice: { title: 'لا سعر لليوم بعد:', text: 'القبض بالليرة موقوف؛ القبض بالدولار يعمل.' },
  rates: [
    { ...SYP, unusable: true, since: 'آخر سعر: أمس 17:40' },
    { ...TRY, unusable: true, since: 'آخر سعر: أمس 17:40' },
  ],
};
const CONVERT: RateCardProps['convert'] = {
  currencies: [
    { value: 'SYP', label: 'ل.س' },
    { value: 'TRY', label: 'ل.ت' },
    { value: 'USD', label: 'دولار' },
  ],
  defaultAmount: 1500,
  defaultCurrency: 'SYP',
  result: (amount) =>
    amount === null
      ? []
      : [
          { value: (amount / 145.25).toFixed(2), symbol: 'دولار' },
          { value: ((amount / 145.25) * 41.8).toFixed(2), symbol: 'ل.ت' },
        ],
  footnote: 'التحويل بسعر القبض، للاطلاع فقط.',
};

describe.each(DIRS)('RateCard in a %s page', (dir) => {
  it('the card: a named region with the state as a word, a tile per currency', async () => {
    const screen = await renderDir(<RateCard {...FRESH} />, { dir });
    const name = dir === 'rtl' ? 'أسعار اليوم' : "Today's rates";
    await expect.element(screen.getByRole('region', { name })).toBeVisible();
    await expect.element(screen.getByRole('heading', { name, level: 2 })).toBeVisible();
    const card = one('[data-slot="rate-card"]');
    expect(card.textContent).toContain(dir === 'rtl' ? 'محدّثة' : 'Up to date');
    expect(card.textContent).toContain(
      dir === 'rtl' ? 'العملة الأساسية: دولار أمريكي' : 'Base currency: دولار أمريكي',
    );
    const syp = one('[data-currency="SYP"]', card);
    expect(syp.textContent).toContain('145.25');
    expect(syp.textContent).toContain('144.50');
    expect(syp.textContent).toContain(dir === 'rtl' ? 'نعطي الباقي بـ' : 'We give change at');
    const tl = one('[data-currency="TRY"]', card);
    expect(tl.textContent).toContain(dir === 'rtl' ? 'سعر واحد للقبض وللباقي' : 'One rate');
    expect(card.textContent).toContain('3.47');
    // Rates are set left to right inside the line.
    expect(one('b', syp).dir).toBe('ltr');
    await screen.unmount();
  });

  it('the tiles sit side by side when wide and stack at 358 px', async () => {
    const wide = await renderDir(
      <div style={{ width: 880 }}>
        <RateCard {...FRESH} />
      </div>,
      { dir },
    );
    const [a, b] = document.querySelectorAll<HTMLElement>('[data-slot="rate-tile"]');
    expect(a?.getBoundingClientRect().top).toBe(b?.getBoundingClientRect().top);
    await wide.unmount();
    const narrow = await renderDir(
      <div style={{ width: 358 }}>
        <RateCard {...FRESH} />
      </div>,
      { dir },
    );
    const [c, d] = document.querySelectorAll<HTMLElement>('[data-slot="rate-tile"]');
    expect(d?.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      c?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
    );
    await narrow.unmount();
  });

  it('a rate starting later and a branch rate are shown on the tile', async () => {
    const screen = await renderDir(
      <RateCard
        {...FRESH}
        rates={[
          { ...SYP, next: 'سعر جديد من الساعة 12:30' },
          { ...TRY, branchRate: true },
        ]}
      />,
      { dir },
    );
    expect(one('[data-currency="SYP"]').textContent).toContain('سعر جديد من الساعة 12:30');
    expect(one('[data-currency="TRY"]').textContent).toContain(
      dir === 'rtl' ? 'سعر الفرع' : 'Branch rate',
    );
    await screen.unmount();
  });

  it('no rate today: struck-through rates, the danger message, «أدخل سعر اليوم» as primary', async () => {
    const onManage = vi.fn();
    const screen = await renderDir(<RateCard {...NONE} onManage={onManage} />, { dir });
    const card = one('[data-slot="rate-card"]');
    expect(card.querySelectorAll('s')).toHaveLength(2);
    expect(card.textContent).toContain(dir === 'rtl' ? 'لا سعر اليوم' : 'No rate today');
    expect(card.textContent).toContain('لا سعر لليوم بعد:');
    expect(card.textContent).not.toContain('3.47');
    expect(getComputedStyle(card).borderTopColor).toBe(
      tokenColor('--shifa-color-status-danger-border', card),
    );
    const enter = screen.getByRole('button', {
      name: dir === 'rtl' ? 'أدخل سعر اليوم' : "Enter today's rate",
    });
    await enter.click();
    expect(onManage).toHaveBeenCalledOnce();
    await screen.unmount();
  });

  it('an old rate and offline warn in words, and the rates still read as usable', async () => {
    for (const state of ['stale', 'offline'] as const) {
      const screen = await renderDir(<RateCard {...FRESH} state={state} />, { dir });
      const card = one('[data-slot="rate-card"]');
      const word = {
        stale: dir === 'rtl' ? 'السعر قديم' : 'Rate is old',
        offline: dir === 'rtl' ? 'دون اتصال' : 'Offline',
      }[state];
      expect(card.textContent).toContain(word);
      expect(card.querySelectorAll('s')).toHaveLength(0);
      expect(getComputedStyle(card).borderTopColor).toBe(
        tokenColor('--shifa-color-status-warning-border', card),
      );
      await screen.unmount();
    }
  });

  it('«تحويل سريع» opens the converter, which answers as the amount changes', async () => {
    const screen = await renderDir(<RateCard {...FRESH} convert={CONVERT} />, { dir });
    const toggle = screen.getByRole('button', {
      name: dir === 'rtl' ? 'تحويل سريع' : 'Quick convert',
    });
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.querySelector('[data-slot="rate-convert"]')).toBeNull();
    await toggle.click();
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'true');
    const panel = one('[data-slot="rate-convert"]');
    expect(toggle.element().getAttribute('aria-controls')).toBe(panel.id);
    expect(one('output', panel).textContent).toContain('10.33');
    expect(document.body.textContent).toContain('التحويل بسعر القبض، للاطلاع فقط.');
    const amount = screen.getByRole('spinbutton', { name: dir === 'rtl' ? 'المبلغ' : 'Amount' });
    await userEvent.clear(amount);
    await userEvent.type(amount, '2905');
    await userEvent.tab();
    await expect.poll(() => one('output').textContent).toContain('20.00');
    await toggle.click();
    expect(document.querySelector('[data-slot="rate-convert"]')).toBeNull();
    await screen.unmount();
  });

  it('no rate today: no converter, even asked to open at mount', async () => {
    const screen = await renderDir(
      <RateCard {...NONE} convert={{ ...CONVERT, defaultOpen: true }} />,
      { dir },
    );
    expect(document.querySelector('[data-slot="rate-convert"]')).toBeNull();
    expect(screen.getByRole('button', { name: /تحويل سريع|Quick convert/ }).query()).toBeNull();
    await screen.unmount();
  });

  it('the strip: one line, struck-through when unusable, «التفاصيل» reports', async () => {
    const onDetails = vi.fn();
    const screen = await renderDir(<RateCard {...FRESH} variant="strip" onDetails={onDetails} />, {
      dir,
    });
    const strip = screen.getByRole('group', {
      name: dir === 'rtl' ? 'أسعار اليوم' : "Today's rates",
    });
    await expect.element(strip).toBeVisible();
    expect(strip.element().textContent).toContain('145.25');
    expect(strip.element().textContent).toContain('41.80');
    await screen.getByRole('button', { name: dir === 'rtl' ? 'التفاصيل' : 'Details' }).click();
    expect(onDetails).toHaveBeenCalledOnce();
    await screen.unmount();
    const none = await renderDir(<RateCard {...NONE} variant="strip" onManage={vi.fn()} />, {
      dir,
    });
    expect(one('[data-slot="rate-strip"]').querySelectorAll('s')).toHaveLength(2);
    await expect
      .element(
        none.getByRole('button', { name: dir === 'rtl' ? 'أدخل سعر اليوم' : "Enter today's rate" }),
      )
      .toBeVisible();
    await none.unmount();
  });

  it('is tighter in the compact density', async () => {
    const comfy = await renderDir(<RateCard {...FRESH} />, { dir });
    const tall = one('[data-slot="rate-tile"]').getBoundingClientRect().height;
    await comfy.unmount();
    const compact = await renderDir(<RateCard {...FRESH} />, { dir, density: 'compact' });
    expect(one('[data-slot="rate-tile"]').getBoundingClientRect().height).toBeLessThan(tall);
    await compact.unmount();
  });

  it.each(['light', 'dark'] as const)('is axe-clean in %s', async (theme) => {
    for (const props of [
      { ...FRESH, convert: { ...CONVERT, defaultOpen: true } },
      NONE,
      { ...FRESH, state: 'stale' as const, variant: 'strip' as const, onDetails: vi.fn() },
    ]) {
      const screen = await renderDir(<RateCard {...props} onManage={vi.fn()} />, { dir, theme });
      await expectAxeClean(screen.container);
      await screen.unmount();
    }
  });
});
