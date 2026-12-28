import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  addBridge,
  allTeeth,
  archTeeth,
  emptyChart,
  proposeUnits,
  record,
  toggleSurfaces,
  toggleWhole,
} from '../src/dental/model.ts';
import { adultMouth, childMouth, lastExam, openExam, toddlerMouth } from '../src/examples.ts';
import { createHands } from '../src/jaw/hands.ts';
import { dotAt } from '../src/jaw/labels.ts';
import { createMood } from '../src/jaw/looks.ts';
import { createMouth } from '../src/jaw/mouth.ts';
import { recordPose, storyPose } from '../src/jaw/pose.ts';
import { gumLine } from '../src/mouth/gum-line.ts';
import { gumNews, gumWords } from '../src/mouth/gum-today.tsx';
import {
  along,
  formOf,
  marks,
  measuredSites,
  notMeasured,
  only,
  treated,
} from '../src/mouth/records.ts';
import { sinceThen, stories } from '../src/mouth/stories.ts';
import { beside, type Exam, onTheWay, put } from '../src/perio/model.ts';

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

  it('explains the first pocket in full, the others in short, and says what each was', () => {
    const chart = adultMouth();
    const gum = stories(chart, openExam(chart), lastExam(chart)).filter((s) => s.gum);
    expect(gum[0]).toMatchObject({ n: 17, was: 5 });
    expect(gum[0]?.now).toContain('العمق السليم');
    expect(gum[1]?.now).toMatch(/^هنا أيضًا جيب/);
    expect(stories(chart, openExam(chart)).every((s) => s.was === undefined)).toBe(true);
  });

  it('sums up the gum, and never calls a bleeding gum healthy', () => {
    const chart = adultMouth();
    const way = measuredSites(chart, []);
    const [first] = way;
    if (!first) throw new Error('no site');
    const one = put({}, first, { depth: 2, bleeding: true });
    const words = (exam: Exam, before: Exam, date?: string) => {
      const news = gumNews(exam, before, date, way);
      return news && gumWords(news);
    };
    expect(words({}, {})).toBeUndefined();
    expect(words(one, {})).toEqual([
      'قسنا اللثة حول سن واحد، ولم نجد جيوبًا. لم يكتمل الفحص بعد.',
      'نزفت اللثة في 100% من المواضع، والنزف علامة التهاب.',
    ]);
    expect(words(one, one, '1')?.at(-1)).toContain('لم يتغيّر');
    expect(words(one, put({}, first, { depth: 5 }), '1')?.at(-1)).toBe(
      'منذ فحص 1 تحسّن في موضع واحد.',
    );
  });

  it('knows which tooth of the row is measured, and its neighbours on the chart', () => {
    const way = measuredSites(adultMouth(), [17]);
    // 17 was skipped and still stands beside it, said so; 18 is missing.
    const jaw = archTeeth(adultMouth(), true);
    expect(beside(jaw, 16)).toEqual([17, 15]);
    expect(beside(jaw, 18)).toEqual([undefined, 17]);
    expect(notMeasured(adultMouth(), [17], 17)).toBe('متخطّى');
    expect(notMeasured(adultMouth(), [17], 18)).toBe('غير موجود');
    expect(notMeasured(adultMouth(), [17], 16)).toBeUndefined();
    expect(onTheWay(way, { n: 16, side: 'buccal', site: 'C' }).i).toBe(0);
    const back = onTheWay(way, { n: 16, side: 'lingual', site: 'C' });
    expect(back.i).toBe(back.teeth.length - 1);
  });

  it('reads back what was called out, in that order, and says what it did not record', () => {
    // The tongue side of a right tooth runs from the middle of the mouth back.
    const exam: Exam = { '47-lingual-M': { depth: 3 }, '47-lingual-C': { depth: 4 } };
    const last = { n: 47, side: 'lingual', site: 'C' } as const;
    const line = (note?: 'zero' | number) => gumLine({ last, field: 'depth', note }, exam);
    expect(line()).toContain('\u20663  4\u2069');
    expect(line('zero')).toContain('لم يُسجّل شيء');
    expect(line(47)).toContain('تُخطّي السن 47');
  });

  it('shows the patient every pocket it counts, up to six, and one that got worse first', () => {
    const chart = adultMouth();
    const at = (n: number) => `${String(n)}-buccal-C`;
    const teeth = [17, 16, 15, 14, 13, 12, 11];
    const exam = (depth: (n: number) => number): Exam =>
      Object.fromEntries(teeth.map((n) => [at(n), { depth: depth(n) }]));
    const shown = (now: Exam, before?: Exam, skipped?: number[]) =>
      stories(chart, now, before, skipped).flatMap((s) => (s.gum ? [s.n] : []));
    expect(shown({ [at(17)]: { depth: 4 }, [at(16)]: { depth: 3 } })).toEqual([17]);
    expect(shown(exam(() => 5))).toHaveLength(6);
    const now = exam((n) => (n === 11 ? 4 : 5));
    expect(shown(now)).not.toContain(11);
    expect(shown(now, { [at(11)]: { depth: 2 } }).at(-1)).toBe(11);
    expect(shown(now, undefined, [17])).toEqual([16, 15, 14, 13, 12, 11]);
  });

  it('says a change only when it is more than two examiners differ by', () => {
    expect(sinceThen(5, 7, '1')).toContain('كان العمق 5 مم، وهو الآن 7 مم: ازداد 2 مم');
    expect(sinceThen(7, 4, '1')).toContain('تحسّن 3 مم');
    expect(sinceThen(4, 5, '1')).toContain('الفرق صغير');
    expect(sinceThen(4, 4, '1')).toContain('لم يتغيّر');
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
      left: vi.fn(),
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
    // Not before the click of the same tap: it would land on whatever the press brought there.
    expect(press).not.toHaveBeenCalled();
    sheet.dispatchEvent(at('click', 402));
    expect(press).toHaveBeenCalledOnce();
  });

  it('turns the jaw from where it stood when pulled, and is no press then', () => {
    const { sheet, press, turn } = hold(true);
    sheet.dispatchEvent(at('pointerdown', 400));
    sheet.dispatchEvent(at('pointermove', 450));
    sheet.dispatchEvent(at('pointerup', 450));
    sheet.dispatchEvent(at('click', 450));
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
    sheet.dispatchEvent(at('click', 400, 1));
    expect(turn).not.toHaveBeenCalled();
    expect(press).not.toHaveBeenCalled();
    sheet.dispatchEvent(at('pointerdown', 400, 1));
    sheet.dispatchEvent(at('pointerup', 400, 1));
    sheet.dispatchEvent(at('click', 400, 1));
    expect(press).toHaveBeenCalledOnce();
  });
});
