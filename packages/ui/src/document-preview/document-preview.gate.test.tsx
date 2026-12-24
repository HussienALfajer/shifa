// RTL gate (slice A-08-06): DocumentPreview in Arabic RTL and English LTR. The paper fills the width
// it has and keeps its shape; the skeleton holds the same place; a failure says what still works; the
// pages turn and stop at the ends; the paper is light in the dark theme; axe is clean.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { DocumentPreview, type DocumentPreviewProps } from './document-preview.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const A5 = 148 / 210;

const preview = (props: Partial<DocumentPreviewProps> = {}) => (
  <div style={{ width: 320 }}>
    <DocumentPreview label="معاينة الوصفة" {...props}>
      <div data-testid="paper" style={{ width: '100%', height: '100%' }}>
        ورقة
      </div>
    </DocumentPreview>
  </div>
);

describe.each(DIRS)('DocumentPreview gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it.each(['a5', 'a4'] as const)('the %s paper fills its frame, whole', async (size) => {
    const screen = await renderDir(preview({ size }), { dir });
    const frame = screen.getByRole('group', { name: 'معاينة الوصفة' }).element();
    const box = frame.getBoundingClientRect();
    expect(box.width / box.height).toBeCloseTo(A5, 2);
    await expect
      .poll(() => {
        const paper = screen.getByTestId('paper').element().getBoundingClientRect();
        return [
          Math.abs(paper.left - box.left) < 1,
          Math.abs(paper.right - box.right) < 1,
          Math.abs(paper.bottom - box.bottom) < 2,
        ];
      })
      .toEqual([true, true, true]);
    expect(screen.container.textContent).toContain(ar ? 'كما ستُطبع' : 'As it will be printed');
  });

  it.each([
    [false, 360],
    [true, 560],
  ])('wide %s: the paper grows to %i px', async (wide, most) => {
    const screen = await renderDir(
      <div style={{ width: 800 }}>
        <DocumentPreview label="معاينة الوصفة" wide={wide}>
          ورقة
        </DocumentPreview>
      </div>,
      { dir },
    );
    const frame = screen.getByRole('group', { name: 'معاينة الوصفة' }).element();
    expect(frame.getBoundingClientRect().width).toBeCloseTo(most, 0);
  });

  it('being prepared holds the same place', async () => {
    const ready = await renderDir(preview(), { dir });
    const height = ready.container.getBoundingClientRect().height;
    await ready.unmount();
    const waiting = await renderDir(preview({ loading: true }), { dir });
    expect(Math.abs(waiting.container.getBoundingClientRect().height - height)).toBeLessThan(2);
    expect(waiting.getByTestId('paper').elements()).toHaveLength(0);
  });

  it('a failure says what still works', async () => {
    const screen = await renderDir(preview({ error: true, pages: 2 }), { dir });
    expect(screen.getByRole('alert').element().textContent).toContain(
      ar ? 'تستطيع الإصدار' : 'You can still issue it',
    );
    expect(screen.getByRole('button').elements()).toHaveLength(0);
  });

  it('turns its pages and stops at the ends', async () => {
    const onPageChange = vi.fn();
    const screen = await renderDir(preview({ page: 1, pages: 2, onPageChange }), { dir });
    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent(ar ? 'صفحة 1 من 2' : 'Page 1 of 2');
    await expect
      .element(screen.getByRole('button', { name: ar ? 'السابقة' : 'Previous' }))
      .toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: ar ? 'التالية' : 'Next' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('the paper stays white in the dark theme', async () => {
    const light = await renderDir(preview(), { dir });
    const colour = () =>
      getComputedStyle(light.getByRole('group', { name: 'معاينة الوصفة' }).element())
        .backgroundColor;
    const white = colour();
    await light.unmount();
    const dark = await renderDir(preview({ blackWhite: true }), { dir, theme: 'dark' });
    const paper = getComputedStyle(dark.getByRole('group', { name: 'معاينة الوصفة' }).element());
    expect(paper.backgroundColor).toBe(white);
    expect(paper.filter).toContain('grayscale');
    await expectAxeClean(dark.container);
  });
});
