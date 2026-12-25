// QueueCard's place for the notice of a call nobody confirmed (A-10-04, drawing `A10Board`): under
// the patient in the room, above «التالي», with its own button.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { people } from '../../test/fixtures.ts';
import { renderDir } from '../../test/support/index.ts';
import { CallConfirm } from '../call-confirm/call-confirm.tsx';
import { QueueCard } from './queue-card.tsx';

const [doctor, patient] = people(2).map((p) => p.name) as [string, string];

function one(selector: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

describe.each([
  ['rtl', ['مؤكد · واتساب', 'رد غير محدد', 'طلب إلغاء']],
  ['ltr', ['Confirmed · WhatsApp', 'Unclear reply', 'Asks to cancel']],
] as const)('QueueCard replies (%s)', (dir, words) => {
  it('says on a booked row what the patient answered (A-09-06, `A09Replies`)', async () => {
    const kinds = ['confirmed-whatsapp', 'unclear-reply', 'cancel-requested'] as const;
    await renderDir(
      <QueueCard
        doctor={`د. ${doctor}`}
        shift="09:00–13:00 · بالوقت"
        room="العيادة 3"
        waitingCount={0}
        waiting={[]}
        booked={kinds.map((kind, i) => ({
          id: kind,
          time: `11:${String(i)}5`,
          name: patient,
          marks: [{ kind }],
        }))}
        done={0}
        noShow={0}
        onNext={vi.fn()}
      />,
      { dir },
    );
    const text = one('[data-slot="queue-card"]').textContent;
    for (const word of words) expect(text).toContain(word);
  });
});

describe.each(['rtl', 'ltr'] as const)('QueueCard notice (%s)', (dir) => {
  it('stands under the room and above «التالي»', async () => {
    const onClick = vi.fn();
    await renderDir(
      <QueueCard
        doctor={`د. ${doctor}`}
        shift="09:00–13:00 · بالوقت"
        room="العيادة 3"
        waitingCount={1}
        inRoom={{ number: 12, name: patient, detail: 'مراجعة' }}
        waiting={[{ id: 'w13', number: 13, name: patient, eta: '10:45' }]}
        done={0}
        noShow={0}
        onNext={vi.fn()}
        callNotice={
          <CallConfirm
            text="«شاشة الصالة» غير متصلة. نادِ المريض بنفسك."
            actionPlace="below"
            recall={{ label: 'إعادة نداء 12', onClick }}
          />
        }
      />,
      { dir },
    );
    const notice = one('[data-slot="call-confirm"]').getBoundingClientRect();
    expect(notice.top).toBeGreaterThan(
      one('[data-slot="queue-in-room"]').getBoundingClientRect().bottom,
    );
    expect(notice.bottom).toBeLessThan(one('[data-queue-next]').getBoundingClientRect().top);
    await userEvent.click(one('[data-slot="call-confirm"] button'));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
