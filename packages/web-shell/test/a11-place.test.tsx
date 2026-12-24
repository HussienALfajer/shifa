// A branch's place as patients see it, on the fake API (slice A-11a-03; drawing `A11Pin`; spec A-11a
// criteria 48, 49, 63): the address, the landmark, the phone and the pin in one save; a map that does
// not come; what the platform sent back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bodiesOf, buttonNamed, closePage, hasButton, openPage } from './a05d-support.ts';
import { a11Bench, PLACE_PAGE, placed } from './a11-page-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

const map = vi.hoisted(() => ({
  fails: false,
  move: undefined as ((to: { lat: number; lng: number }) => void) | undefined,
  pins: [] as unknown[],
}));
vi.mock('../src/public-page/maplibre-draw.ts', () => ({
  drawMap: (options: { onMove: typeof map.move }) => {
    if (map.fails) throw new Error('no WebGL');
    map.move = options.onMove;
    return { setPin: (pin: unknown) => map.pins.push(pin), close: () => undefined };
  },
}));

const PATH = `/branches/${placed().id}`;
const said = () => document.querySelector('main')?.textContent ?? '';

beforeEach(() => {
  map.fails = false;
  map.pins = [];
});
afterEach(closePage);

describe('a branch’s place', () => {
  it('saves only what changed, the pin with it', async () => {
    const bench = a11Bench();
    await openPage(bench.api, PLACE_PAGE);
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
    await type(field(document.body, 'علامة قريبة (اختياري)'), 'مقابل الحديقة');
    map.move?.({ lat: 36.21, lng: 37.13 });
    await flush(20);
    await click(buttonNamed(document, 'احفظ'));
    await flush(120);
    expect(bodiesOf(bench.api, PATH)).toEqual([
      {
        landmark: 'مقابل الحديقة',
        pin: { lat: 36.21, lng: 37.13 },
        expectedUpdatedAt: placed().updatedAt,
      },
    ]);
    expect(said()).toContain('حُفظ');
  });

  it('takes the pin away', async () => {
    const bench = a11Bench();
    await openPage(bench.api, PLACE_PAGE);
    await click(buttonNamed(document, 'أزل الدبوس'));
    await click(buttonNamed(document, 'احفظ'));
    await flush(120);
    expect(bodiesOf(bench.api, PATH)[0]).toMatchObject({ pin: null });
  });

  it('a map that does not come leaves the address to be saved, and is tried again', async () => {
    map.fails = true;
    const bench = a11Bench();
    await openPage(bench.api, PLACE_PAGE);
    expect(hasButton(document, 'أنا في الفرع الآن')).toBe(false);
    await type(field(document.body, 'العنوان'), 'حلب، الفرقان');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(false);
    map.fails = false;
    await click(buttonNamed(document, 'أعد المحاولة'));
    await flush(60);
    expect(hasButton(document, 'أنا في الفرع الآن')).toBe(true);
  });

  it('says what the platform asked to correct', async () => {
    const back = placed({ placeCheck: { state: 'returned', note: 'اكتب اسم البناء.' } });
    await openPage(a11Bench('owner', { branches: [back] }).api, PLACE_PAGE);
    expect(said()).toContain('اكتب اسم البناء.');
  });

  it('names a refused phone at its field', async () => {
    const bench = a11Bench();
    bench.api.answers[`/api${PATH}`] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.publicPhone', message: 'Error' }],
      });
    await openPage(bench.api, PLACE_PAGE);
    await type(field(document.body, 'هاتف يراه المرضى'), '12');
    await click(buttonNamed(document, 'احفظ'));
    await flush(60);
    expect(field(document.body, 'هاتف يراه المرضى').getAttribute('aria-invalid')).toBe('true');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
  });

  it('is the owner’s', async () => {
    const bench = a11Bench('reception');
    await openPage(bench.api, PLACE_PAGE);
    expect(hasButton(document, 'احفظ')).toBe(false);
  });
});
