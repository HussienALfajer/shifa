// MessageBubble stories, as on the approved sheet (owner, 2026-12-24, A09SheetComponents): sent,
// before sending, with a note, loading, and the text states. Every story renders in the eight
// combinations of direction × theme × density, checked by axe.
import { createRandom, generatePersonName } from '@shifa/testing';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { MessageBubble } from './message-bubble.tsx';

const random = createRandom(905);
const patient = generatePersonName(random, { sex: 'female', adult: true, region: 'aleppo' }).given;
const doctor = generatePersonName(random, { sex: 'male', adult: true, region: 'aleppo' }).given;
const REMINDER = `تذكير: موعد ${patient} غدًا الخميس 24/12 10:15 مع د. ${doctor}. للتأكيد أرسل: تأكيد.`;

const meta = {
  title: 'Components/MessageBubble',
  component: MessageBubble,
  args: { text: REMINDER },
  parameters: {
    docs: {
      description: {
        component:
          'A message as it reaches the patient (A-09): `text` word for word with its line breaks, `time` once it went out, `note` over it («كما تصل إلى المريض · بيانات تجريبية»), `loading` while the text is read.\n\n**Accessibility.** Plain text with no keyboard interaction; its direction follows its own first letters. While loading, a screen reader hears «جارٍ التحميل». The caller says around it whose message it is.',
      },
    },
  },
} satisfies Meta<typeof MessageBubble>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="flex max-w-(--shifa-width-100) flex-col gap-4">
      <MessageBubble text={REMINDER} time="10:15" />
      <MessageBubble
        text={`تأخر د. ${doctor} اليوم. موعد ${patient} 11:15 صار متوقعًا قرابة 11:45.`}
      />
      <MessageBubble
        text={`${REMINDER}\nمجمع النجار الطبي، فرع الشهباء.`}
        time="10:15"
        note="كما تصل إلى المريض · بيانات تجريبية"
      />
      <MessageBubble text="" loading />
    </div>
  ),
};

const states = storyStates((label) => <MessageBubble text={label} note={label} time="10:15" />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
