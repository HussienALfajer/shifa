// QueueCard «بطاقة دور الطبيب» (A-05-01, sheet A05SheetQueueCard, approved by the owner
// 2026-12-01): one doctor's queue of today's shift on «الدور اليوم». The head (doctor, shift,
// room, waiting count, badge, card menu), the delay line, «في الغرفة» with the number large,
// «التالي: 13» naming the number to call (busy while the server answers) and «إعادة نداء», the
// waiting list in the server's order with marks and expected times, «لم يحضروا بعد» with «حضر»,
// no-shows with undo, the footer counts. Read only and ended states drop the actions.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { people } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { QueueCard, type QueueCardProps } from './queue-card.tsx';

/** The one element `selector` finds in `scope`; a missing one fails the test. */
function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
interface Named {
  name: string;
}
const [doc, p1, p2, p3, p4, p5, p6] = people(7).map((p) => ({ name: p.name })) as [
  Named,
  Named,
  Named,
  Named,
  Named,
  Named,
  Named,
];
const DOCTOR = `د. ${doc.name}`;

function card(over: Partial<QueueCardProps> = {}): QueueCardProps {
  return {
    doctor: DOCTOR,
    shift: '09:00–13:00 · بالوقت',
    room: 'العيادة 3',
    waitingCount: 3,
    inRoom: { number: 12, name: p1.name, detail: 'مراجعة · في الغرفة منذ 10:31 (9 د)' },
    waiting: [
      {
        id: 'w13',
        number: 13,
        name: p2.name,
        file: '10233',
        type: 'مراجعة',
        arrival: 'حضر 10:12',
        eta: '10:45',
      },
      {
        id: 'w15',
        number: 15,
        name: p3.name,
        file: '10871',
        eta: '11:00',
        marks: [{ kind: 'walk-in' }, { kind: 'pending-sync' }],
      },
      {
        id: 'w6',
        number: 6,
        name: p4.name,
        eta: '11:15',
        waitedMinutes: 48,
        marks: [
          { kind: 'urgent', reason: 'إصابة' },
          { kind: 'no-shows', count: 3 },
        ],
      },
    ],
    booked: [
      { id: 'b1', time: '10:45', name: p5.name, file: '10390', type: 'مراجعة' },
      { id: 'b2', time: '12:40', name: p6.name, noShow: { auto: '14:00' } },
    ],
    done: 9,
    noShow: 1,
    footnote: 'آخر نداء 10:31',
    ...over,
  };
}

const section = () => one('[data-slot="queue-card"]');

describe.each(DIRS)('QueueCard in %s', (dir) => {
  const rtl = dir === 'rtl';

  it('is a region named by the doctor, with the head, the room and the counts', async () => {
    const screen = await renderDir(<QueueCard {...card()} />, { dir });
    const region = screen.getByRole('region', {
      name: rtl ? `دور ${DOCTOR}` : `${DOCTOR}'s queue`,
    });
    await expect.element(region).toBeVisible();
    await expect.element(screen.getByRole('heading', { level: 3, name: DOCTOR })).toBeVisible();
    const text = section().textContent;
    expect(text).toContain('09:00–13:00 · بالوقت');
    expect(text).toContain('العيادة 3');
    expect(text).toContain(rtl ? 'في الغرفة' : 'In room');
    expect(text).toContain(p1.name);
    expect(text).toContain(rtl ? 'انتهى' : 'Done');
    expect(text).toContain('آخر نداء 10:31');
    await screen.unmount();
  });

  it('«التالي» names the first waiting number, presses once, and is busy while the server answers', async () => {
    const onNext = vi.fn();
    const screen = await renderDir(<QueueCard {...card({ onNext, shortcut: 'F1' })} />, { dir });
    const next = screen.getByRole('button', { name: rtl ? 'التالي: 13' : 'Next: 13' });
    await expect.element(next).toBeVisible();
    expect(next.element().getAttribute('aria-keyshortcuts')).toBe('F1');
    await userEvent.click(next);
    expect(onNext).toHaveBeenCalledTimes(1);
    await screen.unmount();
    const busy = await renderDir(<QueueCard {...card({ onNext, busy: true })} />, { dir });
    const pending = one('[data-queue-next]');
    expect(pending.getAttribute('aria-busy') ?? pending.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(pending, { force: true });
    expect(onNext).toHaveBeenCalledTimes(1);
    await busy.unmount();
  });

  it('with nobody waiting «التالي» finishes the current patient; with an empty room it is disabled', async () => {
    const screen = await renderDir(<QueueCard {...card({ waiting: [] })} />, { dir });
    await expect
      .element(screen.getByRole('button', { name: rtl ? 'إنهاء الحالي' : 'Finish current' }))
      .toBeEnabled();
    await screen.unmount();
    const empty = await renderDir(
      <QueueCard
        {...card({
          waiting: [],
          inRoom: undefined,
          roomEmpty: 'الغرفة فارغة.',
          waitingEmpty: 'لا أحد في الانتظار الآن.',
        })}
      />,
      { dir },
    );
    const next = one('[data-queue-next]');
    expect(next.textContent).toContain(rtl ? 'التالي' : 'Next');
    expect(next.matches(':disabled') || next.getAttribute('aria-disabled') === 'true').toBe(true);
    const recall = empty.getByRole('button', { name: rtl ? 'إعادة نداء' : 'Call again' });
    expect(
      recall.element().matches(':disabled') ||
        recall.element().getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    expect(section().textContent).toContain('الغرفة فارغة.');
    expect(section().textContent).toContain('لا أحد في الانتظار الآن.');
    await empty.unmount();
  });

  it('«إعادة نداء» names the number in the room and shows the recall count', async () => {
    const onRecall = vi.fn();
    const screen = await renderDir(
      <QueueCard {...card({ onRecall, inRoom: { number: 12, name: p1.name, recallCount: 2 } })} />,
      { dir },
    );
    await userEvent.click(
      screen.getByRole('button', { name: rtl ? 'إعادة نداء 12' : 'Call 12 again' }),
    );
    expect(onRecall).toHaveBeenCalledTimes(1);
    expect(section().textContent).toContain(rtl ? 'أُعيد النداء ×2' : 'called again ×2');
    await screen.unmount();
  });

  it('lists the waiting in the given order, each number named, the first marked as next', async () => {
    const screen = await renderDir(<QueueCard {...card()} />, { dir });
    const list = screen.getByRole('list', {
      name: rtl ? `في الانتظار عند ${DOCTOR}` : `Waiting for ${DOCTOR}`,
    });
    const rows = [...list.element().querySelectorAll<HTMLElement>(':scope > li')];
    const first = one(':scope > li', list.element());
    expect(rows.map((r) => r.querySelector('[data-slot="queue-number"]')?.textContent)).toEqual([
      '13',
      '15',
      '6',
    ]);
    expect(rows[0]?.querySelector('[data-slot="queue-number"]')?.getAttribute('aria-label')).toBe(
      rtl ? 'الرقم 13' : 'Number 13',
    );
    expect(rows[0]?.textContent).toContain('~10:45');
    expect(rows[0]?.textContent).toContain(rtl ? 'التالي' : 'Next');
    expect(rows[1]?.textContent).toContain(rtl ? 'متوقع' : 'expected');
    expect(first.dataset['first']).toBe('true');
    expect(getComputedStyle(first).backgroundColor).toBe(
      tokenColor('--shifa-color-selection-subtle', first),
    );
    const pill = one('[data-slot="queue-number"]', first);
    expect(getComputedStyle(pill).backgroundColor).toBe(
      tokenColor('--shifa-color-queue-waiting-bg', pill),
    );
    await screen.unmount();
  });

  it('says every mark in words: emergency with its reason, walk-in, sync, no-shows, long wait', async () => {
    const screen = await renderDir(<QueueCard {...card()} />, { dir });
    const rows = [...one('[data-slot="queue-card"] ol').children];
    const second = rows[1]?.textContent ?? '';
    const third = rows[2]?.textContent ?? '';
    expect(second).toContain(rtl ? 'بدون موعد' : 'Walk-in');
    expect(second).toContain(rtl ? 'بانتظار المزامنة' : 'Waiting to sync');
    expect(third).toContain(rtl ? 'طارئ: إصابة' : 'Emergency: إصابة');
    expect(third).toContain(rtl ? 'لم يحضر 3 مرات' : 'No-show ×3');
    // Past 45 minutes of waiting, a long-wait mark appears (improvement 5).
    expect(third).toContain(rtl ? 'تنتظر منذ 48 د' : 'Waiting 48 min');
    expect(rows[0]?.textContent).not.toContain(rtl ? 'تنتظر منذ' : 'Waiting ');
    // An emergency row carries a danger line at its start.
    expect((rows[2] as HTMLElement | undefined)?.dataset['urgent']).toBe('true');
    await screen.unmount();
  });

  it('a row menu offers the queue actions and reports the chosen one with the row id', async () => {
    const onRowAction = vi.fn();
    const screen = await renderDir(<QueueCard {...card({ onRowAction })} />, { dir });
    await userEvent.click(
      screen.getByRole('button', { name: rtl ? `إجراءات ${p3.name}` : `Actions for ${p3.name}` }),
    );
    const items = screen.getByRole('menuitem');
    await expect.element(items.first()).toBeVisible();
    const names = items.elements().map((e) => e.textContent.trim());
    expect(names).toEqual(
      rtl
        ? [
            'نادِ 15 الآن',
            'طارئ: إلى أول الدور',
            'تقديم أو تأخير…',
            'تخطٍّ: بعد التالي',
            'إعادة طباعة التذكرة',
            'لم يحضر',
          ]
        : [
            'Call 15 now',
            'Emergency: to the front',
            'Move up or down…',
            'Skip: after the next',
            'Reprint the ticket',
            'No-show',
          ],
    );
    await userEvent.click(
      screen.getByRole('menuitem', { name: rtl ? 'تخطٍّ: بعد التالي' : 'Skip: after the next' }),
    );
    expect(onRowAction).toHaveBeenCalledWith('skip', 'w15');
    await screen.unmount();
  });

  it('the card menu holds the room, the walk-in for this doctor, the delay, back to waiting and print', async () => {
    const onCardAction = vi.fn();
    const onRoomChange = vi.fn();
    const rooms = [
      { value: 'r1', label: 'العيادة 1' },
      { value: 'r3', label: 'العيادة 3' },
    ];
    const screen = await renderDir(
      <QueueCard {...card({ onCardAction, onRoomChange, rooms, roomValue: 'r3' })} />,
      { dir },
    );
    await userEvent.click(
      screen.getByRole('button', {
        name: rtl ? `إجراءات دور ${DOCTOR}` : `${DOCTOR}'s queue actions`,
      }),
    );
    await userEvent.click(
      screen.getByRole('menuitem', {
        name: rtl ? 'مراجع بدون موعد لهذا الطبيب' : 'Walk-in for this doctor',
      }),
    );
    expect(onCardAction).toHaveBeenCalledWith('walk-in');
    await userEvent.click(
      screen.getByRole('button', {
        name: rtl ? `إجراءات دور ${DOCTOR}` : `${DOCTOR}'s queue actions`,
      }),
    );
    await userEvent.click(
      screen.getByRole('menuitem', { name: rtl ? 'الغرفة اليوم' : 'Room today' }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'العيادة 1' }));
    expect(onRoomChange).toHaveBeenCalledWith('r1');
    await screen.unmount();
  });

  it('«حضر» arrives a booked patient; a no-show offers its undo with its mark', async () => {
    const onArrive = vi.fn();
    const onUndoNoShow = vi.fn();
    const screen = await renderDir(<QueueCard {...card({ onArrive, onUndoNoShow })} />, { dir });
    const booked = screen.getByRole('list', {
      name: rtl ? 'لم يحضروا بعد · 2' : 'Not arrived yet · 2',
    });
    await expect.element(booked).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: rtl ? `حضر: ${p5.name}` : `Arrived: ${p5.name}` }),
    );
    expect(onArrive).toHaveBeenCalledWith('b1');
    await userEvent.click(
      screen.getByRole('button', {
        name: rtl ? `تراجع عن «لم يحضر»: ${p6.name}` : `Undo no-show: ${p6.name}`,
      }),
    );
    expect(onUndoNoShow).toHaveBeenCalledWith('b2');
    expect(booked.element().textContent).toContain(
      rtl ? 'لم يحضر · تلقائيًا 14:00' : 'No-show · automatic 14:00',
    );
    await screen.unmount();
  });

  it('the delay line is a status in the warning colour, with its edit button', async () => {
    const onEditDelay = vi.fn();
    const screen = await renderDir(
      <QueueCard {...card({ delay: 'متأخر 15 د · تأخّر في البدء', onEditDelay })} />,
      { dir },
    );
    const line = screen.getByRole('status');
    expect(line.element().textContent).toContain('متأخر 15 د');
    const el = line.element() as HTMLElement;
    expect(getComputedStyle(el).backgroundColor).toBe(
      tokenColor('--shifa-color-status-warning-bg', el),
    );
    expect(getComputedStyle(section()).borderTopColor).toBe(
      tokenColor('--shifa-color-status-warning-border', section()),
    );
    await userEvent.click(
      screen.getByRole('button', { name: rtl ? 'تعديل التأخير' : 'Edit the delay' }),
    );
    expect(onEditDelay).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });

  it('read only: no actions at all, booked rows show their time', async () => {
    const screen = await renderDir(
      <QueueCard {...card({ readOnly: true, delay: 'متأخر 15 د' })} />,
      { dir },
    );
    expect(section().querySelectorAll('button')).toHaveLength(0);
    expect(section().textContent).toContain('10:45');
    await screen.unmount();
  });

  it('«العلامات الحيوية» stands on who has `vitals`, read only too, and says when taken', async () => {
    const onVitals = vi.fn();
    const base = card();
    const screen = await renderDir(
      <QueueCard
        {...base}
        readOnly
        inRoom={{ number: 12, name: p1.name, id: 'r12', vitals: 'taken' }}
        waiting={base.waiting.map((w, i) => (i === 0 ? { ...w, vitals: 'due' as const } : w))}
        onVitals={onVitals}
      />,
      { dir },
    );
    expect(section().querySelectorAll('button')).toHaveLength(2);
    const word = rtl ? 'العلامات الحيوية' : 'Vital signs';
    await userEvent.click(screen.getByRole('button', { name: `${word}: ${p2.name}` }));
    await userEvent.click(screen.getByRole('button', { name: `${word}: ${p1.name}` }));
    expect(onVitals.mock.calls).toEqual([['w13'], ['r12']]);
    expect(section().textContent.split(rtl ? 'قيست العلامات' : 'Vitals taken')).toHaveLength(2);
    await expectAxeClean(section());
    await screen.unmount();
  });

  it('ended: no «التالي» nor menus, the undo of a no-show stays', async () => {
    const screen = await renderDir(
      <QueueCard
        {...card({
          ended: true,
          inRoom: undefined,
          waiting: [],
          badge: { label: 'انتهت الفترة', tone: 'neutral' },
        })}
      />,
      { dir },
    );
    expect(document.querySelector('[data-queue-next]')).toBeNull();
    expect(section().querySelectorAll('[aria-haspopup="menu"]')).toHaveLength(0);
    await expect
      .element(
        screen.getByRole('button', {
          name: rtl ? `تراجع عن «لم يحضر»: ${p6.name}` : `Undo no-show: ${p6.name}`,
        }),
      )
      .toBeVisible();
    expect(section().textContent).toContain('انتهت الفترة');
    await screen.unmount();
  });

  it('compact rows are shorter than comfortable ones', async () => {
    const comfy = await renderDir(<QueueCard {...card()} />, { dir });
    const tall = one('ol > li', section()).getBoundingClientRect().height;
    await comfy.unmount();
    const compact = await renderDir(<QueueCard {...card()} />, { dir, density: 'compact' });
    const short = one('ol > li', section()).getBoundingClientRect().height;
    expect(short).toBeLessThan(tall);
    await compact.unmount();
  });

  it('the number in the room is in the locked in-room colours', async () => {
    const screen = await renderDir(<QueueCard {...card()} />, { dir });
    const big = one('[data-slot="queue-in-room"]');
    expect(big.textContent).toContain('12');
    expect(getComputedStyle(big).color).toBe(tokenColor('--shifa-color-queue-in-room-fg', big));
    await screen.unmount();
  });

  it.each(['light', 'dark'] as const)('is axe-clean in %s, live and read only', async (theme) => {
    const screen = await renderDir(
      <div className="grid gap-4">
        <QueueCard {...card({ delay: 'متأخر 15 د' })} />
        <QueueCard {...card({ readOnly: true })} />
      </div>,
      { dir, theme },
    );
    await expectAxeClean(document.body);
    await screen.unmount();
  });
});
