// What is written over the mouth: the numbers of the teeth, the six depths around each, small marks
// for what cannot be seen from above, and the tags of the probe.
import type * as THREE from 'three';
import { SURFACES, type Surface } from '../art/tooth.ts';
import { type Marks, type MouthMarks, openGap } from '../mouth/records.ts';
import {
  DEEP,
  type Exam,
  keyOf,
  type Side,
  type SiteKey,
  sameSite,
  sitesOf,
  VERY_DEEP,
} from '../perio/model.ts';
import { SIGN } from '../visit/catalogue.ts';
import type { Sign } from '../visit/mouth.ts';
import { V } from './maths.ts';
import type { Mouth, Placed } from './mouth.ts';
import type { Tag } from './probe.ts';

export type SignsOf = Readonly<Record<number, readonly Sign[]>>;

interface Label {
  seat: Placed;
  number: HTMLButtonElement;
  six: readonly { side: Side; el: HTMLElement }[];
  dots: readonly { s: Surface; el: HTMLElement }[];
}
export interface Written {
  rec: MouthMarks;
  exam: Exam;
  chosen: readonly number[];
  site: SiteKey | undefined;
  /** Sites that became deeper since the last exam. */
  worse: ReadonlySet<string>;
  skipped: readonly number[];
  gums: boolean;
  narrow: boolean;
  signs?: SignsOf;
}
/** Where a place in the scene is on the sheet, in pixels. */
export type Project = (p: THREE.Vector3) => { x: number; y: number };
export interface Where {
  project: Project;
  /** The arches lie open; or the jaws are closed and nothing else is asked. */
  flat: boolean;
  shut: boolean;
  gums: boolean;
  narrow: boolean;
  tight: boolean;
  clear: boolean;
  /** One tooth fills the sheet: no numbers. */
  near: boolean;
}

const make = <K extends 'button' | 'span' | 'i'>(tag: K, name: string) => {
  const el = document.createElement(tag);
  el.className = name;
  return el;
};
const SVG = 'http://www.w3.org/2000/svg';
function signOf({ sign, planned }: Sign): Element {
  const box = make('i', 'sign');
  box.dataset['sign'] = sign;
  if (planned) box.dataset['planned'] = 'true';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', SIGN[sign]);
  svg.append(path);
  box.append(svg);
  return box;
}
const isFront = (seat: Placed) => seat.kind === 'anterior';

/** Where the dot of a surface stands, on the tooth's own axes: x to mesial, y to the cheek. The dots
 * between two teeth stay well inside their own tooth, or they read as the neighbour's. */
export function dotAt(
  seat: Pick<Placed, 'half' | 'deepB' | 'deepL'>,
  s: Surface,
): readonly [x: number, y: number] {
  switch (s) {
    case 'M':
      return [seat.half * 0.62, 0];
    case 'D':
      return [-seat.half * 0.62, 0];
    case 'B':
      return [0, seat.deepB + 1.1];
    case 'L':
      return [0, -seat.deepL - 1.1];
    case 'O':
      return [0, 0];
  }
}

export function createLabels(layer: HTMLElement, press: (n: number) => void) {
  let labels: Label[] = [];
  const tags = [0, 1].map(() => {
    const t = make('span', 'mouth-tag');
    t.dir = 'rtl';
    return t;
  });
  const put = (el: HTMLElement, p: THREE.Vector3 | undefined, where: Where | undefined) => {
    el.style.visibility = p && where ? 'visible' : 'hidden';
    if (!p || !where) return;
    const { x, y } = where.project(p);
    el.style.transform = `translate(${String(x)}px,${String(y)}px) translate(-50%,-50%)`;
  };

  /** What stands on a side is said beside the tooth; an implant and an empty place in its middle. */
  const dotOf = (r: Marks | undefined, s: Surface): string => {
    if (!r) return '';
    // A bridge that is only planned does not fill the gap yet.
    if (s === 'O' && r.implantPlan && r.bridge === 'planned') return 'implant-plan';
    if (s === 'O') return r.implant ? 'implant' : openGap(r) ? (r.gone ?? '') : '';
    if (r.gone) return '';
    if (r.caries.includes(s)) return 'caries';
    if (r.planFill.includes(s)) return 'planned';
    return (s === 'B' || s === 'L') && r.fill.includes(s) ? 'fill' : '';
  };
  const depths = (n: number, side: Side, w: Written) =>
    sitesOf(n).map((site) => {
      const at = { n, side, site };
      const v = w.exam[keyOf(at)];
      const x = make('i', '');
      x.textContent = v?.depth === undefined ? '·' : String(v.depth);
      const d = v?.depth ?? 0;
      if (d >= DEEP) x.dataset['deep'] = d >= VERY_DEEP ? 'very' : 'yes';
      if (v?.bleeding) x.dataset['bleeding'] = 'true';
      if (w.worse.has(keyOf(at))) x.dataset['worse'] = 'true';
      if (w.site && sameSite(at, w.site)) x.dataset['here'] = 'true';
      return x;
    });

  return {
    build(m: Mouth) {
      labels = [...m.seats.values()].map((seat) => {
        const number = make('button', 'mouth-number');
        number.type = 'button';
        number.append(String(seat.n), make('span', 'mouth-signs'));
        number.dataset['tooth'] = String(seat.n);
        number.dataset['side'] = [1, 4, 5, 8].includes(Math.floor(seat.n / 10)) ? 'left' : 'right';
        number.addEventListener('click', () => {
          press(seat.n);
        });
        const six = (['buccal', 'lingual'] as const).map((side) => ({
          side,
          el: make('span', 'mouth-six'),
        }));
        const dots = SURFACES.map((s) => ({ s, el: make('span', 'mouth-dot') }));
        return { seat, number, six, dots };
      });
      layer.replaceChildren(
        ...labels.flatMap((l) => [...l.dots.map((d) => d.el), l.number, ...l.six.map((s) => s.el)]),
        ...tags,
      );
    },
    write(w: Written) {
      for (const l of labels) {
        const { n } = l.seat;
        const r = w.rec[n];
        for (const d of l.dots) d.el.dataset['tone'] = dotOf(r, d.s);
        const empty = openGap(r);
        const why = r?.gone === 'extracted' ? '، مقلوع' : w.signs ? '، غير موجود' : '، مفقود';
        const over = w.gums && w.skipped.includes(n);
        l.number.toggleAttribute('data-skipped', over);
        l.number
          .querySelector('.mouth-signs')
          ?.replaceChildren(...(w.signs?.[n] ?? []).map(signOf));
        l.number.setAttribute(
          'aria-label',
          `السن ${String(n)}${empty ? why : over ? '، متخطّى' : ''}`,
        );
        l.number.setAttribute('aria-pressed', String(w.chosen.includes(n)));
        l.number.toggleAttribute('data-gone', empty);
        for (const { side, el } of l.six) {
          const none = r?.gone !== undefined || w.skipped.includes(n) || n > 50;
          const values = sitesOf(n).map((site) => w.exam[keyOf({ n, side, site })]);
          const loud = values.some((v) => (v?.depth ?? 0) >= DEEP);
          // Behind the front teeth, and on a narrow screen, there is room only for what is deep.
          const here = w.site?.n === n && w.site.side === side;
          const tight = ((side === 'lingual' && isFront(l.seat)) || w.narrow) && !loud && !here;
          const measured = values.every((v) => v?.depth !== undefined);
          el.toggleAttribute('data-fine', tight && !none && measured);
          el.replaceChildren(...(none || tight ? [] : depths(n, side, w)));
        }
      }
    },
    place(w: Where, probe: { tags: readonly Tag[]; from: THREE.Matrix4 } | undefined) {
      tags.forEach((el, i) => {
        const t = w.shut ? probe?.tags[i] : undefined;
        if (t) {
          el.textContent = t.text;
          el.dataset['kind'] = t.kind;
        }
        put(el, t && probe && t.at.clone().applyMatrix4(probe.from), w);
      });
      for (const { seat, number, six, dots } of labels) {
        const world = seat.jaw.group.matrixWorld;
        const out = V(seat.out.x, 0, seat.out.z).normalize();
        const basis = seat.jaw.teeth.get(seat.n)?.basis;
        const beside = (far: number) =>
          seat.at.clone().addScaledVector(out, far).applyMatrix4(world);
        for (const { s, el } of dots) {
          const [x, y] = dotAt(seat, s);
          const z = seat.height * (s !== 'O' ? 0.6 : seat.jaw.teeth.get(seat.n)?.crown ? 1 : 0.4);
          const shown = basis && el.dataset['tone'] && w.flat && !(w.gums && s !== 'O');
          put(el, shown ? V(x, y, z).applyMatrix4(basis).applyMatrix4(world) : undefined, w);
        }
        if (!w.shut) {
          const far = isFront(seat) ? 9.2 : 10.8;
          const more = w.gums ? (w.narrow ? 7.5 : w.tight ? 7.5 : 4.6) : 0;
          put(number, w.flat ? beside(far + more) : undefined, w);
          const open = w.flat && w.gums;
          for (const { side, el } of six) {
            const at = side === 'buccal' ? far - 1.2 : isFront(seat) ? -6.4 : -9.6;
            // The narrow lower front teeth: their numbers move apart.
            const apart = { 1: -1.5, 2: -0.6 }[seat.n % 10] ?? 0;
            const p = V(seat.mesial.x, 0, seat.mesial.z).multiplyScalar(
              side === 'buccal' ? apart : 0,
            );
            put(el, open ? beside(at).add(p) : undefined, w);
          }
          continue;
        }
        for (const { el } of six) put(el, undefined, undefined);
        // On the tooth's own line, whatever way the jaw is turned.
        const up = seat.jaw.upper ? -1 : 1;
        const p = seat.at.clone().setY(seat.at.y - up * (w.clear ? 17 : 7.5));
        p.applyMatrix4(world);
        p.z += w.clear ? 0 : 8;
        const facing = out.transformDirection(world).z > 0.45;
        const there = !number.hasAttribute('data-gone');
        put(number, facing && there && !w.near ? p : undefined, w);
      }
    },
  };
}
