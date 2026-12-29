// B-01a criterion 21: the choice of drawing, what the solid mouth reports, and what the device keeps.
import { beforeEach, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { SLOW_KEY, useDrawing, WISH_KEY } from '../src/drawing.ts';
import { canvas, Page } from './mount.tsx';

function Device() {
  const { drawing, canChoose, choose, onFail } = useDrawing();
  return (
    <>
      <Page drawing={drawing} onFail={onFail} width={420} />
      <output>{canChoose ? drawing : 'only flat'}</output>
      {/* Each by its name: a slow device may turn to the flat one at the very moment of a press. */}
      {(['solid', 'flat'] as const).map((wish) => (
        <button
          key={wish}
          type="button"
          onClick={() => {
            choose(wish);
          }}
        >
          {`ask ${wish}`}
        </button>
      ))}
      <button
        type="button"
        onClick={() => {
          onFail('slow');
        }}
      >
        slow
      </button>
    </>
  );
}
const told = () => document.querySelector('output')?.textContent;
const drawing = () => document.querySelector('[data-drawing]')?.getAttribute('data-drawing');

beforeEach(() => {
  localStorage.clear();
});

it('keeps the person’s own choice on the device', async () => {
  const page = await render(<Device />);
  expect(told()).toBe('solid');
  await page.getByText('ask flat').click();
  await expect.poll(drawing).toBe('flat');
  expect(localStorage.getItem(WISH_KEY)).toBe('flat');
  await page.unmount();
  await render(<Device />);
  await expect.poll(drawing).toBe('flat');
});

it('goes flat on a device that was too slow, unless the person asks for the solid one', async () => {
  const page = await render(<Device />);
  await page.getByText('slow').click();
  await expect.poll(drawing).toBe('flat');
  expect(localStorage.getItem(SLOW_KEY)).toBe('yes');
  await page.getByText('ask solid').click();
  await expect.poll(drawing).toBe('solid');
});

// Last: what was lost once is not trusted again on this page.
it('goes flat when the graphics card takes the picture away', async () => {
  localStorage.setItem(WISH_KEY, 'solid');
  await render(<Device />);
  await expect
    .poll(() => document.querySelector('[data-ready]'), { timeout: 30_000 })
    .not.toBeNull();
  canvas().dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  await expect.poll(told).toBe('only flat');
  await expect.poll(drawing).toBe('flat');
  expect(document.querySelectorAll('[data-tooth]')).toHaveLength(32);
});
