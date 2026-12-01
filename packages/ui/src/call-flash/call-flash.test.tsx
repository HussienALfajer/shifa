// CallFlash «النداء» (A-05-01, sheet A05SheetTv, approved by the owner 2026-12-01): a called
// number fills the waiting-room display for 8 s, on the brand colour with a gold frame: «الرقم»,
// the number (448 px on 1080p), «← العيادة 3», and the calls queued behind it. An alert for
// screen readers. Each call has an id and is shown once; the frame breathes, never under reduced
// motion.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { CallFlash, type TvCall } from './call-flash.tsx';

/** The one element `selector` finds in `scope`; a missing one fails the test. */
function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
const flash = () => document.querySelector<HTMLElement>('[data-slot="call-flash"]');
const CALL: TvCall = { id: 'c1', number: 13, to: 'العيادة 3' };

/** The screen around the flash: the call it holds can be changed from the test. */
let setCall: (call: TvCall | null) => void = () => undefined;
function Screen({ duration, onDone }: { duration: number; onDone: (id: string) => void }) {
  const [call, set] = useState<TvCall | null>(CALL);
  setCall = set;
  return <CallFlash call={call} duration={duration} onDone={onDone} />;
}

describe.each(DIRS)('CallFlash in %s', (dir) => {
  const rtl = dir === 'rtl';

  it('shows the number and where to go as an alert, on the brand colour', async () => {
    const screen = await renderDir(<CallFlash call={CALL} />, { dir });
    await expect.element(screen.getByRole('alert')).toBeVisible();
    const el = one('[data-slot="call-flash"]');
    expect(el.querySelector('[data-slot="call-number"]')?.textContent).toBe('13');
    expect(el.textContent).toContain(rtl ? 'الرقم' : 'Number');
    expect(el.textContent).toContain(rtl ? '← العيادة 3' : '→ العيادة 3');
    expect(getComputedStyle(el).backgroundColor).toBe(
      tokenColor('--shifa-color-brand-primary', el),
    );
    const n = Number.parseFloat(getComputedStyle(one('[data-slot="call-number"]', el)).fontSize);
    expect(n).toBeCloseTo(448, 0);
    await screen.unmount();
  });

  it('names the calls queued behind it', async () => {
    const screen = await renderDir(
      <CallFlash
        call={CALL}
        queued={[
          { number: 7, to: 'العيادة 1' },
          { number: 4, to: 'العيادة 2' },
        ]}
      />,
      { dir },
    );
    expect(flash()?.textContent).toContain(
      rtl ? 'بعده: 7 ← العيادة 1 · 4 ← العيادة 2' : 'Then: 7 → العيادة 1 · 4 → العيادة 2',
    );
    await screen.unmount();
  });

  it('ends after its duration and reports the call; the same call is never shown twice', async () => {
    const onDone = vi.fn();
    const screen = await renderDir(<Screen duration={60} onDone={onDone} />, { dir });
    expect(flash()).not.toBeNull();
    await vi.waitFor(() => {
      expect(onDone).toHaveBeenCalledWith('c1');
    });
    expect(flash()).toBeNull();
    // The same call again (a reconnect replays it): reported at once, never shown.
    setCall({ ...CALL });
    await vi.waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(2);
    });
    expect(flash()).toBeNull();
    setCall({ id: 'c2', number: 14, to: 'العيادة 3' });
    await vi.waitFor(() => {
      expect(flash()?.textContent).toContain('14');
    });
    await screen.unmount();
  });

  it('without a call it draws nothing', async () => {
    const screen = await renderDir(<CallFlash call={null} />, { dir });
    expect(flash()).toBeNull();
    await screen.unmount();
  });

  it('breathes, but not under reduced motion', async () => {
    const moving = await renderDir(<CallFlash call={CALL} />, { dir });
    expect(getComputedStyle(one('[data-slot="call-flash"]')).animationName).not.toBe('none');
    await moving.unmount();
    const still = await renderDir(
      <div data-motion="reduce">
        <CallFlash call={CALL} />
      </div>,
      { dir },
    );
    expect(getComputedStyle(one('[data-slot="call-flash"]')).animationName).toBe('none');
    await still.unmount();
  });

  it('is axe-clean', async () => {
    const screen = await renderDir(
      <div className="relative h-60">
        <CallFlash call={CALL} queued={[{ number: 7, to: 'العيادة 1' }]} />
      </div>,
      { dir },
    );
    await expectAxeClean(document.body);
    await screen.unmount();
  });
});
