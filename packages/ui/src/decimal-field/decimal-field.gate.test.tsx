// RTL gate (slice A-07-10 checkpoint 1): DecimalField in Arabic RTL and English LTR. It accepts
// Arabic-Indic and Western digits, «٫» and a comma, and reports Western decimal text (OD-20,
// OD-214); it refuses a place too many, a value out of range and a minus in words, and never
// rounds or corrects; an amount is grouped only once the field is left; the number and its unit
// read left to right in both directions; axe is clean. Arrows and popups do not apply (n/a).
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  expectAxeClean,
  expectDigitsAccepted,
  expectFocusRing,
  renderDir,
} from '../../test/support/index.ts';
import { DecimalField, type DecimalFieldProps } from './decimal-field.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const poll = (fn: () => unknown, message: string) => expect.poll(fn, { timeout: 1000, message });

async function setup(dir: 'rtl' | 'ltr', props: Partial<DecimalFieldProps> = {}) {
  const onValueChange = vi.fn();
  const screen = await renderDir(
    <DecimalField
      label="الحرارة"
      unit="°C"
      scale={1}
      min="25"
      max="45"
      onValueChange={onValueChange}
      {...props}
    />,
    { dir },
  );
  const input = screen.getByRole('textbox').element() as HTMLInputElement;
  const paste = async (text: string) => {
    input.focus();
    const data = new DataTransfer();
    data.setData('text/plain', text);
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
    await userEvent.fill(input, text);
  };
  const last = () => onValueChange.mock.lastCall?.[0] as unknown;
  return { screen, input, onValueChange, last, paste };
}

const errorOf = () => document.querySelector('[data-slot="field-error"]')?.textContent ?? null;

describe.each(DIRS)('DecimalField gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it('accepts Arabic-Indic and Western digits and keeps Western ones', async () => {
    const { input } = await setup(dir, { scale: 2, min: undefined, max: undefined });
    await expectDigitsAccepted({ input, stored: () => input.value });
  });

  it.each([
    ['٣٧٫٩', '37.9'],
    ['37,9', '37.9'],
    ['37.9', '37.9'],
  ])('typed %s is reported as the text %s', async (typed, text) => {
    const { input, last } = await setup(dir);
    await userEvent.type(input, typed);
    await poll(last, 'reported').toBe(text);
    expect(input.value).toBe(text);
    expect(errorOf()).toBeNull();
  });

  it('keeps the caret in place when a digit is typed inside the number', async () => {
    const { input, last } = await setup(dir, { defaultValue: '3.9' });
    input.focus();
    input.setSelectionRange(1, 1);
    await userEvent.keyboard('٧');
    await poll(last, 'the digit lands at the caret').toBe('37.9');
    expect(input.selectionStart).toBe(2);
  });

  it.each([
    ['1 250', '1250'],
    ['37 .9', '37.9'],
    ['1٬250', '1250'],
  ])('a dropped mark never moves the next digit: %s', async (typed, number) => {
    const { input, last } = await setup(dir, { max: undefined, min: '0' });
    await userEvent.click(input);
    for (const key of typed) await userEvent.keyboard(key);
    await poll(last, 'the digits in the order typed').toBe(number);
    expect(input.value).toBe(number);
    expect(input.selectionStart).toBe(number.length);
  });

  it('a mark dropped inside the number leaves the caret where it was', async () => {
    const { input, last } = await setup(dir, { max: undefined, defaultValue: '1250.5' });
    input.focus();
    input.setSelectionRange(1, 1);
    await userEvent.keyboard(' ');
    expect(input.value).toBe('1250.5');
    await poll(() => input.selectionStart, 'the caret').toBe(1);
    await userEvent.keyboard('3');
    await poll(last, 'the next digit lands there').toBe('13250.5');
  });

  it('never suggests a number it would refuse', async () => {
    const { input } = await setup(dir, { max: '45' });
    await userEvent.type(input, '45.05');
    await poll(errorOf, 'only the accepted side').toBe(
      ar ? 'رقم عشري واحد فقط: 45.0' : 'One decimal place only: 45.0',
    );
  });

  it('is a decimal text field, not a spinbutton, with its unit read after the name', async () => {
    const { screen, input } = await setup(dir);
    expect(input.inputMode).toBe('decimal');
    expect(input.autocomplete).toBe('off');
    expect(screen.container.querySelector('[role="spinbutton"]')).toBeNull();
    await expect.element(screen.getByRole('textbox', { name: 'الحرارة' })).toBeInTheDocument();
    expect(input).toHaveAccessibleDescription('°C');
  });

  it('keeps «64.» while typing and tidies it when the field is left', async () => {
    const { input, last } = await setup(dir, { label: 'الوزن', max: '500' });
    await userEvent.type(input, '64.');
    expect(input.value).toBe('64.');
    expect(last()).toBe('64.');
    expect(errorOf()).toBeNull();
    await userEvent.tab();
    await poll(last, 'tidied').toBe('64');
    expect(input.value).toBe('64');
    expect(errorOf()).toBeNull();
  });

  it('Enter tidies the number for the form it submits', async () => {
    const { input, last } = await setup(dir);
    await userEvent.type(input, '37.{Enter}');
    await poll(last, 'tidied').toBe('37');
  });

  it('refuses a place too many in words and never rounds it', async () => {
    const { input, last } = await setup(dir);
    await userEvent.type(input, '37.95');
    await poll(errorOf, 'the message').toBe(
      ar ? 'رقم عشري واحد فقط: 37.9 أو 38.0' : 'One decimal place only: 37.9 or 38.0',
    );
    await userEvent.tab();
    expect(input.value).toBe('37.95');
    expect(last()).toBe('37.95');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/37\.9/);
  });

  it('says the range above the maximum at once, below the minimum when left', async () => {
    const { input } = await setup(dir);
    const range = ar ? 'الحرارة بين 25 و45' : 'الحرارة: between 25 and 45';
    await userEvent.type(input, '52');
    await poll(errorOf, 'above').toBe(range);
    await userEvent.clear(input);
    await userEvent.type(input, '9');
    await poll(errorOf, 'on the way to 90 or 9').toBeNull();
    await userEvent.tab();
    await poll(errorOf, 'below').toBe(range);
  });

  it('refuses a minus, unless negative values are allowed', async () => {
    const { screen, input } = await setup(dir, { min: undefined, max: undefined });
    await userEvent.type(input, '-5');
    await poll(errorOf, 'refused').toBe(ar ? 'لا قيم سالبة هنا' : 'No negative values here');
    await screen.unmount();
    const other = await setup(dir, { label: 'الانحراف', min: '-10', allowNegative: true });
    const field = other.screen.getByRole('textbox', { name: 'الانحراف' });
    await userEvent.type(field, '-5');
    await userEvent.tab();
    expect(other.last()).toBe('-5');
    expect(field.element()).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('refuses letters in words and keeps them for the writer to fix', async () => {
    const { input } = await setup(dir);
    await userEvent.type(input, '37x');
    await poll(errorOf, 'the message').toContain(ar ? 'اكتب رقمًا فقط' : 'Type a number only');
    expect(input.value).toBe('37x');
  });

  it('shows the caller’s error in place of its own', async () => {
    const { input } = await setup(dir, { defaultValue: '52', error: 'الحد الأعلى 10 بالمئة' });
    expect(errorOf()).toBe('الحد الأعلى 10 بالمئة');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('groups an amount once left, and reads a pasted one', async () => {
    const { input, last, paste } = await setup(dir, {
      label: 'المبلغ',
      unit: undefined,
      prefix: 'ل.س',
      scale: 2,
      min: '0',
      max: undefined,
      defaultValue: '1250000',
    });
    expect(input.value).toBe('1,250,000');
    input.focus();
    await poll(() => input.value, 'plain while typing').toBe('1250000');
    await paste('1,250.5');
    await poll(last, 'pasted with its grouping').toBe('1250.5');
    await userEvent.tab();
    await poll(() => input.value, 'grouped').toBe('1,250.5');
    await paste('1,250');
    await poll(last, 'one group, pasted').toBe('1250');
    expect(input).toHaveAccessibleDescription(/ل\.س/);
  });

  it('puts the number before its unit, left to right, in both directions', async () => {
    const { screen, input } = await setup(dir, { defaultValue: '37.9' });
    const unit = screen.getByText('°C').element().getBoundingClientRect();
    expect(unit.left).toBeGreaterThanOrEqual(input.getBoundingClientRect().right - 1);
    expect(getComputedStyle(input).direction).toBe('ltr');
  });

  it('disabled takes no text; read-only takes focus and no text', async () => {
    const off = await setup(dir, { disabled: true, defaultValue: '52' });
    await expect.element(off.screen.getByRole('textbox')).toBeDisabled();
    expect(errorOf()).toBeNull();
    await off.screen.unmount();
    const read = await setup(dir, { readOnly: true, defaultValue: '37.9', size: 'sm' });
    await userEvent.tab();
    expect(document.activeElement).toBe(read.input);
    await userEvent.keyboard('5');
    expect(read.input.value).toBe('37.9');
    expect(read.onValueChange).not.toHaveBeenCalled();
  });

  it('follows a controlled value, and shows the focus ring', async () => {
    function Held() {
      const [value, setValue] = useState('37.9');
      return (
        <>
          <DecimalField label="الحرارة" scale={1} value={value} onValueChange={setValue} />
          <button
            type="button"
            onClick={() => {
              setValue('38');
            }}
          >
            38
          </button>
        </>
      );
    }
    const screen = await renderDir(<Held />, { dir });
    const input = screen.getByRole('textbox').element() as HTMLInputElement;
    await userEvent.click(screen.getByRole('button', { name: '38' }));
    await poll(() => input.value, 'the new value').toBe('38');
    await userEvent.tab({ shift: true });
    await expectFocusRing(input);
    await userEvent.keyboard('{End}٫٥');
    await poll(() => input.value, 'typed through the caller').toBe('38.5');
  });

  it('has no axe violations', async () => {
    const { screen } = await setup(dir, { defaultValue: '52', hint: 'رقم عشري واحد' });
    await expectAxeClean(screen.container);
  });
});
