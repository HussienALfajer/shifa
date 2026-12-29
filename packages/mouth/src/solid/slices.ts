// What takes long is done in slices, so that the page answers meanwhile.
import type { Steps } from './jaw.ts';

/** As long as the page may be kept from answering while a mouth is built. */
const SLICE_MS = 12;
export const breathe = () =>
  new Promise<void>((go) => {
    setTimeout(go, 0);
  });

/** Null when something newer took its place; `spent` hears how long each slice was. */
export async function inSlices<T>(
  steps: Steps<T>,
  wanted: () => boolean,
  spent: (ms: number) => void = () => undefined,
): Promise<{ readonly made: T } | null> {
  for (;;) {
    const start = performance.now();
    let step = steps.next();
    while (step.done !== true && performance.now() - start < SLICE_MS) step = steps.next();
    spent(performance.now() - start);
    if (step.done === true) return { made: step.value };
    await breathe();
    if (!wanted()) return null;
  }
}
