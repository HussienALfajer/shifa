// How a mouth is looked at while it is explained (spec B-01b criteria 7 to 9).
import { marksOf, startingTeeth, type Told, type ToothHeld, tellTooth } from '@shifa/dental-chart';
import { Chart } from '@shifa/dental-chart/testing';
import { describe, expect, it } from 'vitest';
import { NO_MARKS } from '../src/marks.ts';
import type { Steps } from '../src/solid/jaw.ts';
import { createToldCoats } from '../src/solid/told/coats.ts';
import { raiseMouth } from '../src/solid/told/mouth.ts';
import { follow, type Pose, shorter, storyPose, wholePose } from '../src/solid/told/pose.ts';
import { atTime, firstLook, nearer, VIEWS } from '../src/told/look.ts';

const tell = (c: Chart, tooth: number): Told => {
  const told = tellTooth(c.mouth, { tooth, beside: false }, 'self');
  if (!told) throw new Error('nothing to tell');
  return told;
};
const run = <T>(steps: Steps<T>): T => {
  for (;;) {
    const step = steps.next();
    if (step.done === true) return step.value;
  }
};

describe('where a story opens', () => {
  it('shows decay as it is now, and a plan alone beside what will be', () => {
    expect(firstLook(tell(new Chart().caries(46).plan(46, 'crown'), 46)).time).toBe('now');
    const gap = tell(new Chart().add(35, 'missing').plan(35, 'implant'), 35);
    expect(firstLook(gap)).toMatchObject({ time: 'both', open: true });
    expect(firstLook(null)).toMatchObject({ time: 'now', open: false, turn: VIEWS.front });
  });
  it('opens a tooth whose treatment goes on inside, once that is asked for', () => {
    const told = tell(new Chart().caries(46).plan(46, 'root_canal'), 46);
    const look = firstLook(told);
    expect(look.open).toBe(false);
    expect(atTime(look, told, 'after').open).toBe(true);
    const plain = tell(new Chart().caries(46).plan(46, 'filling', { surfaces: ['O'] }), 46);
    expect(atTime(firstLook(plain), plain, 'both').open).toBe(false);
  });
  it('comes three times nearer and not more', () => {
    expect([nearer(1, 0.5), nearer(2, 2), nearer(1, 1.35)]).toEqual([1, 3, 1.35]);
  });
});

describe('the pose', () => {
  const sheet = { w: 1200, h: 600 };
  const coats = createToldCoats();
  const adult = startingTeeth('permanent');
  const mouth = run(raiseMouth(adult, {}, coats));

  it('turns to the cheek of the tooth, from above for its chewing side', () => {
    const c = new Chart().caries(46, ['O']).caries(26, ['B']);
    const [below, above] = [46, 26].map((n) => storyPose(sheet, mouth, tell(c, n), false));
    // The patient's right is on the left of who looks at them.
    expect(below?.yaw).toBeGreaterThan(40);
    expect(above?.yaw).toBeLessThan(-40);
    expect(below?.pitch).toBe(58);
    expect(above?.pitch).toBe(-10);
    expect(storyPose(sheet, mouth, tell(c, 46), true).pitch).toBe(10);
  });
  it('stands far enough for the whole mouth on a phone', () => {
    const wide = wholePose(sheet, 1, VIEWS.front, false).fit;
    expect(wholePose({ w: 390, h: 500 }, 1, VIEWS.front, false).fit).toBeGreaterThan(wide);
  });
  it('goes to its goal, the shorter way round, and at once where nothing may move', () => {
    const at = wholePose(sheet, 1, VIEWS.left, false);
    const to: Pose = { ...at, yaw: 298 - 360 + 720 };
    shorter(to, at);
    expect(to.yaw).toBe(-62);
    const goal = { ...at, yaw: 10 };
    expect(follow(at, goal, 16, false)).toBe(true);
    expect(at.yaw).toBeGreaterThan(-62);
    expect(follow(at, goal, 16, true)).toBe(false);
    expect(at.yaw).toBe(10);
  });
  it('gives a tooth its roots, an implant its thread, and a gap nothing', () => {
    const c = new Chart()
      .add(35, 'implant', { status: 'existing' })
      .add(36, 'missing')
      .add(25, 'extracted', { status: 'elsewhere' });
    const records: readonly ToothHeld[] = c.mouth.records;
    const own = run(raiseMouth(adult, marksOf(adult, records), coats));
    const roots = (n: number) => own.places.get(n)?.jaw.roots.has(n);
    expect([35, 36, 25, 46].map(roots)).toEqual([true, false, false, true]);
    expect(own.places.get(35)?.crown.visible).toBe(false);
    expect(own.marks[46]).toEqual(NO_MARKS);
  });
});
