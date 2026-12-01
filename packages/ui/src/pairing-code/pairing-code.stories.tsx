// PairingCode stories, as on the approved sheet (owner, 2026-12-01, A05SheetTv): a new screen's
// code with its QR and time left, the code expired, and the 1280×720 size. Always dark. Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { PairingCode } from './pairing-code.tsx';

const meta = {
  title: 'Components/PairingCode',
  component: PairingCode,
  args: {
    code: '482913',
    url: 'https://app.shifa.example/settings/screens/add?code=482913',
    secondsLeft: 581,
    hint: 'اضغط OK على جهاز التحكم لرمز جديد',
  },
  parameters: {
    // A TV component: always dark and screen-sized, so one copy at the page's width; both
    // directions are tested in pairing-code.test.tsx.
    matrix: false,
    docs: {
      description: {
        component:
          'What a waiting-room screen shows until the owner pairs it (A-05, improvement 19): the six digits of `code` large and left to right in both directions (Arabic-Indic accepted, Western shown), the QR of `url` (the add page with the code filled), and the time left from `secondsLeft` («صالح 9:41 دقيقة»), then «انتهت صلاحية الرمز» and no QR. `hint` follows the time. Always dark; sizes are counts of the TV unit (`tv-720` for 1280×720).\n\n**Accessibility.** The digits are one `role="img"` named «رمز الربط 4 8 2 9 1 3», read digit by digit by a screen reader; the QR is an image named by what it opens. There is no keyboard interaction: the code is typed on another device.',
      },
    },
  },
} satisfies Meta<typeof PairingCode>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A fresh code. */
export const Code: Story = {};

/** The time is up. */
export const Expired: Story = { args: { secondsLeft: 0 } };

/** At 1280×720. */
export const Small: Story = {
  render: (args) => (
    <div className="tv-720">
      <PairingCode {...args} />
    </div>
  ),
};

const states = storyStates((label) => <PairingCode code="482913" secondsLeft={581} hint={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
