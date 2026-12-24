// DocumentPreview stories, as on the approved sheet (owner, 2026-12-23, A08SheetComponents). The
// paper here is a stand-in: the real one is the template that prints it.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DocumentPreview } from './document-preview.tsx';

function Sheet5({ text = 'وصفة طبية' }: { text?: string }) {
  return (
    <div className="flex h-full flex-col gap-4 p-9 font-print text-500">
      <strong className="border-b border-scan-fg pb-3 text-700">{text}</strong>
      <span>1 · حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام</span>
      <span>2 · كبسولة واحدة · مرة يوميًا · لمدة 14 يومًا</span>
    </div>
  );
}

const meta = {
  title: 'Components/DocumentPreview',
  component: DocumentPreview,
  args: { label: 'معاينة الوصفة', children: <Sheet5 /> },
  parameters: {
    docs: {
      description: {
        component:
          'The frame of a printed document as it will come out of the printer. `children` is the paper, the same template that prints it, filling the real `size` (`a5`, `a4`) in millimetres; the frame scales it to its own width, up to 360 px, or 560 px with `wide`. `caption` stands over it; `page`, `pages` and `onPageChange` turn the pages; `blackWhite` shows what a black printer gives; `loading` holds the paper’s place; `error` says what still works. The marks («نسخة», «ملغاة») and the header belong to the template.\n\n**Accessibility.** The paper is a group with a name (`label`) whose text a screen reader can read; it holds nothing to press and takes no keyboard focus. The page buttons are reached with Tab and pressed with Enter or Space, and the page number is announced politely. The wait has its own name, and a failure is an alert.',
      },
    },
  },
} satisfies Meta<typeof DocumentPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

const COLUMNS = 'grid grid-cols-2 items-start gap-4';

/** The states of the sheet that the frame owns. */
export const Sheet: Story = {
  render: () => (
    <div className={COLUMNS}>
      <DocumentPreview label="معاينة الوصفة">
        <Sheet5 />
      </DocumentPreview>
      <DocumentPreview label="معاينة بالأبيض والأسود" blackWhite>
        <Sheet5 />
      </DocumentPreview>
      <DocumentPreview label="معاينة صفحتين" page={1} pages={2}>
        <Sheet5 />
      </DocumentPreview>
      <DocumentPreview label="معاينة تقرير" size="a4">
        <Sheet5 text="تقرير طبي" />
      </DocumentPreview>
      <DocumentPreview label="معاينة تُجهَّز" loading />
      <DocumentPreview label="معاينة لم تصل" error />
    </div>
  ),
};

const states = storyStates((label) => (
  <DocumentPreview label={label} caption={label} page={2} pages={3}>
    <Sheet5 text={label} />
  </DocumentPreview>
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
