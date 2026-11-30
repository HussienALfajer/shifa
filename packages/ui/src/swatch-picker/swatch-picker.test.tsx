// SwatchPicker (A-04-01, sheet A04SheetSwatchPicker approved by the owner 2026-11-30): a radio
// group of the eight booking palette colours, each with its name written on the swatch (spec gap
// 32), so the choice never rests on seeing the colour, and how many types use it. One Tab stop on
// the chosen colour, arrows move and choose in the reading direction; the chosen swatch carries a
// thick ring and heavier text; disabled (read only) takes no choice. Colours come from the booking
// tokens; four columns, two when narrow.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  arrows,
  expectAxeClean,
  expectFocusRing,
  renderDir,
  tokenColor,
} from '../../test/support/index.ts';
import { BOOKING_HUES, type BookingHue, SwatchPicker } from './swatch-picker.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const NAMES = {
  rtl: ['فيروزي', 'أزرق', 'نيلي', 'برقوقي', 'وردي', 'كهرماني', 'زيتوني', 'رمادي'],
  ltr: ['Teal', 'Blue', 'Indigo', 'Plum', 'Rose', 'Amber', 'Olive', 'Slate'],
} as const;
const COUNTS = { teal: 1, blue: 1, plum: 2 } as const;

/** A swatch by its colour's name; a used colour's name goes on with its count. */
const swatch = (name: string) => ({ name, exact: false });

const poll = (fn: () => unknown, message: string) => expect.poll(fn, { timeout: 500, message });

function Picker({
  start = 'indigo',
  disabled,
  onChange,
}: {
  start?: BookingHue | null;
  disabled?: boolean;
  onChange?: (hue: BookingHue) => void;
}) {
  const [value, setValue] = useState<BookingHue | null>(start);
  return (
    <SwatchPicker
      value={value}
      counts={COUNTS}
      hint="ألوان لوحة الحجز الثابتة."
      onValueChange={(hue) => {
        setValue(hue);
        onChange?.(hue);
      }}
      {...(disabled === undefined ? {} : { disabled })}
    />
  );
}

describe.each(DIRS)('SwatchPicker in %s', (dir) => {
  it('is a radio group named by its label, with the eight palette colours in order', async () => {
    const screen = await renderDir(<Picker />, { dir });
    const label = dir === 'rtl' ? 'اللون' : 'Colour';
    const group = screen.getByRole('radiogroup', { name: label }).element();
    const radios = [...group.querySelectorAll('[role="radio"]')];
    expect(BOOKING_HUES).toEqual([
      'teal',
      'blue',
      'indigo',
      'plum',
      'rose',
      'amber',
      'olive',
      'slate',
    ]);
    expect(radios).toHaveLength(8);
    NAMES[dir].forEach((name, i) => {
      expect(radios[i]?.textContent).toContain(name);
    });
    await screen.unmount();
  });

  it('names each swatch with its colour and how many types use it', async () => {
    const screen = await renderDir(<Picker />, { dir });
    const plum = dir === 'rtl' ? 'برقوقي، يستعمله 2' : 'Plum, used by 2';
    expect(screen.getByRole('radio', { name: plum, exact: true }).element()).toBeTruthy();
    const rose = NAMES[dir][4];
    expect(screen.getByRole('radio', { name: rose, exact: true }).element()).toBeTruthy();
    expect(screen.getByRole('radio', { name: plum }).element().textContent).toContain('2');
    await screen.unmount();
  });

  it('checks the chosen colour and marks it by more than colour', async () => {
    const screen = await renderDir(<Picker />, { dir });
    const indigo = screen.getByRole('radio', swatch(NAMES[dir][2])).element() as HTMLElement;
    const blue = screen.getByRole('radio', swatch(NAMES[dir][1])).element() as HTMLElement;
    expect(indigo.getAttribute('aria-checked')).toBe('true');
    expect(blue.getAttribute('aria-checked')).toBe('false');
    expect(Number(getComputedStyle(indigo).fontWeight)).toBeGreaterThan(
      Number(getComputedStyle(blue).fontWeight),
    );
    expect(getComputedStyle(indigo).outlineStyle).not.toBe('none');
    expect(getComputedStyle(blue).outlineStyle).toBe('none');
    await screen.unmount();
  });

  it('paints each swatch from its booking tokens', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const screen = await renderDir(<Picker />, { dir, theme });
      const amber = screen.getByRole('radio', swatch(NAMES[dir][5])).element();
      const style = getComputedStyle(amber);
      expect(style.backgroundColor).toBe(tokenColor('--shifa-color-booking-amber-bg', amber));
      expect(style.color).toBe(tokenColor('--shifa-color-booking-amber-fg', amber));
      expect(style.borderTopColor).toBe(tokenColor('--shifa-color-booking-amber-border', amber));
      await screen.unmount();
    }
  });

  it('has one Tab stop on the chosen colour; arrows move and choose in the reading direction', async () => {
    const onChange = vi.fn();
    const screen = await renderDir(<Picker onChange={onChange} />, { dir });
    const radio = (i: number) =>
      screen.getByRole('radio', swatch(NAMES[dir][i] ?? '')).element() as HTMLElement;
    await userEvent.tab();
    expect(document.activeElement).toBe(radio(2));
    await expectFocusRing(radio(2));
    const { forward, backward } = arrows(dir);
    await userEvent.keyboard(`{${forward}}`);
    await poll(() => document.activeElement, 'forward to plum').toBe(radio(3));
    expect(onChange).toHaveBeenLastCalledWith('plum');
    expect(radio(3).getAttribute('aria-checked')).toBe('true');
    await userEvent.keyboard(`{${backward}}`);
    await poll(() => document.activeElement, 'back to indigo').toBe(radio(2));
    await userEvent.tab();
    expect(screen.getByRole('radiogroup').element().contains(document.activeElement)).toBe(false);
    await screen.unmount();
  });

  it('with nothing chosen, Tab enters on the first colour and a press chooses', async () => {
    const onChange = vi.fn();
    // Tab starts from a button before the picker: the test before tabbed out of the page.
    const screen = await renderDir(
      <>
        <button type="button">قبل</button>
        <Picker start={null} onChange={onChange} />
      </>,
      { dir },
    );
    const radios = [...document.querySelectorAll('[role="radio"]')];
    expect(radios.every((r) => r.getAttribute('aria-checked') === 'false')).toBe(true);
    screen.getByRole('button', { name: 'قبل' }).element().focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(radios[0]);
    await userEvent.click(screen.getByRole('radio', swatch(NAMES[dir][4])));
    expect(onChange).toHaveBeenCalledWith('rose');
    await screen.unmount();
  });

  it('disabled (read only) takes no choice', async () => {
    const onChange = vi.fn();
    const screen = await renderDir(<Picker disabled onChange={onChange} />, { dir });
    await userEvent.click(screen.getByRole('radio', swatch(NAMES[dir][0])), { force: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole('radio', swatch(NAMES[dir][2])).element().getAttribute('aria-checked'),
    ).toBe('true');
    await screen.unmount();
  });

  it('lays the swatches in four columns, two when narrow', async () => {
    for (const [width, columns] of [
      [600, 4],
      [358, 2],
    ] as const) {
      const screen = await renderDir(
        <div style={{ width: `${String(width)}px` }}>
          <Picker />
        </div>,
        { dir },
      );
      const radios = [...document.querySelectorAll('[role="radio"]')];
      const tops = new Set(radios.map((r) => Math.round(r.getBoundingClientRect().top)));
      expect(tops.size, `${String(width)} px`).toBe(8 / columns);
      await screen.unmount();
    }
  });

  it('is clean under axe, light and dark, and disabled', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const screen = await renderDir(<Picker />, { dir, theme });
      await expectAxeClean(document.body);
      await screen.unmount();
    }
    const screen = await renderDir(<Picker disabled />, { dir });
    await expectAxeClean(document.body);
    await screen.unmount();
  });
});
