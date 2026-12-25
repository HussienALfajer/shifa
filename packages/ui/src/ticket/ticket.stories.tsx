// Ticket stories, as on the approved sheet (owner, 2026-12-01, A05SheetTicket): 80 mm normal with
// the doctor's name, 80 mm «مؤقت», 80 mm reprint with the room label, 58 mm normal and «مؤقت».
// Ink on white in every theme, as the printer prints. Every story renders in the eight
// combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS } from '../../test/fixtures.ts';
import { Ticket, type TicketProps } from './ticket.tsx';

const BASE: TicketProps = {
  clinic: 'مجمع النجار الطبي',
  branch: 'فرع الشهباء',
  number: 14,
  label: `${DOCTORS[0]?.name ?? ''} · العيادة 3`,
  ahead: 2,
  eta: '10:40',
  url: 'https://q.shifa.example/t/Qm7xK2pV9cR4sLw8Zt1bNa',
  printedAt: '02/12/2026 · 10:22',
};
const OFFLINE = { number: 'م17', ahead: 4, eta: '11:45', printedAt: '02/12/2026 · 10:38' };
const ROOM = {
  number: 19,
  label: 'العيادة 3',
  ahead: 4,
  eta: '11:45',
  printedAt: '02/12/2026 · 10:38',
  copyAt: '10:53',
};

const meta = {
  title: 'Components/Ticket',
  component: Ticket,
  args: BASE,
  parameters: {
    docs: {
      description: {
        component:
          'The queue ticket «تذكرة الدور» (A-05, criterion 14), printed on the thermal roll through the browser at true scale: `width` 80 (72 mm printable, default) or 58 (48 mm). `clinic`, `branch`, the `number`, `label` (the doctor’s name with the room, or the room alone: a branch setting), `ahead` («قبلك») and `eta` («~10:40», never a promise), the QR of the public page (`url`; 30 or 26 mm), `printedAt`, and the 10 mm tear-off block. `variant` `provisional` adds «مؤقت» reverse-boxed and that the number may change; `copy` adds «نسخة · `copyAt`». `optIn` (the clinic’s WhatsApp link, phone and word) prints the invitation under the queue’s code, smaller, only for who never wrote to the clinic. No name, phone or file number. Always Arabic, ink on white, in the print family (Vazirmatn where the print page loads it). `ticketPrintCss(width, ticketHeightMm(ticket))` is the print page’s `@page` rule (the roll’s width, the ticket’s length).\n\n**Accessibility.** One `role="img"` named by what it says («تذكرة الدور 14 · العيادة 3 · قبلك 2 · الوقت المتوقع 10:40», «· مؤقت» offline, «· نسخة» on a reprint); no keyboard interaction, nothing inside takes focus. A screen shows it as a preview beside the print button, which is the control.',
      },
    },
  },
} satisfies Meta<typeof Ticket>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 80 mm, normal, the doctor's name. */
export const Normal: Story = {};

const OPT_IN = {
  link: 'https://wa.me/963930000418?text=%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83',
  phone: '0930 000 418',
  keyword: 'اشتراك',
};

/** With the invitation to WhatsApp, for who never wrote to the clinic (A-09-06, `A09Papers`). */
export const Invite: Story = { args: { ...BASE, optIn: OPT_IN } };

/** The same on 58 mm. */
export const NarrowInvite: Story = { args: { ...BASE, width: 58, optIn: OPT_IN } };

/** 80 mm, made offline. */
export const Provisional: Story = { args: { ...BASE, ...OFFLINE, variant: 'provisional' } };

/** 80 mm, a reprint after sync, the room label only. */
export const Copy: Story = { args: { ...BASE, ...ROOM, variant: 'copy' } };

/** 58 mm, normal. */
export const Narrow: Story = { args: { ...BASE, width: 58 } };

/** 58 mm, made offline. */
export const NarrowProvisional: Story = {
  args: { ...BASE, ...OFFLINE, width: 58, variant: 'provisional' },
};

const states = storyStates((label) => <Ticket {...BASE} clinic={label} label={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
