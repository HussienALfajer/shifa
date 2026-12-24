// RTL gate (slice A-09-05): MessageState in Arabic RTL and English LTR. Every state is said in
// words; one tick for sent, two for delivered, two blue ones for read; axe is clean in both themes.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { MessageState, type MessageStateKind } from './message-state.tsx';

/** state, Arabic, English, ticks (0: a badge). */
const STATES: readonly (readonly [MessageStateKind, string, string, number])[] = [
  ['waiting', 'بالانتظار', 'Waiting', 0],
  ['sent', 'أُرسلت', 'Sent', 1],
  ['delivered', 'وصلت', 'Delivered', 2],
  ['read', 'قُرئت', 'Read', 2],
  ['failed', 'لم تُرسل', 'Not sent', 0],
  ['maybe', 'ربما أُرسلت', 'Maybe sent', 0],
  ['dropped', 'لم تعد لازمة', 'No longer needed', 0],
  ['manual', 'أُرسلت يدويًا', 'Sent by hand', 0],
  ['called', 'أُبلغت بالهاتف', 'Told by phone', 0],
];

const find = (container: Element, selector: string): HTMLElement => {
  const found = container.querySelector(selector);
  if (!(found instanceof HTMLElement)) throw new Error(`no ${selector}`);
  return found;
};

describe.each(['rtl', 'ltr'] as const)('MessageState gate in %s', (dir) => {
  it.each(STATES)('%s is said in words', async (state, arabic, english, ticks) => {
    const { container } = await renderDir(<MessageState state={state} />, { dir });
    expect(container.textContent).toBe(dir === 'rtl' ? arabic : english);
    expect(container.querySelectorAll('[data-slot="ticks"] svg')).toHaveLength(ticks);
    expect(container.querySelectorAll('[data-slot="badge"]')).toHaveLength(ticks === 0 ? 1 : 0);
    for (const icon of container.querySelectorAll('svg')) {
      expect(icon.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('puts the ticks before the word, blue only once read', async () => {
    const read = await renderDir(<MessageState state="read" />, { dir });
    const ticks = find(read.container, '[data-slot="ticks"]');
    const word = ticks.nextElementSibling;
    if (!word) throw new Error('no word');
    const before = ticks.getBoundingClientRect().left > word.getBoundingClientRect().left;
    expect(before).toBe(dir === 'rtl');
    expect(getComputedStyle(ticks).color).toBe(tokenColor('--shifa-color-status-info-fg', ticks));
    await read.unmount();
    const delivered = await renderDir(<MessageState state="delivered" />, { dir });
    const grey = find(delivered.container, '[data-slot="ticks"]');
    expect(getComputedStyle(grey).color).toBe(tokenColor('--shifa-color-text-muted', grey));
  });

  it('says why under the state', async () => {
    const screen = await renderDir(
      <MessageState state="failed" reason="الرقم ليس على واتساب" label="تعذّرت" />,
      { dir },
    );
    expect(screen.container.textContent).toBe('تعذّرتالرقم ليس على واتساب');
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        {STATES.map(([state]) => (
          <MessageState key={state} state={state} reason="تغيّر الموعد" />
        ))}
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
