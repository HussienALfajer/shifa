// B-01a criterion 8: a tooth's number typed as two digits.
import { afterEach, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { useTyped, WAIT_MS } from '../src/typed.ts';

const given: number[] = [];
let press: (key: string) => boolean = () => false;
function Typing() {
  const [typed, take] = useTyped((n) => given.push(n));
  press = take;
  return <output>{typed}</output>;
}
const waiting = () => document.querySelector('output')?.textContent;
afterEach(() => {
  given.length = 0;
});

it('takes two digits, however fast, and shows the first while it waits', async () => {
  await render(<Typing />);
  expect([press('4'), press('٦')]).toEqual([true, true]);
  expect(given).toEqual([46]);
  press('1');
  await expect.poll(waiting).toBe('1');
  press('1');
  await expect.poll(waiting).toBe('');
  expect(given).toEqual([46, 11]);
  expect(press('a')).toBe(false);
});

it('gives only the numbers of teeth, and a digit that begins none does not wait', async () => {
  await render(<Typing />);
  for (const key of '946') press(key);
  expect(given).toEqual([46]);
  for (const key of '4911') press(key);
  expect(given).toEqual([46, 11]);
});

it('forgets a first digit that was left alone', async () => {
  await render(<Typing />);
  press('4');
  await expect.poll(waiting).toBe('4');
  await expect.poll(waiting, { timeout: WAIT_MS + 1500 }).toBe('');
  press('1');
  press('6');
  expect(given).toEqual([16]);
});
