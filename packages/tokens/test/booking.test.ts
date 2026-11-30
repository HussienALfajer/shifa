// A-04 criterion 21 (slice A-04-02): the booking palette, eight keys a type's colour is chosen
// from (`teal`, `blue`, `indigo`, `plum`, `rose`, `amber`, `olive`, `slate`), each with
// `color.booking.<key>.bg`, `.fg` and `.border` in light and dark. The block's text on its fill
// reaches 6.1 : 1 and its border 3 : 1 against the surface it sits on (`color.bg.surface`), in
// both themes; the keys are the same as the contract's `BookingColour`. Red stays the alert's.
import { describe, expect, it } from 'vitest';
import { contrastRatio, flatten, indexTokens, loadSources, resolve } from '../src/index.ts';

/** `BOOKING_COLOURS` of @shifa/contracts, in its order (pinned there by its own test). */
const BOOKING_COLOURS = ['teal', 'blue', 'indigo', 'plum', 'rose', 'amber', 'olive', 'slate'];

const sources = loadSources();
const index = indexTokens(flatten(sources));
const MODES = [undefined, 'dark'] as const;

const hexOf = (path: string, mode: (typeof MODES)[number]): string => {
  const value = resolve(index, path, mode) as { hex?: string } | null;
  if (typeof value?.hex !== 'string') throw new Error(`${path} has no hex`);
  return value.hex;
};

describe('the booking palette', () => {
  it('has exactly the contract’s eight keys', () => {
    const keys = [...index.keys()]
      .filter((p) => p.startsWith('color.booking.'))
      .map((p) => p.split('.')[2]);
    expect([...new Set(keys)]).toEqual([...BOOKING_COLOURS]);
  });

  it.each([...BOOKING_COLOURS])('%s has bg, fg and border in light and dark', (key) => {
    for (const part of ['bg', 'fg', 'border']) {
      const token = index.get(`color.booking.${key}.${part}`);
      expect(token, `${key}.${part}`).toBeDefined();
      expect(token?.modes['dark'], `${key}.${part} dark`).toBeDefined();
    }
  });

  it.each([...BOOKING_COLOURS])('%s: text on fill ≥ 6.1 and border on surface ≥ 3', (key) => {
    for (const mode of MODES) {
      const fg = hexOf(`color.booking.${key}.fg`, mode);
      const bg = hexOf(`color.booking.${key}.bg`, mode);
      const border = hexOf(`color.booking.${key}.border`, mode);
      const surface = hexOf('color.bg.surface', mode);
      expect(contrastRatio(fg, bg), `${key} ${mode ?? 'light'} text`).toBeGreaterThanOrEqual(6.1);
      expect(
        contrastRatio(border, surface),
        `${key} ${mode ?? 'light'} border`,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it('never uses the alert red', () => {
    for (const key of BOOKING_COLOURS) {
      for (const part of ['bg', 'fg', 'border']) {
        for (const mode of MODES) {
          const token = index.get(`color.booking.${key}.${part}`);
          const raw = JSON.stringify(mode ? token?.modes['dark'] : token?.value);
          expect(raw, `${key}.${part}`).not.toContain('crimson');
        }
      }
    }
  });
});
