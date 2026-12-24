// ImageUploadField stories, as on the approved sheet (owner, 2026-12-23, A08SheetComponents): every
// state, a phone's width, and the text states.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { ImageUploadField, type ImageUploadFieldProps } from './image-upload-field.tsx';

const signature = (ink: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><path d="M14 46c10-28 20-32 22-14s-8 26-2 12 18-22 22-8 6 10 14-4 12-6 14 2 14 4 24-6" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  )}`;
const nothing = () => undefined;
const BASE: ImageUploadFieldProps = {
  label: 'صورة التوقيع',
  hint: 'PNG أو JPEG أو WebP، حتى 2 م.ب.',
  state: 'set',
  value: signature('black'),
  onPick: nothing,
  onRemove: nothing,
};

const meta = {
  title: 'Components/ImageUploadField',
  component: ImageUploadField,
  args: BASE,
  parameters: {
    docs: {
      description: {
        component:
          'One picture that a paper carries: a logo, a signature or a stamp. `value` is the address of the picture as it will be printed. `state` says how it stands: `empty`, `uploading` (`progress`, 0 to 100), `set`, `faint` (it may not show on paper; say so beside the field), `refused` (`error` says why and what to do) and `disabled` (read only or offline; the picture is still seen). The caller checks and sends the file it gets from `onPick`. `words` changes the buttons’ words where they do not agree with the label («بدّله» for «الشعار»). For files of a chart use UploadRow.\n\n**Accessibility.** A group named by its label. The buttons are named with it too («بدّلها: صورة التوقيع»), reached with Tab and pressed with Enter or Space; the hint and a refusal describe the first. A refusal is an alert with an icon and words, never colour alone. The start of an upload is announced once and not each percent. The picture stands on white in both themes.',
      },
    },
  },
} satisfies Meta<typeof ImageUploadField>;

export default meta;
type Story = StoryObj<typeof meta>;

const REFUSED = 'الملف SVG، ولا نقبله. احفظه PNG ثم ارفعه.';

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <ImageUploadField {...BASE} state="empty" value={undefined} />
      <ImageUploadField {...BASE} state="uploading" progress={64} />
      <ImageUploadField {...BASE} />
      <ImageUploadField {...BASE} state="faint" value={signature('silver')} />
      <ImageUploadField {...BASE} state="refused" value={undefined} error={REFUSED} />
      <ImageUploadField {...BASE} state="disabled" />
    </div>
  ),
};

/** A 358 px phone. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div className="flex flex-col gap-3" style={{ width: 358 }}>
      <ImageUploadField {...BASE} />
      <ImageUploadField {...BASE} state="refused" value={undefined} error={REFUSED} />
    </div>
  ),
};

const states = storyStates((label) => (
  <ImageUploadField {...BASE} label={label} hint={label} state="refused" error={label} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
