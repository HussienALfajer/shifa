// Receipt stories, as on the approved sheet (owner, 2026-12-11, A06SheetReceipt): the receipt on
// 80 and 58 mm, a reprint, offline with a provisional number, part payment, refund, the invoice on
// A5 and the Z report on 80 mm and A4. Ink on white in every theme, as the printer prints. Every
// story renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS, PATIENT, people } from '../../test/fixtures.ts';
import { Receipt, type ReceiptLine, type ReceiptProps } from './receipt.tsx';

const [cashier, accounts] = people(2, { seed: 23 }).map((p) => p.name);
/** An invented clinic's logo in one colour, drawn for the stories. */
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgAQMAAADYVuV7AAAABlBMVEX///8Pdm6N8QZsAAABFklEQVR42sWUzQ3DIAyFHXHgyAiMwmjpaBklI+TIAcXVs0PJi5qotyLl5wNjDDxb5LnN+/hPqtsYUP0MBVXVZVgNuwJoB6g1/58cXgZRdQmq6zG/iuTDQ4bbgB5zZl7cnX+8a3LrZO6C+4kWUPAVJoOoIrmKmEHaEZDIjKm5ORQshBcAnVI2hwSYV4eIncMlICAELAOY7PnAyzoMYBL2DvPCEFuHsl6gdsirpAGbpK1DukAeUDHtgPgM2a+kxiplQJOydAiA4tD+B+dwzoHSFn7d9vmo7k+UDp6u5P7m7m+bREFyISGxxEh8JEsSLEmZRE7yp8SglKFkojTjBKTUpKSldKZEpxLAxYHKBhUUKjVchKg8fW1vKGzQpB7GoAUAAAAASUVORK5CYII=';
const PATIENT_ROW: ReceiptLine = {
  kind: 'row',
  label: 'المريض',
  value: `${PATIENT.name} · ملف 10233`,
};
const RATES: ReceiptLine = {
  kind: 'note',
  text: 'أسعار الساعة 09:05: الدولار، نقبض 145.25 ل.س ونعطي 144.50؛ التركية 41.80 لكل دولار.',
};
const THANKS: ReceiptLine = { kind: 'note', text: 'شكرًا لزيارتكم.' };
const ITEMS: ReceiptLine[] = [
  { kind: 'row', label: 'معاينة', value: '1,500.00 ل.س' },
  { kind: 'row', label: 'صورة شعاعية ذروية', value: '726.25 ل.س' },
  { kind: 'detail', text: '5.00 دولار بسعر القبض 145.25' },
  { kind: 'row', label: 'المجموع', value: '2,226.25 ل.س', strong: true },
  { kind: 'rule' },
  { kind: 'section', text: 'المقبوض' },
];
const head = (invoice: string, at: string): ReceiptLine[] => [
  { kind: 'row', label: 'الفاتورة', value: invoice },
  { kind: 'row', label: 'التاريخ', value: at },
  { kind: 'row', label: 'الكاشير', value: cashier ?? '' },
  PATIENT_ROW,
  { kind: 'rule' },
];
const PAID: ReceiptLine[] = [
  ...head('2026-000184', '2 كانون الأول 2026 · 10:52'),
  ...ITEMS,
  { kind: 'row', label: 'دولار أمريكي', value: '10 دولار' },
  { kind: 'detail', text: 'بسعر 145.25، يعادل 1,452.50 ل.س' },
  { kind: 'row', label: 'ليرة سورية', value: '800 ل.س' },
  { kind: 'row', label: 'الباقي المُعطى', value: '30 ل.س' },
  { kind: 'row', label: 'فرق تقريب', value: '3.75 ل.س' },
  { kind: 'row', label: 'المتبقي على الفاتورة', value: 'لا شيء', strong: true },
  { kind: 'rule' },
  RATES,
  THANKS,
];
const BASE: ReceiptProps = {
  clinic: 'مجمع النجار الطبي',
  branch: 'فرع الشهباء · حلب',
  title: 'إيصال',
  number: '2026-000185',
  lines: PAID,
};
const PARTIAL: ReceiptLine[] = [
  ...head('2026-000184', '2 كانون الأول 2026 · 10:52'),
  ...ITEMS,
  { kind: 'row', label: 'ليرة سورية', value: '1,500 ل.س' },
  { kind: 'row', label: 'المتبقي على الفاتورة', value: '726.25 ل.س', strong: true },
  { kind: 'detail', text: 'يعادل الآن 5.00 دولار · 209.00 ل.ت' },
  { kind: 'row', label: 'القسط القادم', value: '2 كانون الثاني 2027' },
  { kind: 'rule' },
  RATES,
  THANKS,
];
const REFUND: ReceiptLine[] = [
  { kind: 'row', label: 'الفاتورة', value: '2026-000184' },
  { kind: 'row', label: 'التاريخ', value: '2 كانون الأول 2026 · 11:40' },
  { kind: 'row', label: 'من أعاد', value: accounts ?? '' },
  PATIENT_ROW,
  { kind: 'row', label: 'السبب', value: 'خدمة لم تُقدَّم' },
  { kind: 'rule' },
  { kind: 'section', text: 'المُعاد' },
  { kind: 'row', label: 'دولار أمريكي', value: '10 دولار' },
  { kind: 'row', label: 'ليرة سورية', value: '770 ل.س' },
  { kind: 'row', label: 'يعادل', value: '15.30 دولار', strong: true },
  { kind: 'detail', text: 'كل ما دُفع على الفاتورة بعد الباقي.' },
  { kind: 'rule' },
  RATES,
  THANKS,
];
const INVOICE: ReceiptLine[] = [
  { kind: 'row', label: 'التاريخ', value: '2 كانون الأول 2026' },
  PATIENT_ROW,
  { kind: 'row', label: 'الطبيب', value: DOCTORS[0]?.name ?? '' },
  { kind: 'rule' },
  {
    kind: 'table',
    caption: 'الخدمات',
    head: ['الخدمة', 'السعر', 'المبلغ'],
    rows: [{ cells: ['زرعة سنية', '400.00 دولار', '400.00 دولار'] }],
  },
  { kind: 'rule' },
  { kind: 'row', label: 'المجموع', value: '400.00 دولار', strong: true },
  { kind: 'row', label: 'مدفوع', value: '200.00 دولار' },
  { kind: 'row', label: 'الباقي', value: '200.00 دولار', strong: true },
  { kind: 'detail', text: 'يعادل الآن 29,050.00 ل.س · 8,360.00 ل.ت. يبقى الدين بالدولار.' },
  { kind: 'section', text: 'خطة التقسيط' },
  { kind: 'row', label: 'دفعة أولى · 2 كانون الأول', value: '200.00 دولار · مقبوضة' },
  { kind: 'row', label: 'القسط 1 · 2 كانون الثاني 2027', value: '200.00 دولار · قادم' },
  { kind: 'rule' },
  RATES,
  THANKS,
];
const ROWS = [
  ['الافتتاحي', '5,000.00', '50.00', '500.00'],
  ['المبيعات', '14,220.00', '230.00', '1,700.00'],
  ['الاسترداد', '730.00', '10.00', '0.00'],
  ['المصروف', '1,500.00', '0.00', '0.00'],
  ['إلى الخزنة', '10,000.00', '200.00', '0.00'],
  ['المتوقع', '6,990.00', '70.00', '2,200.00'],
  ['المعدود', '6,980.00', '70.00', '2,180.00'],
];
const Z: ReceiptLine[] = [
  { kind: 'row', label: 'المدة', value: '2 كانون الأول 2026 · 08:32 حتى 17:52' },
  { kind: 'row', label: 'الموافقة', value: `${accounts ?? ''} · فرق الليرة التركية` },
  { kind: 'rule' },
  {
    kind: 'table',
    caption: 'الصندوق لكل عملة',
    head: ['', 'ل.س', 'دولار', 'ل.ت'],
    rows: [
      ...ROWS.map((cells) => ({ cells })),
      { cells: ['الفرق', 'ناقص 10.00', '0.00', 'ناقص 20.00'], strong: true },
    ],
  },
  { kind: 'rule' },
  { kind: 'row', label: 'فروق التقريب', value: '12.40 ل.س على العيادة' },
  { kind: 'row', label: 'تحويل / محفظة (خارج النقد)', value: '2,226.25 ل.س' },
  { kind: 'row', label: 'عدد الإيصالات', value: '23' },
  { kind: 'rule' },
  RATES,
];
const Z_PROPS: ReceiptProps = { ...BASE, title: `تقرير Z · صندوق ${cashier ?? ''}`, lines: Z };

const meta = {
  title: 'Components/Receipt',
  component: Receipt,
  args: BASE,
  parameters: {
    docs: {
      description: {
        component:
          'The printed receipt «الإيصال» (A-06, criteria 25 and 31) at true scale: `width` 80 (72 mm printable, default), 58 (48 mm), `a5` or `a4`. `clinic`, `branch`, «نسخة · طُبعت `copyAt`» and «دون اتصال · سعر آخر مزامنة `offlineRatesAt`» reverse-boxed, the `title` with its `number` (kept left to right), then `lines` top to bottom: `row` (label and value, `strong` for totals), `detail`, `section`, `rule`, `note` (the rates and their time at the foot) and `table` (the invoice’s services, the Z report per currency). One component for the receipt, part payment, refund, deposit, invoice and Z report: the screen builds the lines from the print route. Always Arabic, ink on white, in the print family; a roll ends with the 10 mm tear-off block. `receiptPrintCss(width, ticketHeightMm(el))` is the print page’s `@page` rule.\n\n**Accessibility.** A `role="document"` named by its `title`; no keyboard interaction, nothing inside takes focus. A table has a caption, column headers and row headers for screen readers. A screen shows it as a preview beside the print button, which is the control.',
      },
    },
  },
} satisfies Meta<typeof Receipt>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 80 mm, paid in two currencies with change and rounding. */
export const Paid: Story = {};

/** 58 mm. */
export const Narrow: Story = { args: { ...BASE, width: 58 } };

/** The clinic's logo above its name, in black (A-08 criterion 32). */
export const WithLogo: Story = { args: { ...BASE, logo: LOGO } };

/** 58 mm with the logo; a value that does not fit beside its label goes under it. */
export const NarrowWithLogo: Story = {
  args: {
    ...BASE,
    width: 58,
    logo: LOGO,
    lines: [
      { kind: 'row', label: 'القسط القادم بعد هذه الدفعة', value: '2 كانون الثاني 2027' },
      ...PAID,
    ],
  },
};

/** With the invitation to WhatsApp, for who never wrote to the clinic (A-09-06, `A09Papers`). */
export const Invite: Story = {
  args: {
    ...BASE,
    optIn: {
      link: 'https://wa.me/963930000418?text=%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83',
      phone: '0930 000 418',
      keyword: 'اشتراك',
    },
  },
};

/** A reprint. */
export const Copy: Story = { args: { ...BASE, copyAt: '11:20' } };

/** Made offline, with a provisional number. */
export const Offline: Story = {
  args: { ...BASE, title: 'إيصال مؤقت', number: '7', offlineRatesAt: '09:05' },
};

/** A part payment with what remains and the next installment. */
export const Partial: Story = {
  args: { ...BASE, title: 'إيصال', number: '2026-000186', lines: PARTIAL },
};

/** A refund, 80 mm. */
export const Refund: Story = {
  args: { ...BASE, title: 'إيصال استرداد', number: '2026-000188', lines: REFUND },
};

/** The invoice with its plan, A5. */
export const Invoice: Story = {
  args: { ...BASE, width: 'a5', title: 'فاتورة', number: '2026-000171', lines: INVOICE },
};

/** The Z report, 80 mm. */
export const ZReport: Story = { args: Z_PROPS };

/** The Z report, A4. */
export const ZReportA4: Story = { args: { ...Z_PROPS, width: 'a4' } };

const states = storyStates((label) => (
  <Receipt {...BASE} branch={label} lines={[{ kind: 'row', label, value: '10 دولار' }]} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
