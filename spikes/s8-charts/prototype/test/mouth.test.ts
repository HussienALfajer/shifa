import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  addBridge,
  allTeeth,
  emptyChart,
  proposeUnits,
  record,
  toggleSurfaces,
  toggleWhole,
} from '../src/dental/model.ts';
import { adultMouth, childMouth, openExam, toddlerMouth } from '../src/examples.ts';
import { createHands } from '../src/jaw/hands.ts';
import { dotAt } from '../src/jaw/labels.ts';
import { createMood } from '../src/jaw/looks.ts';
import { createMouth } from '../src/jaw/mouth.ts';
import { recordPose, storyPose } from '../src/jaw/pose.ts';
import { along, formOf, marks, only, treated } from '../src/mouth/records.ts';
import { stories } from '../src/mouth/stories.ts';

const empty = emptyChart('permanent');
const planned = (() => {
  const c = toggleWhole(empty, 45, 'existing', 'missing');
  return addBridge(c, 'planned', proposeUnits(c, [46, 45, 44]));
})();

describe('what the solid mouth shows', () => {
  it('keeps a planned bridge apart from one that is in the mouth', () => {
    const now = marks(planned);
    expect(now[45]).toMatchObject({ pontic: true, crown: false, crownPlan: true, gone: 'missing' });
    const after = marks(treated(planned));
    expect(after[45]).toMatchObject({ crown: true, crownPlan: false, bridge: 'existing' });
  });

  it('tells a missing tooth from an extracted one', () => {
    const m = marks(adultMouth());
    expect(m[18]?.gone).toBe('missing');
    expect(m[28]?.gone).toBe('extracted');
  });

  it('shows an implant without a crown as an implant, not as a tooth', () => {
    const bare = toggleWhole(empty, 36, 'existing', 'implant');
    expect(formOf(marks(bare))[36]).toMatchObject({ gone: true, implant: true });
    const crowned = toggleWhole(bare, 36, 'existing', 'crown');
    expect(formOf(marks(crowned))[36]?.gone).toBe(false);
  });

  it('shows the plan alone or the mouth alone', () => {
    let c = toggleSurfaces(empty, 14, 'existing', ['D'], 'caries');
    c = toggleSurfaces(c, 14, 'planned', ['D'], 'filling');
    expect(marks(only(c, 'existing'))[14]).toMatchObject({ caries: ['D'], planFill: [] });
    expect(marks(only(c, 'planned'))[14]).toMatchObject({ caries: [], planFill: ['D'] });
    expect(record(c, 14).existing.surfaces.D).toEqual(['caries']);
  });

  it('reads a depth between two sites', () => {
    const depth = along({ '17-buccal-D': { depth: 7 }, '17-buccal-C': { depth: 3 } }, 'depth');
    expect(depth(17, 'buccal', -1)).toBe(7);
    expect(depth(17, 'buccal', -0.5)).toBe(5);
    expect(depth(17, 'buccal', 0)).toBe(3);
  });
});

describe('what is explained to the patient', () => {
  it('names the tooth, the finding and the treatment in plain words', () => {
    const chart = adultMouth();
    const list = stories(chart, openExam(chart));
    const rot = list.find((s) => s.id === 't46');
    expect(rot?.name).toBe('ضرس تحت، يمينك');
    expect(rot?.after).toContain('تاج');
    expect(list.filter((s) => s.gum).map((s) => s.n)).toContain(17);
    expect(list.find((s) => s.id === 'g17')?.gum?.depth).toBe(7);
  });

  it('has one story for a planned bridge, at its gap, and none for a healthy mouth', () => {
    expect(stories(planned, {}).map((s) => s.n)).toEqual([45]);
    expect(stories(empty, {})).toEqual([]);
  });
});

describe('the solid mouth', () => {
  const sheet = { w: 1000, h: 600, foot: 0 };
  it.each([
    ['an adult', adultMouth(), 1],
    ['a child of eight', childMouth(), 0.92],
    ['a child of four', toddlerMouth(), 0.76],
  ])('seats every tooth of %s on its own side', (_, chart, size) => {
    const m = createMouth(createMood(), marks(chart), {});
    expect([...m.seats.keys()].toSorted()).toEqual(allTeeth(chart).toSorted());
    expect(m.size).toBe(size);
    for (const [n, s] of m.seats) {
      const right = [1, 4, 5, 8].includes(Math.floor(n / 10));
      expect(Math.sign(s.at.x), String(n)).toBe(right ? -1 : 1);
      expect(s.jaw.upper).toBe([1, 2, 5, 6].includes(Math.floor(n / 10)));
    }
    expect(recordPose(sheet, m.size, false).fold).toBe(0);
    const [story] = stories(chart, {});
    if (story) expect(storyPose(sheet, m, story, false).fold).toBe(1);
    m.end();
  });
});

describe('the dot of a surface', () => {
  const m = createMouth(createMood(), marks(adultMouth()), {});
  it.each([14, 23, 45, 36, 31])('stands on its own side of tooth %i', (n) => {
    const seat = m.seats.get(n);
    const basis = seat?.jaw.teeth.get(n)?.basis;
    if (!seat || !basis) throw new Error('no such tooth');
    /** How far out towards the cheek, and how far towards the middle of the mouth. */
    const stands = (s: 'B' | 'L' | 'M' | 'D') => {
      const p = new Vector3(...dotAt(seat, s), 0).applyMatrix4(basis).sub(seat.at);
      return { out: p.dot(seat.out), mesial: p.dot(seat.mesial) };
    };
    expect(stands('B').out).toBeGreaterThan(2);
    expect(stands('L').out).toBeLessThan(-2);
    expect(stands('M').mesial).toBeGreaterThan(1);
    expect(stands('D').mesial).toBeLessThan(-1);
    expect(Math.abs(stands('D').mesial)).toBeLessThan(seat.half * 0.8);
  });
});

describe('a press on the drawing', () => {
  const at = (type: string, x: number, pointerId = 1) =>
    Object.assign(new Event(type), { clientX: x, clientY: 20, pointerId }) as PointerEvent;
  const hold = (turns: boolean) => {
    const sheet = Object.assign(new EventTarget(), { setPointerCapture: () => undefined });
    // The place of the camera travels with its angles, and has an x and a y of its own.
    const pose = { yaw: 10, pitch: 5, x: -300, y: 7 };
    const press = vi.fn();
    const turn = vi.fn();
    const zoom = vi.fn();
    createHands(sheet as unknown as HTMLCanvasElement, {
      turns: () => turns,
      from: () => pose,
      press,
      over: vi.fn(),
      started: vi.fn(),
      turn,
      zoom,
    });
    return { sheet, press, turn, zoom };
  };

  it('is a press when the finger stays, whatever the jaw is turned to', () => {
    const { sheet, press } = hold(false);
    sheet.dispatchEvent(at('pointerdown', 400));
    sheet.dispatchEvent(at('pointerup', 402));
    expect(press).toHaveBeenCalledOnce();
  });

  it('turns the jaw from where it stood when pulled, and is no press then', () => {
    const { sheet, press, turn } = hold(true);
    sheet.dispatchEvent(at('pointerdown', 400));
    sheet.dispatchEvent(at('pointermove', 450));
    sheet.dispatchEvent(at('pointerup', 450));
    expect(turn).toHaveBeenLastCalledWith(30, 5);
    expect(press).not.toHaveBeenCalled();
  });

  it('comes nearer with two fingers, and is neither a press nor a turn then', () => {
    const { sheet, press, turn, zoom } = hold(true);
    sheet.dispatchEvent(at('pointerdown', 400, 1));
    sheet.dispatchEvent(at('pointerdown', 500, 2));
    sheet.dispatchEvent(at('pointermove', 600, 2));
    expect(zoom).toHaveBeenLastCalledWith(2);
    sheet.dispatchEvent(at('pointerup', 600, 2));
    sheet.dispatchEvent(at('pointerup', 400, 1));
    expect(turn).not.toHaveBeenCalled();
    expect(press).not.toHaveBeenCalled();
    sheet.dispatchEvent(at('pointerdown', 400, 1));
    sheet.dispatchEvent(at('pointerup', 400, 1));
    expect(press).toHaveBeenCalledOnce();
  });
});
