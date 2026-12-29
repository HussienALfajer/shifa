// The mouth in the dark room, on both drawings (spec B-01b criteria 8 and 10).
import {
  marksOf,
  shownOf,
  standing,
  type Told,
  tellTooth,
  treatedMarks,
} from '@shifa/dental-chart';
import { Chart } from '@shifa/dental-chart/testing';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import type { Drawing } from '../src/props.ts';
import { atTime, firstLook, type ToldLook } from '../src/told/look.ts';
import { ToldMouth } from '../src/told/told-mouth.tsx';

const { mouth } = new Chart()
  .caries(46)
  .plan(46, 'root_canal')
  .plan(46, 'crown')
  .add(35, 'missing')
  .plan(35, 'implant');
const now = marksOf(mouth.teeth, shownOf(mouth.records, 'existing'));
const after = treatedMarks(marksOf(mouth.teeth, standing(mouth.records)));
const words = {
  mouth: 'الفم',
  right: 'يمين المريض',
  left: 'يسار المريض',
  building: 'يُبنى الفم',
  now: 'الآن',
  after: 'بعد العلاج',
};

interface Seen {
  pressed: number[];
  look: ToldLook;
  tell: (n: number | null, time?: 'now' | 'both' | 'after') => void;
}
function Room({ drawing, seen }: { drawing: Drawing; seen: Seen }) {
  const [story, setStory] = useState<Told | null>(null);
  const [look, setLook] = useState(() => firstLook(null));
  // biome-ignore lint: the test looks in from outside
  seen.look = look;
  seen.tell = (n, time) => {
    const next = n === null ? null : tellTooth(mouth, { tooth: n, beside: false }, 'self');
    setStory(next);
    const first = firstLook(next);
    setLook(next && time ? atTime(first, next, time) : first);
  };
  return (
    <main data-theme="dark" style={{ width: 900, height: 500 }}>
      <ToldMouth
        drawing={drawing}
        teeth={mouth.teeth}
        now={now}
        after={after}
        story={story}
        look={look}
        words={words}
        onPress={(n) => seen.pressed.push(n)}
        onTurned={() => {
          setLook((l) => ({ ...l, byHand: true, spin: false }));
        }}
        onZoom={(by) => {
          setLook((l) => ({ ...l, zoom: Math.max(1, l.zoom * by) }));
        }}
        onSpun={() => {
          setLook((l) => ({ ...l, spin: false }));
        }}
        onFail={(why) => {
          throw new Error(why);
        }}
      />
    </main>
  );
}
const open = async (drawing: Drawing) => {
  const seen = { pressed: [] } as unknown as Seen;
  const page = await render(<Room drawing={drawing} seen={seen} />);
  await expect
    .poll(() => document.querySelector('[data-ready]'), { timeout: 60_000 })
    .not.toBeNull();
  return { seen, page };
};
const canvas = () => {
  const found = document.querySelector<HTMLCanvasElement>('.told-stage canvas');
  if (!found) throw new Error('no canvas');
  return found;
};
const finger = (type: string, x: number, y: number) =>
  canvas().dispatchEvent(
    new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true }),
  );
const number = (n: number) =>
  [...document.querySelectorAll<HTMLElement>('.told-numbers > span')].find(
    (s) => s.textContent === String(n),
  );

it('solid: numbers what faces the room, tells a tooth that is pressed, and turns', async () => {
  const { seen } = await open('solid');
  canvas().setPointerCapture = () => undefined;
  expect(number(11)?.hidden).toBe(false);
  expect(number(48)?.hidden).toBe(true);
  // A gap has no number.
  expect(number(35)).toBeUndefined();
  const { x, y, width, height } = canvas().getBoundingClientRect();
  const [cx, cy] = [x + width * 0.52, y + height * 0.42];
  finger('pointerdown', cx, cy);
  finger('pointerup', cx, cy);
  canvas().dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true }));
  expect(seen.pressed).toEqual([21]);

  finger('pointerdown', cx, cy);
  finger('pointermove', cx + 150, cy);
  finger('pointerup', cx + 150, cy);
  canvas().dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true }));
  expect(seen.pressed).toHaveLength(1);
  await expect.poll(() => seen.look.byHand).toBe(true);
  await expect.poll(() => number(45)?.hidden).toBe(false);
});

it('solid: sets now and after side by side, and has no numbers over one tooth', async () => {
  const { seen } = await open('solid');
  seen.tell(46, 'both');
  await expect.poll(() => document.querySelector('.told-twin')?.textContent).toBe('بعد العلاجالآن');
  await expect
    .poll(() => document.querySelector<HTMLElement>('.told-numbers')?.hidden, { timeout: 15_000 })
    .toBe(true);
  seen.tell(46, 'after');
  await expect.poll(() => document.querySelector('.told-twin')).toBeNull();
});

it('flat: the same story as two pictures, what is now on the right', async () => {
  const { seen } = await open('flat');
  seen.tell(46, 'both');
  await expect.poll(() => document.querySelectorAll('figure').length).toBe(2);
  const [will, is] = [...document.querySelectorAll('figure')];
  expect([will?.textContent, is?.textContent]).toEqual(['بعد العلاج', 'الآن']);
  expect(is?.getBoundingClientRect().x).toBeGreaterThan(will?.getBoundingClientRect().x ?? 0);
  seen.tell(null);
  await expect.poll(() => document.querySelectorAll('figure').length).toBe(0);
});
