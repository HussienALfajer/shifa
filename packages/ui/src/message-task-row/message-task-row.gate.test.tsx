// RTL gate (slice A-09-05): MessageTaskRow in Arabic RTL and English LTR. Each state offers its own
// actions; the question takes the buttons' place and the focus with it; the actions stand beside the
// words on a wide row and under them on a narrow one; axe is clean in both themes.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { people, phones } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { type MessageTask, MessageTaskRow, type MessageTaskState } from './message-task-row.tsx';

const [patient, colleague] = people(2, { seed: 91 });
const TASK: MessageTask = {
  time: '11:30',
  left: 'بعد 48 د',
  name: patient?.name ?? '',
  event: 'تأخّر الطبيب 30 د',
  doctor: 'طبيب العيادة',
  why: { text: 'لم يراسل العيادة' },
  takenBy: { name: colleague?.name ?? '', at: '10:41' },
};
const nothing = () => undefined;
const TEL = `tel:${phones(1, { seed: 91 })[0] ?? ''}`;
/** Every action a screen can offer. */
const EVERY = {
  onOpen: nothing,
  onDone: nothing,
  onNotSent: nothing,
  onDismiss: nothing,
  onTakeOver: nothing,
};

const NAMES = {
  rtl: { open: 'افتح واتساب', call: 'اتصال', done: 'تم', yes: 'نعم، تم', over: 'أكملها أنا' },
  ltr: {
    open: 'Open WhatsApp',
    call: 'Call',
    done: 'Done',
    yes: 'Yes, done',
    over: 'I will finish it',
  },
} as const;

describe.each(['rtl', 'ltr'] as const)('MessageTaskRow gate in %s', (dir) => {
  const names = NAMES[dir];
  const row = (state: MessageTaskState, props: Record<string, unknown> = {}) => (
    <MessageTaskRow task={TASK} state={state} callHref={TEL} {...EVERY} {...props} />
  );
  const shown = (container: Element) =>
    [...container.querySelectorAll('a, button')].map((b) => b.textContent);
  const isOn = (container: Element) =>
    [...container.querySelectorAll<HTMLElement>('a, button:not([disabled])')].map(
      (b) => b.textContent,
    );

  it('is a group named by the patient, WhatsApp first', async () => {
    const onOpen = vi.fn();
    const screen = await renderDir(row('idle', { onOpen }), { dir });
    const group = screen.getByRole('group', { name: TASK.name });
    await expect.element(group).toBeInTheDocument();
    const buttons = shown(screen.container);
    expect(buttons.slice(0, 3)).toEqual([names.open, names.call, names.done]);
    expect(buttons).toHaveLength(4);
    await screen.getByRole('button', { name: names.open }).click();
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.container.querySelector('a')?.getAttribute('href')).toBe(TEL);
  });

  it('asks after WhatsApp opened, and takes the focus to the answer', async () => {
    const onDone = vi.fn();
    function Row() {
      const [asking, setAsking] = useState(false);
      return row(asking ? 'asking' : 'idle', {
        onOpen: () => {
          setAsking(true);
        },
        onDone,
        onNotSent: () => {
          setAsking(false);
        },
      });
    }
    const screen = await renderDir(<Row />, { dir });
    const open = screen.getByRole('button', { name: names.open });
    await userEvent.tab();
    await expect.element(open).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const yes = screen.getByRole('button', { name: names.yes });
    await expect.element(yes).toHaveFocus();
    await expect
      .element(screen.getByRole('group', { name: dir === 'rtl' ? 'هل أُرسلت؟' : 'Was it sent?' }))
      .toBeInTheDocument();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect.element(open).toHaveFocus();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('names the colleague who opened it, and lets me finish it', async () => {
    const onTakeOver = vi.fn();
    const screen = await renderDir(row('taken', { onTakeOver }), { dir });
    expect(screen.container.textContent).toContain(`${colleague?.name ?? ''} 10:41`);
    await screen.getByRole('button', { name: names.over }).click();
    expect(onTakeOver).toHaveBeenCalledTimes(1);
    expect(screen.container.querySelectorAll('a, button')).toHaveLength(1);
  });

  it('offers no WhatsApp to a patient who stopped the messages', async () => {
    const screen = await renderDir(row('callOnly', { onDismiss: undefined }), { dir });
    expect(shown(screen.container)).toEqual([names.call, names.done]);
  });

  it('keeps what the server must hear for the network while offline, in every state', async () => {
    for (const [state, on] of [
      ['idle', [names.open, names.call]],
      // Still no WhatsApp to someone who stopped the messages.
      ['callOnly', [names.call]],
      ['asking', []],
      ['taken', []],
    ] as const) {
      const offline = await renderDir(row(state, { offline: true }), { dir });
      expect(isOn(offline.container), state).toEqual(on);
      await offline.unmount();
    }
  });

  it('draws only the actions it was given', async () => {
    const none = {
      onOpen: undefined,
      onDone: undefined,
      onNotSent: undefined,
      onDismiss: undefined,
      onTakeOver: undefined,
      callHref: undefined,
    };
    for (const state of ['idle', 'callOnly', 'asking', 'taken'] as const) {
      const bare = await renderDir(row(state, none), { dir });
      expect(shown(bare.container), state).toEqual([]);
      await bare.unmount();
    }
  });

  it('leaves the focus alone when a colleague takes the row long after a press', async () => {
    let take: () => void = nothing;
    function Row() {
      const [taken, setTaken] = useState(false);
      take = () => {
        setTaken(true);
      };
      return (
        <>
          {row(taken ? 'taken' : 'idle')}
          <p>elsewhere</p>
        </>
      );
    }
    const screen = await renderDir(<Row />, { dir });
    await screen.getByRole('button', { name: names.open }).click();
    await screen.getByText('elsewhere').click();
    take();
    await expect.element(screen.getByRole('button', { name: names.over })).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
  });

  it('offers a reader nothing', async () => {
    const reader = await renderDir(row('idle', { disabled: true }), { dir });
    for (const button of reader.container.querySelectorAll('button')) {
      expect(button.disabled).toBe(true);
    }
    expect(reader.container.querySelector('a')).toBeNull();
  });

  it('puts the actions beside the words when wide, under them when narrow', async () => {
    const place = (container: Element) => {
      const button = container.querySelector('button')?.getBoundingClientRect();
      const words = container.querySelector('strong')?.getBoundingClientRect();
      if (!button || !words) throw new Error('nothing drawn');
      return { button, words };
    };
    const wide = await renderDir(<div style={{ width: 900 }}>{row('idle')}</div>, { dir });
    const line = place(wide.container);
    expect(line.button.left < line.words.left).toBe(dir === 'rtl');
    expect(line.button.top).toBeLessThan(line.words.bottom);
    await wide.unmount();
    const narrow = await renderDir(<div style={{ width: 358 }}>{row('idle')}</div>, { dir });
    const under = place(narrow.container);
    expect(under.button.top).toBeGreaterThan(under.words.bottom);
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        {(['idle', 'asking', 'taken', 'callOnly'] as const).map((state) => (
          <div key={state}>
            {row(state)}
            {row(state, { offline: true })}
          </div>
        ))}
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
