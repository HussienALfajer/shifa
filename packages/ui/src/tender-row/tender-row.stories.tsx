// TenderRow stories, as on the approved sheet (owner, 2026-12-11, A06SheetTenderRow): empty, filled,
// the invoice currency, blocked (no rate today), another rate for this payment (accounts),
// transfer or wallet, and 358 px. Every story renders in the eight combinations of direction ×
// theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { TenderRow, type TenderRowProps } from './tender-row.tsx';

const USD: TenderRowProps = {
  name: 'دولار أمريكي',
  symbol: 'دولار',
  rateText: 'نقبض 145.25 ل.س لكل دولار',
  notes: [1, 5, 10, 20, 50, 100],
  full: 16,
};
const FILLED: TenderRowProps = { ...USD, defaultValue: 10, equivalent: 'يعادل 1,452.50 ل.س' };
const OVERRIDE: TenderRowProps = {
  ...FILLED,
  equivalent: 'يعادل 1,465.00 ل.س',
  override: {
    unit: 'ل.س لكل دولار',
    defaultRate: 146.5,
    defaultReason: 'market_moved',
    hint: 'أعلى من سعر اليوم بـ 0.86 بالمئة؛ الحد 3 بالمئة.',
  },
};
const SYP: TenderRowProps = {
  name: 'ليرة سورية جديدة',
  symbol: 'ل.س',
  rateText: 'عملة الفاتورة',
  notes: [50, 100, 200, 500],
  step: 10,
  full: 2230,
  defaultValue: 800,
  equivalent: 'يعادل 800.00 ل.س',
};
const TRANSFER: TenderRowProps = {
  name: 'تحويل / محفظة',
  symbol: 'ل.س',
  rateText: 'بالليرة السورية، دون تقريب',
  step: 0.25,
  defaultValue: 2226.25,
  equivalent: 'المبلغ كما هو',
  reference: { defaultValue: 'محفظة · 4471' },
};

const meta = {
  title: 'Components/TenderRow',
  component: TenderRow,
  args: USD,
  parameters: {
    docs: {
      description: {
        component:
          'One currency in the payment dialog «سطر القبض» (A-06). The head (`name`, `rateText`, the `equivalent` from the server’s preview), the amount (`value` with `onValueChange`, or `defaultValue`; `step` is the cash unit), a button per entry of `notes` (each adds that note) and «كاملًا» (`full`, the whole balance in this currency). `blocked` stops the field with its reason (no rate today); `override` adds the rate for this payment and its required reason (`market`, `agreed`, `other`; accounts only, the limit in `hint`); `reference` adds the transfer or wallet reference kept with the receipt.\n\n**Accessibility.** A `role="group"` named by the currency. Tab reaches the amount (a spinbutton named «المقبوض دولار»; Arabic-Indic digits are accepted), each note button (named «أضف 10 دولار»), «كاملًا», then the reference or the rate and its reason (a listbox: arrow keys, Enter). A blocked row says why in words.',
      },
    },
  },
} satisfies Meta<typeof TenderRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Empty. */
export const Empty: Story = {};

/** Filled, with its equivalent. */
export const Filled: Story = { args: FILLED };

/** The invoice currency. */
export const InvoiceCurrency: Story = { args: SYP };

/** Blocked: no rate today. */
export const Blocked: Story = { args: { ...USD, blocked: 'موقوف: لا سعر لليوم.' } };

/** Another rate for this payment (accounts). */
export const Override: Story = { args: OVERRIDE };

/** Transfer or wallet, with its reference. */
export const Transfer: Story = { args: TRANSFER };

/** A 358 px phone. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div className="flex flex-col gap-3" style={{ width: 358 }}>
      <TenderRow {...FILLED} />
      <TenderRow {...OVERRIDE} name="دولار (سعر آخر)" />
    </div>
  ),
};

const states = storyStates((label) => <TenderRow {...FILLED} name={label} rateText={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
