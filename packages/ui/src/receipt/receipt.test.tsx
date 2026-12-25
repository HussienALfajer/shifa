// Receipt «الإيصال» (A-06-01, sheet A06SheetReceipt, approved by the owner 2026-12-11): the receipt,
// part payment, refund, invoice and Z report at true scale on 58 and 80 mm rolls, A5 and A4, with
// the copy and offline banners. Ink on white in both themes, always Arabic.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { Receipt, type ReceiptLine, type ReceiptProps, receiptPrintCss } from './receipt.tsx';

function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
const mm = (n: number) => (n * 96) / 25.4;
const LINES: ReceiptLine[] = [
  { kind: 'row', label: 'الفاتورة', value: '2026-000184' },
  { kind: 'rule' },
  { kind: 'row', label: 'معاينة', value: '1,500.00 ل.س' },
  { kind: 'row', label: 'المجموع', value: '2,226.25 ل.س', strong: true },
  { kind: 'section', text: 'المقبوض' },
  { kind: 'row', label: 'دولار أمريكي', value: '10 دولار' },
  { kind: 'detail', text: 'بسعر 145.25، يعادل 1,452.50 ل.س' },
  { kind: 'row', label: 'فرق تقريب', value: '3.75 ل.س' },
  { kind: 'rule' },
  { kind: 'note', text: 'أسعار الساعة 09:05: الدولار، نقبض 145.25 ل.س ونعطي 144.50.' },
];
const BASE: ReceiptProps = {
  clinic: 'مجمع النجار الطبي',
  branch: 'فرع الشهباء · حلب',
  title: 'إيصال',
  number: '2026-000185',
  lines: LINES,
};
/** A 2 × 1 picture of nobody's clinic. */
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGNkYPj/nwEKmGAMABwRAwGpTGmuAAAAAElFTkSuQmCC';
const Z: ReceiptLine = {
  kind: 'table',
  caption: 'الصندوق لكل عملة',
  head: ['', 'ل.س', 'دولار', 'ل.ت'],
  rows: [
    { cells: ['الافتتاحي', '5,000.00', '50.00', '500.00'] },
    { cells: ['الفرق', 'ناقص 10.00', '0.00', 'ناقص 20.00'], strong: true },
  ],
};

describe.each(DIRS)('Receipt in a %s page', (dir) => {
  it('is one document named by its title; always Arabic, right to left', async () => {
    const screen = await renderDir(<Receipt {...BASE} />, { dir });
    await expect.element(screen.getByRole('document', { name: 'إيصال 2026-000185' })).toBeVisible();
    const root = one('[data-slot="receipt"]');
    expect(root.dir).toBe('rtl');
    // The number stays left to right inside the Arabic title.
    const num = one('bdi', root);
    expect(num.dir).toBe('ltr');
    expect(num.textContent).toBe('2026-000185');
    expect(root.lang).toBe('ar');
    for (const part of [
      'مجمع النجار الطبي',
      'فرع الشهباء · حلب',
      'المجموع',
      '2,226.25 ل.س',
      'فرق تقريب',
      'المقبوض',
    ])
      expect(root.textContent).toContain(part);
    expect(root.textContent).not.toContain('نسخة');
    expect(root.textContent).not.toContain('دون اتصال');
    await screen.unmount();
  });

  it.each([
    [80, 72, true],
    [58, 48, true],
    ['a5', 148, false],
    ['a4', 210, false],
  ] as const)(
    'on %s paper it is %i mm wide; a roll has the 10 mm tear-off',
    async (width, printable, roll) => {
      const screen = await renderDir(<Receipt {...BASE} width={width} />, { dir });
      const root = one('[data-slot="receipt"]');
      expect(root.getBoundingClientRect().width).toBeCloseTo(mm(printable), 0);
      const tear = root.querySelector<HTMLElement>('[data-slot="receipt-tear"]');
      if (roll) expect(tear?.getBoundingClientRect().height).toBeCloseTo(mm(10), 0);
      else expect(tear).toBeNull();
      await screen.unmount();
    },
  );

  it('a reprint and an offline receipt carry reverse-boxed banners', async () => {
    const screen = await renderDir(
      <Receipt {...BASE} title="إيصال مؤقت" number="7" copyAt="11:20" offlineRatesAt="09:05" />,
      { dir },
    );
    const copy = one('[data-slot="receipt-copy"]');
    expect(copy.textContent).toBe('نسخة · طُبعت 11:20');
    expect(one('[data-slot="receipt-offline"]').textContent).toBe(
      'دون اتصال · سعر آخر مزامنة 09:05',
    );
    expect(getComputedStyle(copy).backgroundColor).toBe(tokenColor('--shifa-color-scan-fg', copy));
    expect(getComputedStyle(copy).color).toBe(tokenColor('--shifa-color-scan-bg', copy));
    await screen.unmount();
  });

  it('the logo stands above the name in black, 48 px high; none without one', async () => {
    const screen = await renderDir(<Receipt {...BASE} logo={LOGO} />, { dir });
    const logo = one('[data-slot="receipt-logo"]');
    expect(logo.getBoundingClientRect().height).toBe(48);
    expect(getComputedStyle(logo).filter).toContain('grayscale(1)');
    // The name says whose it is, so a screen reader is told once.
    expect(logo.getAttribute('alt')).toBe('');
    const name = screen.getByText('مجمع النجار الطبي').element();
    expect(name.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      logo.getBoundingClientRect().bottom,
    );
    await screen.unmount();
    const plain = await renderDir(<Receipt {...BASE} />, { dir });
    expect(document.querySelector('[data-slot="receipt-logo"]')).toBeNull();
    await plain.unmount();
  });

  it('on 58 mm a long value goes under its label, not over it', async () => {
    const row: ReceiptLine = {
      kind: 'row',
      label: 'القسط القادم بعد هذه الدفعة',
      value: '2 كانون الثاني 2027 · 1,250,000.00 ل.س',
    };
    const screen = await renderDir(<Receipt {...BASE} width={58} lines={[row, ...LINES]} />, {
      dir,
    });
    const root = one('[data-slot="receipt"]');
    const label = screen.getByText(row.label).element().getBoundingClientRect();
    const value = screen.getByText(row.value).element().getBoundingClientRect();
    expect(value.top).toBeGreaterThanOrEqual(label.bottom - 1);
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    // A short one stays beside it.
    const [short, amount] = ['المجموع', '2,226.25 ل.س'].map((t) =>
      screen.getByText(t).element().getBoundingClientRect(),
    );
    expect(amount?.bottom).toBeCloseTo(short?.bottom ?? 0, 0);
    await screen.unmount();
  });

  it('the Z report table has column and row headers', async () => {
    const screen = await renderDir(<Receipt {...BASE} width="a4" title="تقرير Z" lines={[Z]} />, {
      dir,
    });
    const table = screen.getByRole('table', { name: 'الصندوق لكل عملة' });
    await expect.element(table).toBeVisible();
    await expect.element(screen.getByRole('columnheader', { name: 'دولار' })).toBeVisible();
    await expect.element(screen.getByRole('rowheader', { name: 'الفرق' })).toBeVisible();
    await expect.element(screen.getByRole('cell', { name: 'ناقص 20.00' })).toBeVisible();
    await screen.unmount();
  });

  it.each([
    [80, 24],
    [58, 21],
  ] as const)('on %s mm invites to WhatsApp at its foot (A-09-06)', async (width, size) => {
    const optIn = {
      link: 'https://wa.me/963930000418?text=%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83',
      phone: '0930 000 418',
      keyword: 'اشتراك',
    };
    const screen = await renderDir(<Receipt {...BASE} width={width} optIn={optIn} />, { dir });
    const invite = one('[data-slot="paper-invite"]');
    const code = one('[data-slot="qr-code"]', invite);
    expect(code.getBoundingClientRect().width).toBeCloseTo(mm(size), 0);
    expect(invite.textContent).toContain('أرسل «اشتراك» إلى 0930 000 418');
    expect(screen.container.textContent.trim().endsWith(invite.textContent)).toBe(true);
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('is ink on white in the dark theme too', async () => {
    const screen = await renderDir(<Receipt {...BASE} />, { dir, theme: 'dark' });
    const root = one('[data-slot="receipt"]');
    expect(getComputedStyle(root).backgroundColor).toBe(tokenColor('--shifa-color-scan-bg', root));
    expect(getComputedStyle(root).color).toBe(tokenColor('--shifa-color-scan-fg', root));
    await screen.unmount();
  });

  it.each(['light', 'dark'] as const)('is axe-clean in %s', async (theme) => {
    const screen = await renderDir(<Receipt {...BASE} copyAt="11:20" lines={[...LINES, Z]} />, {
      dir,
      theme,
    });
    await expectAxeClean(screen.container);
    await screen.unmount();
  });
});

describe('receiptPrintCss', () => {
  it('sizes a roll to the receipt and names A5 and A4; Chrome keeps the rule', () => {
    expect(receiptPrintCss('a5')).toContain('@page { size: A5; margin: 0; }');
    expect(receiptPrintCss('a4')).toContain('@page { size: A4; margin: 0; }');
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(receiptPrintCss(80, 151.2));
    const page = [...sheet.cssRules].find((r) => r instanceof CSSPageRule);
    expect(page?.style.getPropertyValue('size')).toBe('80mm 152mm');
    expect(page?.style.getPropertyValue('margin')).toBe('0px');
  });
});
