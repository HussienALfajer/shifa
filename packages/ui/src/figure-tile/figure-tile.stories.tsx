// Figure tile stories, as on the approved sheet (owner, 2026-12-24, A12SheetComponents). Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { FigureTile, FigureTiles } from './figure-tile.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/FigureTile',
  component: FigureTile,
  parameters: {
    docs: {
      description: {
        component:
          'One figure of a report: its name, the figure, how it moved since the period before and what it was. The arrow carries no judgement, so it has no colour. Pass the words ready to read: the tile works nothing out. `FigureTiles` sets them side by side, two on a phone’s line.\n\n**Accessibility.** With `onOpen` the tile is a button named by all its text and pressed with Enter or Space; without it, plain text and no Tab stop. The arrow is decorative, so a screen reader hears the change as written («أعلى بـ»، «أقل بـ»).',
      },
    },
  },
  args: { label: 'التحصيل', value: '6,917.95 دولار' },
} satisfies Meta<typeof FigureTile>;

export default meta;
type Story = StoryObj<typeof meta>;

function Sheet() {
  const rtl = useDirection() === 'rtl';
  const usd = (n: string) => (rtl ? `${n} دولار` : `USD ${n}`);
  return (
    <FigureTiles>
      <FigureTile
        label={rtl ? 'التحصيل' : 'Collected'}
        value={usd('6,917.95')}
        change={{ trend: 'up', text: rtl ? 'أعلى بـ 39.5 بالمئة' : 'Up 39.5 %' }}
        captions={[rtl ? `كان ${usd('4,957.83')}` : `Was ${usd('4,957.83')}`]}
        onOpen={nothing}
      />
      <FigureTile
        label={rtl ? 'الملغى' : 'Voided'}
        value={usd('109.96')}
        change={{ trend: 'down', text: rtl ? 'أقل بـ 13.4 بالمئة' : 'Down 13.4 %' }}
        captions={[rtl ? `كان ${usd('127.03')}` : `Was ${usd('127.03')}`]}
        onOpen={nothing}
      />
      <FigureTile
        label={rtl ? 'الخصم' : 'Discounts'}
        value={usd('34.31')}
        change={{ trend: 'none', text: rtl ? 'لا مقارنة' : 'Nothing to compare' }}
        captions={[rtl ? `كان ${usd('0.00')}` : `Was ${usd('0.00')}`]}
      />
    </FigureTiles>
  );
}

/** Up, down, and with nothing to compare (this one opens no rows). */
export const Tiles: Story = { render: () => <Sheet /> };

const states = storyStates((label) => (
  <FigureTile
    label={label}
    value="6,917.95"
    change={{ trend: 'up', text: label }}
    captions={[label]}
    onOpen={nothing}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
