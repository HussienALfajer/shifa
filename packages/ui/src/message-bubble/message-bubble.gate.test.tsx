// RTL gate (slice A-09-05): MessageBubble in Arabic RTL and English LTR. The text is word for word,
// its line breaks kept; the hour ends the line; loading is announced; axe is clean in both themes.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { MessageBubble } from './message-bubble.tsx';

const TEXT = 'تذكير: موعد ريم غدًا الخميس 24/12 10:15.\nللتأكيد أرسل: تأكيد.';

const bubbleOf = (container: Element): HTMLElement => {
  const bubble = container.querySelector('[data-slot="bubble"]');
  if (!(bubble instanceof HTMLElement)) throw new Error('no bubble');
  return bubble;
};

describe.each(['rtl', 'ltr'] as const)('MessageBubble gate in %s', (dir) => {
  it('shows the text word for word, with its line breaks and its hour at the end', async () => {
    const screen = await renderDir(<MessageBubble text={TEXT} time="10:15" />, { dir });
    const bubble = bubbleOf(screen.container);
    const text = bubble.querySelector('p');
    const time = bubble.querySelector('span');
    if (!text || !time) throw new Error('nothing drawn');
    expect(text.textContent).toBe(TEXT);
    expect(getComputedStyle(text).whiteSpace).toBe('pre-line');
    // An Arabic message reads right to left on any screen.
    expect(getComputedStyle(text).direction).toBe('rtl');
    expect(getComputedStyle(bubble).backgroundColor).toBe(
      tokenColor('--shifa-color-status-success-bg', bubble),
    );
    const box = bubble.getBoundingClientRect();
    const hour = time.getBoundingClientRect();
    expect(hour.left - box.left < box.right - hour.right).toBe(dir === 'rtl');
  });

  it('has no hour before it is sent, and a note over it when given', async () => {
    const screen = await renderDir(<MessageBubble text="تأخر الطبيب." note="كما تصل" />, { dir });
    expect(screen.container.textContent).toBe('كما تصلتأخر الطبيب.');
  });

  it('never runs out of a narrow column', async () => {
    const { container } = await renderDir(
      <div style={{ width: 240 }}>
        <MessageBubble text={`https://wa.me/${'9'.repeat(60)}`} />
      </div>,
      { dir },
    );
    expect(bubbleOf(container).scrollWidth).toBeLessThanOrEqual(240);
  });

  it('says that it is loading', async () => {
    const screen = await renderDir(<MessageBubble text="" loading />, { dir });
    const name = dir === 'rtl' ? 'جارٍ التحميل' : 'Loading';
    await expect.element(screen.getByRole('status', { name })).toBeInTheDocument();
    expect(screen.container.querySelector('[data-slot="bubble"]')).toBeNull();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        <MessageBubble text={TEXT} time="10:15" note="كما تصل إلى المريض" />
        <MessageBubble text="" loading />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
