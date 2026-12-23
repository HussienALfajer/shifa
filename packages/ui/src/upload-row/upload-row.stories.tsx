// UploadRow stories, as on the approved sheet (owner, 2026-12-16, A07SheetUpload): every state, a
// phone's width, and the text states. Every story renders in the eight combinations of direction ×
// theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { UploadRow, type UploadRowProps } from './upload-row.tsx';

/** A drawn stand-in for a photo: no real image in the repository. */
const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="gray"/><circle cx="2" cy="1.5" r="1" fill="silver"/></svg>',
)}`;
const nothing = () => undefined;
const PHOTO: UploadRowProps = {
  fileName: 'IMG_20261216_0412.jpg',
  state: 'ready',
  thumbnail: PICTURE,
  size: '4032×3024 · 6.1 MB',
  resized: '2560×1920 · 1.2 MB',
  onRemove: nothing,
  onRotate: nothing,
  onRetry: nothing,
};
const PDF: UploadRowProps = {
  fileName: 'lab-result.pdf',
  state: 'ready',
  pages: 3,
  size: '0.8 MB',
  onRemove: nothing,
  onRetry: nothing,
};

const meta = {
  title: 'Components/UploadRow',
  component: UploadRow,
  args: PHOTO,
  parameters: {
    docs: {
      description: {
        component:
          'One file on its way to a chart. `state` gives its words, its colour and the actions it allows: `ready`, `uploading` (`progress`, 0 to 100), `paused` (the connection was cut; it goes on by itself), `queued` (kept on this device), `failed` (`onRetry`), `done`, `rejected_size` and `rejected_type`. `message` replaces the words (the limit in «أكبر من 20 MB»). `size` is the file as chosen and `resized` what it became in the browser; `pages` makes it a PDF. `thumbnail` is an object URL from the caller; `onRotate` turns a ready picture; `onRemove` removes the file, or stops it while it uploads.\n\n**Accessibility.** A group named by the file. Each action is a button named with the file («أزل الملف: lab.pdf»), reached with Tab and pressed with Enter or Space. The bar is a progressbar with its value. A screen reader hears a change of state once, politely, and not each percent. A refusal has an icon and words, never colour alone.',
      },
    },
  },
} satisfies Meta<typeof UploadRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <UploadRow {...PHOTO} />
      <UploadRow {...PHOTO} state="uploading" progress={45} />
      <UploadRow {...PHOTO} state="paused" progress={60} />
      <UploadRow {...PDF} state="queued" />
      <UploadRow {...PDF} state="failed" progress={80} />
      <UploadRow {...PDF} state="done" onRemove={undefined} />
      <UploadRow {...PDF} state="rejected_size" size="24 MB" message="أكبر من 20 MB" />
      <UploadRow
        fileName="scan.tiff"
        state="rejected_type"
        message="صيغة غير مدعومة: استعمل JPEG أو PNG أو WebP أو PDF"
        onRemove={nothing}
      />
    </div>
  ),
};

/** A 358 px phone. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div className="flex flex-col gap-3" style={{ width: 358 }}>
      <UploadRow {...PHOTO} fileName="IMG_20261216_104512_burst_0412.jpg" />
      <UploadRow {...PDF} fileName="نتيجة تحليل الدم الشامل لهذا الشهر.pdf" />
      <UploadRow {...PDF} state="failed" progress={80} />
    </div>
  ),
};

const states = storyStates((label) => (
  <UploadRow {...PDF} fileName={`${label}.pdf`} state="failed" progress={80} message={label} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
