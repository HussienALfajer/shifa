// Hidden figure (A-13-03, sheet A13SheetComponents approved by the owner 2026-12-26): nothing of the
// amount before the press, one button whose word follows the state and keeps the focus.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { HiddenFigure, type HiddenFigureState } from './hidden-figure.tsx';

const nothing = () => undefined;
const AMOUNT = '458.22 دولار';

function Pressed() {
  const [state, setState] = useState<HiddenFigureState>({ kind: 'hidden' });
  return (
    <HiddenFigure
      label="المقبوض اليوم"
      scope="من فرع الشهباء"
      state={state}
      onShow={() => {
        setState({ kind: 'shown', value: AMOUNT, lines: ['265.00 دولار + 21,790.00 ل.س'] });
      }}
      onHide={() => {
        setState({ kind: 'hidden' });
      }}
    />
  );
}

describe.each(['rtl', 'ltr'] as const)('Hidden figure in %s', (dir) => {
  it('shows and hides by keyboard, and the focus stays on the one button', async () => {
    const screen = await renderDir(<Pressed />, { dir });
    await expect.element(screen.getByText('مخفي')).toBeVisible();
    await expect.element(screen.getByText('من فرع الشهباء')).toBeVisible();
    expect(screen.container.textContent).not.toContain(AMOUNT);
    await expectAxeClean(screen.container);
    await userEvent.keyboard('{Tab}{Enter}');
    await expect.element(screen.getByText(AMOUNT)).toBeVisible();
    await expect.element(screen.getByRole('button', { name: /إخفاء/ })).toHaveFocus();
    await expectAxeClean(screen.container);
    await userEvent.keyboard('{Enter}');
    expect(screen.container.textContent).not.toContain(AMOUNT);
    await screen.unmount();
  });

  it('keeps the focus on the button while the amount is on its way', async () => {
    let arrive: () => void = nothing;
    function Asked() {
      const [state, setState] = useState<HiddenFigureState>({ kind: 'hidden' });
      return (
        <HiddenFigure
          label="المقبوض اليوم"
          state={state}
          onShow={() => {
            setState({ kind: 'loading' });
            arrive = () => {
              setState({ kind: 'shown', value: AMOUNT, lines: [] });
            };
          }}
          onHide={nothing}
        />
      );
    }
    const screen = await renderDir(<Asked />, { dir });
    await userEvent.keyboard('{Tab}{Enter}');
    await expect.element(screen.getByRole('status', { name: 'جارٍ تحميل المبلغ' })).toBeVisible();
    await expect.element(screen.getByRole('button')).toHaveFocus();
    arrive();
    await expect.element(screen.getByText(AMOUNT)).toBeVisible();
    await expect.element(screen.getByRole('button', { name: /إخفاء/ })).toHaveFocus();
    await screen.unmount();
  });

  it('waits with its button off, and asks again after a failure', async () => {
    const show = vi.fn();
    const at = (state: HiddenFigureState) => (
      <HiddenFigure label="المقبوض اليوم" state={state} onShow={show} onHide={nothing} />
    );
    const waiting = await renderDir(at({ kind: 'loading' }), { dir });
    await expect.element(waiting.getByRole('status', { name: 'جارٍ تحميل المبلغ' })).toBeVisible();
    await expect.element(waiting.getByRole('button', { name: /إظهار/ })).toBeDisabled();
    await waiting.unmount();
    const failed = await renderDir(at({ kind: 'failed' }), { dir });
    await expect.element(failed.getByText('تعذّر تحميل المبلغ')).toBeVisible();
    await failed.getByRole('button', { name: /إعادة المحاولة/ }).click();
    expect(show).toHaveBeenCalledTimes(1);
    await expectAxeClean(failed.container);
    await failed.unmount();
  });

  it('says why it can not be had, in place of its scope', async () => {
    const screen = await renderDir(
      <HiddenFigure
        label="المقبوض اليوم"
        scope="من كل الفروع"
        state={{ kind: 'unavailable', reason: 'يحتاج إلى الإنترنت' }}
        onShow={nothing}
        onHide={nothing}
      />,
      { dir },
    );
    await expect.element(screen.getByText('يحتاج إلى الإنترنت')).toBeVisible();
    expect(screen.container.textContent).not.toContain('من كل الفروع');
    await expect.element(screen.getByRole('button', { name: /إظهار/ })).toBeDisabled();
    await screen.unmount();
  });
});
