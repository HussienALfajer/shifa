// Review of A-05-10 (B2): clinic web renders inside React's StrictMode, which runs every effect,
// its cleanup and the effect again on mount. A call shown on mount must still end and report.
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderDir } from '../../test/support/index.ts';
import { CallFlash } from './call-flash.tsx';

describe('CallFlash under StrictMode', () => {
  it('ends the call it mounted with and reports it once', async () => {
    const onDone = vi.fn();
    const screen = await renderDir(
      <StrictMode>
        <CallFlash call={{ id: 'c1', number: 13, to: 'العيادة 3' }} duration={60} onDone={onDone} />
      </StrictMode>,
    );
    expect(document.querySelector('[data-slot="call-flash"]')).not.toBeNull();
    await vi.waitFor(() => {
      expect(onDone).toHaveBeenCalledWith('c1');
    });
    expect(document.querySelector('[data-slot="call-flash"]')).toBeNull();
    expect(onDone).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });
});
