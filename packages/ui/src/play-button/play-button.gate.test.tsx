// RTL gate (slice A-10-04): PlayButton in Arabic RTL and English LTR. A press plays, the next one
// stops; its words say what the press does; the line fills from the reading start over the clip's
// length and stands still under reduced motion; axe is clean in both themes.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { PlayButton } from './play-button.tsx';

const nothing = () => undefined;

function Player({ onPlay, onStop }: { onPlay: () => void; onStop: () => void }) {
  const [playing, setPlaying] = useState(false);
  return (
    <PlayButton
      playing={playing}
      onPlay={() => {
        setPlaying(true);
        onPlay();
      }}
      onStop={() => {
        setPlaying(false);
        onStop();
      }}
    />
  );
}

const line = (container: Element) => container.querySelector('[data-slot="play-progress"]');

describe.each(['rtl', 'ltr'] as const)('PlayButton gate in %s', (dir) => {
  const [play, stop] = dir === 'rtl' ? ['استمع', 'أوقفه'] : ['Listen', 'Stop'];

  it('plays, then stops, by the pointer and the keyboard', async () => {
    const onPlay = vi.fn();
    const onStop = vi.fn();
    const screen = await renderDir(<Player onPlay={onPlay} onStop={onStop} />, { dir });
    await screen.getByRole('button', { name: play }).click();
    expect(onPlay).toHaveBeenCalledTimes(1);
    await expect.element(screen.getByRole('button', { name: stop })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(onStop).toHaveBeenCalledTimes(1);
    await expect.element(screen.getByRole('button', { name: play })).toBeInTheDocument();
  });

  it('names what it plays after the word', async () => {
    const screen = await renderDir(
      <PlayButton playing={false} onPlay={nothing} onStop={nothing} subject="العيادة رقم 3" />,
      { dir },
    );
    await expect.element(screen.getByRole('button')).toHaveAccessibleName(`${play}: العيادة رقم 3`);
  });

  it('fills its line over the clip, from the reading start', async () => {
    const screen = await renderDir(
      <PlayButton playing durationMs={2400} onPlay={nothing} onStop={nothing} />,
      { dir },
    );
    const bar = line(screen.container);
    if (bar === null) throw new Error('no line');
    const style = getComputedStyle(bar);
    expect(style.animationDuration).toBe('2.4s');
    expect(style.transformOrigin.startsWith('0px')).toBe(dir === 'ltr');
    await screen.unmount();
    const still = await renderDir(
      <div data-motion="reduce">
        <PlayButton playing durationMs={2400} onPlay={nothing} onStop={nothing} />
      </div>,
      { dir },
    );
    const quiet = line(still.container);
    expect(quiet && getComputedStyle(quiet).animationName).toBe('none');
  });

  it('starts its line again for the next clip', async () => {
    function Clips() {
      const [playId, setPlayId] = useState('n.1');
      const next = () => {
        setPlayId('n.2');
      };
      return (
        <PlayButton playing durationMs={2400} playId={playId} onPlay={nothing} onStop={next} />
      );
    }
    const screen = await renderDir(<Clips />, { dir });
    const first = line(screen.container);
    expect(first).not.toBeNull();
    await screen.getByRole('button').click();
    await expect.poll(() => line(screen.container) === first).toBe(false);
    expect(line(screen.container)).not.toBeNull();
  });

  it('a disabled one does nothing', async () => {
    const onPlay = vi.fn();
    const screen = await renderDir(
      <PlayButton playing={false} onPlay={onPlay} onStop={nothing} disabled />,
      { dir },
    );
    await screen.getByRole('button').click({ force: true });
    expect(onPlay).not.toHaveBeenCalled();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        <PlayButton playing={false} onPlay={nothing} onStop={nothing} />
        <PlayButton playing onPlay={nothing} onStop={nothing} />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
