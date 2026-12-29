// B-01a criterion 21: a device without WebGL gets the flat drawing, whatever was asked for.
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { useDrawing, WISH_KEY } from '../src/drawing.ts';
import { Page } from './mount.tsx';

function Device() {
  const { drawing, canChoose, onFail } = useDrawing();
  return (
    <>
      <Page drawing={drawing} onFail={onFail} />
      <output>{String(canChoose)}</output>
    </>
  );
}

it('draws flat, and offers no choice', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  localStorage.setItem(WISH_KEY, 'solid');
  await render(<Device />);
  expect(document.querySelector('[data-drawing="flat"]')).not.toBeNull();
  expect(document.querySelector('canvas')).toBeNull();
  expect(document.querySelector('output')?.textContent).toBe('false');
  localStorage.clear();
});
