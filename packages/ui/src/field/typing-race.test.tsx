// What is typed while the page is about to draw something else is kept (found in A-07-12: a blood
// pressure typed as the ranges arrived was wiped). A render is asked for, the page stays busy, and
// a real key press (through the browser, not `dispatchEvent`, which hides the gap between two
// listeners) is handled before that render, in an empty field.
import { useState } from 'react';
import { expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { renderDir } from '../../test/support/index.ts';
import { DecimalField } from '../decimal-field/decimal-field.tsx';
import { Input } from '../input/input.tsx';
import { Textarea } from '../textarea/textarea.tsx';

const FIELDS = {
  DecimalField: (value: string, onValueChange: (next: string) => void) => (
    <DecimalField label="الوزن" scale={1} value={value} onValueChange={onValueChange} />
  ),
  Input: (value: string, onValueChange: (next: string) => void) => (
    <Input label="الاسم" value={value} onValueChange={onValueChange} />
  ),
  Textarea: (value: string, onValueChange: (next: string) => void) => (
    <Textarea label="ملاحظة" value={value} onValueChange={onValueChange} />
  ),
};
const TIMES = 30;

let drawAgain: () => void = () => undefined;
let clear: () => void = () => undefined;

function Form({ name }: { name: keyof typeof FIELDS }) {
  const [round, setRound] = useState(0);
  const [value, setValue] = useState('');
  drawAgain = () => {
    setRound((r) => r + 1);
  };
  clear = () => {
    setValue('');
  };
  return (
    <>
      {FIELDS[name](value, setValue)}
      <i>{round}</i>
    </>
  );
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function busy(ms: number) {
  const until = performance.now() + ms;
  while (performance.now() < until);
}

it.each(['DecimalField', 'Input', 'Textarea'] as const)(
  '%s keeps the first number typed while another render waits',
  async (name) => {
    const screen = await renderDir(<Form name={name} />);
    const field = screen.getByRole('textbox').element() as HTMLInputElement;
    const browser = cdp() as unknown as { send: (method: string, params: object) => Promise<void> };
    const kept: string[] = [];
    for (let i = 0; i < TIMES; i += 1) {
      clear();
      await pause(40);
      field.focus();
      await pause(20);
      const sent = browser.send('Input.insertText', { text: '7' });
      setTimeout(() => {
        drawAgain();
        busy(30);
      }, i % 6);
      await sent;
      await pause(60);
      kept.push(field.value);
    }
    expect(kept).toEqual(Array.from({ length: TIMES }, () => '7'));
  },
  60_000,
);
