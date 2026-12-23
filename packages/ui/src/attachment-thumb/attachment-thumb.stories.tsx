// AttachmentThumb stories, as on the approved sheet (owner, 2026-12-16, A07SheetUpload): a picture,
// a PDF, added after signing, hidden, selected, loading, and the text states. Every story renders
// in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS } from '../../test/fixtures.ts';
import { AttachmentThumb, type AttachmentThumbProps } from './attachment-thumb.tsx';

/** A drawn stand-in for a photo: no real image in the repository. */
const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="gray"/><circle cx="2" cy="1.5" r="1" fill="silver"/></svg>',
)}`;
const PHOTO: AttachmentThumbProps = {
  kind: 'image',
  src: PICTURE,
  type: 'صورة سريرية',
  date: '16/12/2026',
  by: DOCTORS[0]?.name ?? '',
};
const PDF: AttachmentThumbProps = {
  kind: 'pdf',
  type: 'نتيجة مخبر',
  date: '14/12/2026',
  by: DOCTORS[1]?.name ?? '',
  pages: 3,
};

const meta = {
  title: 'Components/AttachmentThumb',
  component: AttachmentThumb,
  args: PHOTO,
  parameters: {
    docs: {
      description: {
        component:
          'One attachment of a chart, in the gallery or on a visit. `kind` is `image` or `pdf` (with its `pages`), `src` the small picture’s short-lived link from the screen; without one, or once it no longer loads, a file icon stands there. `type`, `date` and `by` say what it is, `title` what it was called. `addedAfterSigning` and `hidden` add their words; `selected` marks the one open in the viewer; `loading` shows a skeleton. `onOpen` opens it: the screen reads the file again there, and the card never keeps a picture.\n\n**Accessibility.** A button named by its type, date, author and marks; Tab reaches it, Enter or Space opens it. The picture is hidden from screen readers, because the words name it. The selected card is told as the current one. While loading it is a busy status with nothing to press.',
      },
    },
  },
} satisfies Meta<typeof AttachmentThumb>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <AttachmentThumb {...PHOTO} />
      <AttachmentThumb {...PDF} />
      <AttachmentThumb {...PHOTO} addedAfterSigning />
      <AttachmentThumb {...PHOTO} hidden />
      <AttachmentThumb {...PDF} selected />
      <AttachmentThumb {...PHOTO} loading />
    </div>
  ),
};

const states = storyStates((label) => (
  <div className="w-(--shifa-size-popover) max-w-full">
    <AttachmentThumb {...PDF} type={label} title={label} by={label} addedAfterSigning />
  </div>
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
