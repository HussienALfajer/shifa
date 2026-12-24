// RTL gate (slice A-08-08): ImageUploadField in Arabic RTL and English LTR. Each state has its words
// and only the buttons it allows; a chosen file reaches the caller and can be chosen again; a refusal
// is an alert that describes the button; the wait is said once; a locked field keeps its picture; the
// picture stands on white in both themes; axe is clean.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import {
  ImageUploadField,
  type ImageUploadFieldProps,
  type ImageUploadState,
} from './image-upload-field.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const LABEL = 'صورة التوقيع';
const PICTURE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="40"/%3E';
const REFUSED = 'الملف SVG، ولا نقبله. احفظه PNG ثم ارفعه.';
const nothing = () => undefined;
const BASE: ImageUploadFieldProps = {
  label: LABEL,
  hint: 'PNG أو JPEG أو WebP، حتى 2 م.ب.',
  state: 'empty',
  onPick: nothing,
  onRemove: nothing,
};
const STATES: [ImageUploadState, boolean][] = [
  ['empty', false],
  ['uploading', false],
  ['set', true],
  ['faint', true],
  ['refused', false],
  ['disabled', true],
];
const png = () => new File([new Uint8Array([1, 2, 3])], 'signature.png', { type: 'image/png' });

describe.each(DIRS)('ImageUploadField gate in %s', (dir) => {
  const ar = dir === 'rtl';
  const WORD = {
    pick: ar ? `اختر صورة: ${LABEL}` : `Choose a picture: ${LABEL}`,
    replace: ar ? `بدّلها: ${LABEL}` : `Change: ${LABEL}`,
    remove: ar ? `أزلها: ${LABEL}` : `Remove: ${LABEL}`,
  };

  it.each(STATES)('%s: the buttons it allows', async (state, picture) => {
    const onRemove = vi.fn();
    const screen = await renderDir(
      <ImageUploadField
        {...BASE}
        state={state}
        value={picture ? PICTURE : undefined}
        error={REFUSED}
        onRemove={onRemove}
      />,
      { dir },
    );
    await expect.element(screen.getByRole('group', { name: LABEL })).toBeInTheDocument();
    const count = (name: string) => screen.getByRole('button', { name }).elements().length;
    expect(count(WORD.pick)).toBe(picture ? 0 : 1);
    expect(count(WORD.replace)).toBe(picture ? 1 : 0);
    expect(count(WORD.remove)).toBe(picture ? 1 : 0);
    expect(screen.getByRole('img', { name: LABEL }).elements()).toHaveLength(picture ? 1 : 0);
    expect(screen.getByRole('alert').elements()).toHaveLength(state === 'refused' ? 1 : 0);
    if (state === 'set') {
      await userEvent.click(screen.getByRole('button', { name: WORD.remove }));
      expect(onRemove).toHaveBeenCalledTimes(1);
    }
    if (state === 'disabled') {
      await expect.element(screen.getByRole('button', { name: WORD.replace })).toBeDisabled();
      await expect.element(screen.getByRole('button', { name: WORD.remove })).toBeDisabled();
    }
  });

  it('gives the chosen file, and the same one again', async () => {
    const onPick = vi.fn<(file: File) => void>();
    const screen = await renderDir(<ImageUploadField {...BASE} onPick={onPick} />, { dir });
    const input = screen.container.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) throw new Error('no file field');
    expect(input.accept).toBe('image/png,image/jpeg,image/webp');
    await userEvent.upload(input, png());
    await userEvent.upload(input, png());
    expect(onPick).toHaveBeenCalledTimes(2);
    expect(onPick.mock.calls[0]?.[0].name).toBe('signature.png');
  });

  it('the button opens the browser’s own file field, by the keyboard too', async () => {
    const screen = await renderDir(<ImageUploadField {...BASE} />, { dir });
    const input = screen.container.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) throw new Error('no file field');
    const opened = vi.fn((event: Event) => {
      event.preventDefault();
    });
    input.addEventListener('click', opened);
    await userEvent.tab();
    await expect.element(screen.getByRole('button', { name: WORD.pick })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('a refusal says why, and describes the button', async () => {
    const screen = await renderDir(<ImageUploadField {...BASE} state="refused" error={REFUSED} />, {
      dir,
    });
    await expect.element(screen.getByRole('alert')).toHaveTextContent(REFUSED);
    await expect
      .element(screen.getByRole('button', { name: WORD.pick }))
      .toHaveAccessibleDescription(`${BASE.hint ?? ''} ${REFUSED}`);
  });

  it('says once that it uploads, not each percent', async () => {
    function Moving() {
      const [progress, setProgress] = useState(10);
      return (
        <>
          <ImageUploadField {...BASE} state="uploading" progress={progress} />
          <button
            type="button"
            onClick={() => {
              setProgress(64);
            }}
          >
            go
          </button>
        </>
      );
    }
    const screen = await renderDir(<Moving />, { dir });
    const said = () => screen.getByRole('status').element().textContent;
    expect(said()).toBe(ar ? 'يُرفع…' : 'Uploading…');
    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(screen.container.textContent).toContain('64%');
    expect(said()).toBe(ar ? 'يُرفع…' : 'Uploading…');
  });

  it('takes the words that agree with its label', async () => {
    const screen = await renderDir(
      <ImageUploadField
        {...BASE}
        label="الشعار"
        state="set"
        value={PICTURE}
        words={{ replace: 'بدّله', remove: 'أزله' }}
      />,
      { dir },
    );
    await expect.element(screen.getByRole('button', { name: 'بدّله: الشعار' })).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'أزله: الشعار' })).toBeVisible();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        {STATES.map(([state, picture]) => (
          <ImageUploadField
            {...BASE}
            key={state}
            label={`${LABEL} ${state}`}
            state={state}
            value={picture ? PICTURE : undefined}
            error={REFUSED}
          />
        ))}
      </>,
      { dir, theme },
    );
    const boxes = container.querySelectorAll('[data-slot="image-box"]:has(img)');
    expect(boxes).toHaveLength(3);
    for (const box of boxes)
      expect(getComputedStyle(box).backgroundColor).toBe('rgb(255, 255, 255)');
    await expectAxeClean(container);
  });
});
