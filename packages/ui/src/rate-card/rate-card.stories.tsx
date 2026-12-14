// RateCard stories, as on the approved sheet (owner, 2026-12-11, A06SheetRateCard): the card fresh
// (reception), a rate that starts later (accounts), old, none today (accounts), offline, the branch
// rate (Azaz), quick convert, 358 px; the strip fresh, old, offline and none. Every story renders in
// the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS } from '../../test/fixtures.ts';
import { RateCard, type RateCardProps, type RateCardRate } from './rate-card.tsx';

const BY = DOCTORS[1]?.name.replace(/^د\.\s*/, '') ?? '';
const SINCE = `من 09:05 اليوم · ${BY}`;
const SYP: RateCardRate = {
  currency: 'SYP',
  name: 'ليرة سورية جديدة',
  symbol: 'ل.س',
  receive: '145.25',
  give: '144.50',
  since: SINCE,
};
const TRY: RateCardRate = {
  currency: 'TRY',
  name: 'ليرة تركية',
  symbol: 'ل.ت',
  receive: '41.80',
  give: '41.80',
  since: SINCE,
};
const FRESH: RateCardProps = {
  branch: 'فرع الشهباء',
  base: 'دولار أمريكي',
  baseUnit: 'دولار',
  asOf: 'الآن 10:40',
  rates: [SYP, TRY],
  cross: 'الليرة التركية عبر الدولار ≈ 3.47 ل.س',
  footnote: 'تُدخلها المحاسبة يدويًا، عدة مرات في اليوم إن لزم. الباقي يُعطى بسعر «نعطي».',
  stripMeta: `من 09:05 · ${BY}`,
  onDetails: () => undefined,
};
const NONE: RateCardProps = {
  ...FRESH,
  state: 'none',
  asOf: 'الآن 08:40',
  notice: {
    title: 'لا سعر لليوم بعد:',
    text: 'القبض بالليرة السورية والتركية موقوف حتى يُدخَل سعر اليوم؛ القبض بالدولار يعمل.',
  },
  rates: [
    { ...SYP, unusable: true, since: 'آخر سعر: أمس 17:40 · لا يُستعمل اليوم' },
    { ...TRY, unusable: true, since: 'آخر سعر: أمس 17:40 · لا يُستعمل اليوم' },
  ],
  stripMeta: 'آخر سعر أمس 17:40',
  onManage: () => undefined,
};
const STALE: RateCardProps = {
  ...FRESH,
  state: 'stale',
  asOf: 'الآن 17:20',
  notice: {
    title: 'آخر سعر منذ 8 ساعات:',
    text: 'تجاوز حد العيادة (8 ساعات، دوام واحد). الدفع يعمل بهذا السعر؛ تأكّد منه قبل قبض مبلغ كبير.',
  },
  stripMeta: 'من 09:05 · منذ 8 س',
};
const OFFLINE: RateCardProps = {
  ...FRESH,
  state: 'offline',
  asOf: 'دون اتصال · آخر مزامنة 10:28',
  notice: {
    title: 'يعمل البيع دون اتصال بآخر سعر وصل لهذا الجهاز:',
    text: 'سعر 09:05. يُطبع على الإيصال «دون اتصال · سعر آخر مزامنة 09:05».',
  },
  stripMeta: 'دون اتصال · سعر الساعة 09:05',
};
const CONVERT: RateCardProps['convert'] = {
  currencies: [
    { value: 'SYP', label: 'ل.س' },
    { value: 'TRY', label: 'ل.ت' },
    { value: 'USD', label: 'دولار' },
  ],
  defaultAmount: 1500,
  defaultCurrency: 'SYP',
  defaultOpen: true,
  result: (amount) =>
    amount === null
      ? []
      : [
          { value: (amount / 145.25).toFixed(2), symbol: 'دولار' },
          { value: ((amount / 145.25) * 41.8).toFixed(2), symbol: 'ل.ت' },
        ],
  footnote: 'التحويل بسعر القبض، للاطلاع فقط. المبلغ المطلوب نقدًا يُقرَّب في نافذة الدفع.',
};

const meta = {
  title: 'Components/RateCard',
  component: RateCard,
  args: FRESH,
  parameters: {
    // The card is a region named «أسعار اليوم»; the matrix draws it eight times. A page has one,
    // and rate-card.test.tsx keeps the WCAG rules on.
    a11y: { config: { rules: [{ id: 'landmark-unique', enabled: false }] } },
    docs: {
      description: {
        component:
          'Today’s exchange rates «أسعار اليوم» (A-06). `variant` `card` (default) on «الحسابات»: the head (`branch`, `base`, `asOf`, the `state` as a badge: `fresh`, `stale`, `none`, `offline`), the `notice` in the state’s tone, a tile per entry of `rates` (the receive rate large «لكل `baseUnit`», receive and give when they differ, `since`, a later rate in `next`, «سعر الفرع» with `branchRate`, struck through when `unusable`), «تحويل سريع» opening the `convert` panel (the screen computes `result`), `onManage` (accounts; «أدخل سعر اليوم» as primary when there is none) and the footer (`cross`, `footnote`). `variant` `strip` on «الدور اليوم»: one line with `stripMeta` and «التفاصيل» (`onDetails`). Numbers arrive formatted.\n\n**Accessibility.** The card is a region named «أسعار اليوم» with an `h2` (`headingLevel`); the strip is a `role="group"` with the same name. The state is a word in a badge, never colour alone; a rate that cannot be used is struck through and the notice says why. Tab reaches «تحويل سريع» (`aria-expanded`, `aria-controls` the panel), the edit button, then the converter’s amount and currency; the result is an `output` that screen readers announce politely.',
      },
    },
  },
} satisfies Meta<typeof RateCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Up to date, as reception sees it. */
export const Fresh: Story = {};

/** A rate that starts later, as accounts see it. */
export const NextRate: Story = {
  args: {
    ...FRESH,
    onManage: () => undefined,
    rates: [{ ...SYP, next: 'سعر جديد من الساعة 12:30، نقبض 146.00 ونعطي 145.20' }, TRY],
  },
};

/** Older than the clinic's limit. */
export const Stale: Story = { args: STALE };

/** No rate today (accounts). */
export const NoRate: Story = { args: NONE };

/** Offline, on the device's last rate. */
export const Offline: Story = { args: OFFLINE };

/** The branch's own rate (Azaz). */
export const BranchRate: Story = {
  args: {
    ...FRESH,
    branch: 'فرع اعزاز',
    cross: undefined,
    rates: [
      {
        ...TRY,
        receive: '41.50',
        give: '41.30',
        branchRate: true,
        clinicRate: '41.80',
        since: `سعر خاص بالفرع من 08:50 · ${BY}`,
      },
    ],
  },
};

/** A mixed day (OD-210): the pound fresh, the lira old; the card takes the worst tile. */
export const MixedDay: Story = {
  args: {
    ...FRESH,
    asOf: 'الآن 17:20',
    notice: { title: 'سعر الليرة التركية قديم:', text: 'آخر سعر منذ 9 ساعات.' },
    rates: [SYP, { ...TRY, state: 'stale', since: `من 08:10 اليوم · ${BY}` }],
  },
};

/** A mixed day (OD-210): no lira rate today, the pound usable. */
export const MixedNone: Story = {
  args: {
    ...FRESH,
    cross: undefined,
    notice: { title: 'لا سعر لليوم بعد:', text: 'القبض بالليرة التركية موقوف حتى يُدخَل سعرها.' },
    rates: [SYP, { ...TRY, state: 'none', since: 'آخر سعر: أمس 17:40 · لا يُستعمل اليوم' }],
    onManage: () => undefined,
  },
};

/** The quick converter open. */
export const Convert: Story = { args: { ...FRESH, convert: CONVERT } };

/** The strip on «الدور اليوم», in each state. */
export const Strip: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <RateCard {...FRESH} variant="strip" />
      <RateCard {...STALE} variant="strip" />
      <RateCard {...OFFLINE} variant="strip" />
      <RateCard {...NONE} variant="strip" />
    </div>
  ),
};

/** A 358 px phone. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div className="flex flex-col gap-3" style={{ width: 358 }}>
      <RateCard {...FRESH} convert={CONVERT} />
      <RateCard {...FRESH} variant="strip" />
    </div>
  ),
};

const states = storyStates((label) => (
  <RateCard {...FRESH} branch={label} rates={[{ ...SYP, name: label, since: label }]} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
