// CallFlash «النداء» (A-05-01, sheet A05SheetTv, approved by the owner 2026-12-01): a called
// number fills the waiting-room display for 8 s, on the brand colour with a gold frame: «الرقم»,
// the number (448 px on 1080p), «← العيادة 3», and the calls queued behind it. An alert for
// screen readers. Each call has an id and is shown once; the frame breathes, never under reduced
// motion.
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
function Screen({ duration, onDone }: { duration: number | null; onDone: (id: string) => void }) {
  const [call, set] = useState<TvCall | null>(CALL);
  setCall = set;
  return <CallFlash call={call} duration={duration} onDone={onDone} />;
}

describe.each(DIRS)('CallFlash in %s', (dir) => {
  const rtl = dir === 'rtl';
  afterEach(() => {
    vi.useRealTimers();
  });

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
    // The flash's own clock is the test's: a slow machine cannot end the call before it is seen.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const onDone = vi.fn();
    const screen = await renderDir(<Screen duration={60} onDone={onDone} />, { dir });
    expect(flash()).not.toBeNull();
    vi.advanceTimersByTime(60);
    expect(onDone).toHaveBeenCalledWith('c1');
    vi.useRealTimers();
    // Reported first, off the page a moment later (`call-flash.review.test.tsx`).
    await vi.waitFor(() => {
      expect(flash()).toBeNull();
    });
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

  it('without a duration it stays while the call is given, and shows a later call', async () => {
    const onDone = vi.fn();
    const screen = await renderDir(<Screen duration={null} onDone={onDone} />, { dir });
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(flash()?.textContent).toContain('13');
    setCall(null);
    await vi.waitFor(() => {
      expect(flash()).toBeNull();
    });
    setCall({ id: 'c2', number: 14, to: 'العيادة 3' });
    await vi.waitFor(() => {
      expect(flash()?.textContent).toContain('14');
    });
    await screen.unmount();
  });

  it('moves its bars while it is heard, still under reduced motion, and marks a recall', async () => {
    const quiet = await renderDir(<CallFlash call={CALL} />, { dir });
    expect(document.querySelector('[data-slot="call-wave"]')).toBeNull();
    expect(flash()?.textContent).not.toContain(rtl ? 'إعادة نداء' : 'Called again');
    await quiet.unmount();
    const heard = await renderDir(<CallFlash call={{ ...CALL, recall: true }} sounds />, { dir });
    const bar = one('[data-slot="call-wave"] > :nth-child(2)');
    expect(getComputedStyle(bar).animationName).toBe('shifa-sound-wave');
    expect(bar.getBoundingClientRect().width).toBeGreaterThan(5);
    expect(flash()?.textContent).toContain(rtl ? 'إعادة نداء' : 'Called again');
    await heard.unmount();
    const still = await renderDir(
      <div data-motion="reduce">
        <CallFlash call={CALL} sounds />
      </div>,
      { dir },
    );
    expect(getComputedStyle(one('[data-slot="call-wave"] > *')).animationName).toBe('none');
    await still.unmount();
  });

  it('a sound test looks calmer and says it calls nobody', async () => {
    const screen = await renderDir(
      <CallFlash call={{ id: 't', number: 1, to: '' }} sounds test />,
      {
        dir,
      },
    );
    const el = one('[data-slot="call-flash"]');
    expect(el.textContent).toBe(rtl ? 'اختبار1هذا ليس نداءً لأحد' : 'Test1This calls nobody');
    expect(getComputedStyle(el).backgroundColor).toBe(tokenColor('--shifa-color-bg-surface', el));
    await expectAxeClean(document.body);
    await screen.unmount();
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
