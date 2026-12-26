// Review of A-05-10 (B2): clinic web renders inside React's StrictMode, which runs every effect,
// its cleanup and the effect again on mount. A call shown on mount must still end and report.
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDir } from '../../test/support/index.ts';
import { CallFlash } from './call-flash.tsx';

const flash = () => document.querySelector('[data-slot="call-flash"]');

describe('CallFlash under StrictMode', () => {
  // The flash's own clock is the test's: a slow machine cannot end the call before it is looked at.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ends the call it mounted with and reports it once', async () => {
    const onDone = vi.fn();
    const screen = await renderDir(
      <StrictMode>
        <CallFlash call={{ id: 'c1', number: 13, to: 'العيادة 3' }} duration={60} onDone={onDone} />
      </StrictMode>,
    );
    vi.advanceTimersByTime(59);
    expect(flash()).not.toBeNull();
    expect(onDone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onDone).toHaveBeenCalledWith('c1');
    // Reported in the step that ends the call, so a screen can give the next one with no blank
    // between; React takes the flash off the page a moment later, so that is waited for.
    vi.useRealTimers();
    await vi.waitFor(() => {
      expect(flash()).toBeNull();
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });
});
