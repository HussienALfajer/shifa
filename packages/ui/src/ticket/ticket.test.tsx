// Ticket «تذكرة الدور» (A-05-01, sheet A05SheetTicket, approved by the owner 2026-12-01; spec
// criterion 14, spike S3): the queue ticket printed on the thermal roll through the browser, at
// true scale: printable 72 mm on an 80 mm roll, 48 mm on 58 mm. Clinic and branch, «مؤقت»
// reverse-boxed when made offline, «نسخة» on a reprint, the number large, the doctor or room,
// «قبلك» and the expected time with «~», the QR (30 mm, 26 mm), the scan line, the print date
// and the 10 mm tear-off block. No name, phone or file number. Ink on white in both themes.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { Ticket, type TicketProps, ticketPrintCss } from './ticket.tsx';

/** The one element `selector` finds in `scope`; a missing one fails the test. */
function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
const BASE: TicketProps = {
  clinic: 'مجمع النجار الطبي',
  branch: 'فرع الشهباء',
  number: 14,
  label: 'العيادة 3',
  ahead: 2,
  eta: '10:40',
  url: 'https://q.shifa.example/t/Qm7xK2pV9cR4sLw8Zt1bNa',
  printedAt: '02/12/2026 · 10:22',
};

/** Who never wrote to the clinic (A-09-06, drawing `A09Papers`). */
const OPT_IN = {
  link: 'https://wa.me/963900000418?text=%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83',
  phone: '0900 000 418',
  keyword: 'اشتراك',
};

const root = () => one('[data-slot="ticket"]');
/** Millimetres in CSS pixels (96 dpi). */
const mm = (n: number) => (n * 96) / 25.4;

describe.each(DIRS)('Ticket in a %s page', (dir) => {
  it('is one image named by what it says; always Arabic, right to left', async () => {
    const screen = await renderDir(<Ticket {...BASE} />, { dir });
    const img = screen.getByRole('img', { name: /تذكرة الدور 14/ });
    await expect.element(img).toBeVisible();
    expect(img.element().getAttribute('aria-label')).toBe(
      'تذكرة الدور 14 · العيادة 3 · قبلك 2 · الوقت المتوقع 10:40',
    );
    expect(root().dir).toBe('rtl');
    expect(root().lang).toBe('ar');
    const text = root().textContent;
    for (const part of [
      'مجمع النجار الطبي',
      'فرع الشهباء',
      'رقمك',
      '14',
      'قبلك',
      '~10:40',
      '02/12/2026 · 10:22',
    ])
      expect(text).toContain(part);
    expect(text).toContain('امسح الرمز لمتابعة دورك من هاتفك');
    expect(text).not.toContain('مؤقت');
    expect(text).not.toContain('نسخة');
    await screen.unmount();
  });

  it.each([
    [80, 72, 30],
    [58, 48, 26],
  ] as const)('on %i mm paper it is %i mm wide with a %i mm QR', async (width, printable, qr) => {
    const screen = await renderDir(<Ticket {...BASE} width={width} />, { dir });
    expect(root().getBoundingClientRect().width).toBeCloseTo(mm(printable), 0);
    const code = one('[data-slot="qr-code"]', root());
    expect(code.getBoundingClientRect().width).toBeCloseTo(mm(qr), 0);
    const tear = one('[data-slot="ticket-tear"]', root());
    expect(tear.getBoundingClientRect().height).toBeCloseTo(mm(10), 0);
    await screen.unmount();
  });

  it('the number is smaller on 58 mm paper than on 80 mm', async () => {
    const wide = await renderDir(<Ticket {...BASE} width={80} />, { dir });
    const big = Number.parseFloat(
      getComputedStyle(one('[data-slot="ticket-number"]', root())).fontSize,
    );
    await wide.unmount();
    const narrow = await renderDir(<Ticket {...BASE} width={58} />, { dir });
    const small = Number.parseFloat(
      getComputedStyle(one('[data-slot="ticket-number"]', root())).fontSize,
    );
    expect(small).toBeLessThan(big);
    expect(big).toBeGreaterThan(48);
    await narrow.unmount();
  });

  it('offline it says «مؤقت» reverse-boxed and that the number may change', async () => {
    const screen = await renderDir(<Ticket {...BASE} variant="provisional" />, { dir });
    const box = one('[data-slot="ticket-provisional"]', root());
    expect(box.textContent).toBe('مؤقت');
    expect(getComputedStyle(box).backgroundColor).toBe(tokenColor('--shifa-color-scan-fg', box));
    expect(getComputedStyle(box).color).toBe(tokenColor('--shifa-color-scan-bg', box));
    expect(root().textContent).toContain('قد يتغيّر الرقم بعد عودة الاتصال');
    expect(root().getAttribute('aria-label')).toContain('مؤقت');
    await screen.unmount();
  });

  it('a reprint says «نسخة» with its time', async () => {
    const screen = await renderDir(<Ticket {...BASE} variant="copy" copyAt="10:58" />, { dir });
    expect(root().textContent).toContain('نسخة · 10:58');
    await screen.unmount();
  });

  it.each(['light', 'dark'] as const)(
    'is ink on white in %s, as the printer prints',
    async (theme) => {
      const screen = await renderDir(<Ticket {...BASE} />, { dir, theme });
      const el = root();
      expect(getComputedStyle(el).backgroundColor).toBe('rgb(255, 255, 255)');
      expect(getComputedStyle(el).color).toBe(tokenColor('--shifa-color-scan-fg', el));
      await screen.unmount();
    },
  );

  it('prints in the print family (Vazirmatn where loaded)', async () => {
    const screen = await renderDir(<Ticket {...BASE} />, { dir });
    expect(getComputedStyle(root()).fontFamily).toContain('Vazirmatn');
    await screen.unmount();
  });

  it.each([
    [80, 30, 24],
    [58, 26, 21],
  ] as const)(
    'on %s mm invites to WhatsApp under the queue’s own larger code',
    async (width, queue, invite) => {
      const screen = await renderDir(<Ticket {...BASE} width={width} optIn={OPT_IN} />, { dir });
      const codes = [...root().querySelectorAll('[data-slot="qr-code"]')];
      expect(codes).toHaveLength(2);
      const [own, asks] = codes.map((c) => c.getBoundingClientRect());
      expect(own?.width).toBeCloseTo(mm(queue), 0);
      expect(asks?.width).toBeCloseTo(mm(invite), 0);
      expect(asks?.top).toBeGreaterThan(own?.bottom ?? 0);
      expect(one('[data-slot="paper-invite"]', root()).textContent).toContain(
        'أرسل «اشتراك» إلى 0900 000 418',
      );
      expect(root().scrollWidth).toBeLessThanOrEqual(root().clientWidth);
      await screen.unmount();
    },
  );

  it('without a link the QR is not drawn and no scan line is shown', async () => {
    const noUrl = { ...BASE, url: undefined };
    const screen = await renderDir(<Ticket {...noUrl} />, { dir });
    expect(root().querySelector('[data-slot="qr-code"]')).toBeNull();
    expect(root().textContent).not.toContain('امسح الرمز');
    await screen.unmount();
  });

  it.each(['light', 'dark'] as const)('is axe-clean in %s', async (theme) => {
    const screen = await renderDir(
      <div className="flex gap-4">
        <Ticket {...BASE} />
        <Ticket {...BASE} width={58} variant="provisional" />
      </div>,
      { dir, theme },
    );
    await expectAxeClean(document.body);
    await screen.unmount();
  });
});

describe('ticketPrintCss', () => {
  /** The `size` of the page rule as the browser keeps it (an invalid value is dropped). */
  function pageSize(css: string): string {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    const rule = [...(style.sheet?.cssRules ?? [])].find((r) => r instanceof CSSPageRule);
    const size = rule instanceof CSSPageRule ? rule.style.getPropertyValue('size') : '';
    const margin = rule instanceof CSSPageRule ? rule.style.getPropertyValue('margin') : '';
    style.remove();
    return `${size} / ${margin}`;
  }

  it('sizes the page to the roll and the ticket with no margin, and hides the screen frame', () => {
    expect(pageSize(ticketPrintCss(80, 150))).toBe('80mm 150mm / 0px');
    expect(pageSize(ticketPrintCss(58, 140))).toBe('58mm 140mm / 0px');
    expect(ticketPrintCss(80, 150)).toContain('@media print');
  });
});
