// RTL gate (slice B-01-04): the tooth card in Arabic RTL and English LTR. A surface says its two
// names and what it holds; MOD chooses its three and takes them back, and leaves the others alone; an
// empty place has no surfaces; axe is clean in both themes.
import { marksOf } from '@shifa/mouth';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ADULT, cardOf, RECORDS } from '../../test/dental-chart.tsx';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { ToothCard } from './tooth-card.tsx';

const MARKS = marksOf(ADULT, RECORDS);
let last: readonly string[] = [];
function Held({ n, start = [] }: { n: number; start?: readonly string[] }) {
  const [picked, setPicked] = useState(start);
  return (
    <ToothCard
      {...cardOf(n, MARKS[n], RECORDS)}
      picked={picked}
      onPickedChange={(next) => {
        last = next;
        setPicked(next);
      }}
    />
  );
}
const names = (box: Element) =>
  [...box.querySelectorAll('fieldset button')].map((b) => b.getAttribute('aria-label'));

describe.each(['rtl', 'ltr'] as const)('ToothCard gate in %s', (dir) => {
  it.each(['light', 'dark'] as const)('names the tooth and its surfaces: %s', async (theme) => {
    const screen = await renderDir(<Held n={16} start={['O']} />, { dir, theme });
    await expect
      .element(screen.getByRole('heading', { name: 'الرحى الأولى العلوية اليمنى' }))
      .toBeVisible();
    const said = names(screen.container);
    expect(said).toHaveLength(6);
    expect(said[0]).toBe(dir === 'rtl' ? 'الإطباقي، وجه المضغ، حشوة' : 'الإطباقي, وجه المضغ, حشوة');
    expect(screen.container.querySelectorAll('fieldset [data-tone="fill"]')).toHaveLength(3);
    await expectAxeClean(screen.container);
  });

  it('chooses one surface, then the three together, and takes them back', async () => {
    const screen = await renderDir(<Held n={16} />, { dir });
    await screen.getByRole('button', { name: /^الدهليزي/ }).click();
    expect(last).toEqual(['B']);
    const three = screen.getByRole('button', { name: /^MOD/ });
    await expect.element(three).toHaveAttribute('aria-pressed', 'false');
    await three.click();
    expect(last).toEqual(['B', 'M', 'O', 'D']);
    await expect.element(three).toHaveAttribute('aria-pressed', 'true');
    await three.click();
    expect(last).toEqual(['B']);
    await screen.getByRole('button', { name: /^الدهليزي/ }).click();
    expect(last).toEqual([]);
  });

  it('a front tooth has a biting edge and no MOD', async () => {
    const screen = await renderDir(<Held n={23} />, { dir });
    const said = names(screen.container);
    expect(said).toHaveLength(5);
    expect(said[0]).toContain('حافة السن');
  });

  it('an empty place has no surfaces to choose, and says so', async () => {
    const screen = await renderDir(<Held n={28} />, { dir });
    expect(names(screen.container)).toEqual([]);
    expect(screen.container.textContent).toContain(
      dir === 'rtl' ? 'لا سن هنا، فلا جهات تُختار.' : 'No tooth stands here',
    );
    await expectAxeClean(screen.container);
  });

  it('says how to choose a tooth when none is chosen', async () => {
    const screen = await renderDir(<ToothCard tooth={null} />, { dir });
    expect(screen.container.textContent).toContain(
      dir === 'rtl' ? 'اضغط أي سن' : 'Press any tooth',
    );
    await expectAxeClean(screen.container);
  });
});
