// QrCode change (A-05-01, component change 1, approved by the owner 2026-12-01): the ticket's
// public link printed at a size in millimetres (30 mm on 80 mm paper, 26 mm on 58 mm); the code
// fills the plate, quiet zone included, and the screen size stays 150 px without it.
import { describe, expect, it } from 'vitest';
import { renderDir } from '../../test/support/index.ts';
import { QrCode } from './qr-code.tsx';

/** The one element `selector` finds in `scope`; a missing one fails the test. */
function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const LINK = 'https://q.shifa.example/t/Qm7xK2pV9cR4sLw8Zt1bNa';
const plate = () => one('[data-slot="qr-code"]');
const mm = (n: number) => (n * 96) / 25.4;

describe('QrCode print size', () => {
  it.each([30, 26])('is %i mm square when printSize is given', async (size) => {
    const screen = await renderDir(<QrCode value={LINK} label="رمز QR" printSize={size} />);
    const box = plate().getBoundingClientRect();
    expect(box.width).toBeCloseTo(mm(size), 0);
    expect(box.height).toBeCloseTo(mm(size), 0);
    const svg = one('svg', plate()).getBoundingClientRect();
    expect(svg.width).toBeGreaterThan(mm(size) - 3);
    await screen.unmount();
  });

  it('stays 150 px without it', async () => {
    const screen = await renderDir(<QrCode value={LINK} label="رمز QR" />);
    expect(plate().getBoundingClientRect().width).toBeCloseTo(150, 0);
    await screen.unmount();
  });
});
