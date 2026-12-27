// What stands over the skeleton: a point on every joint that can be pressed, the levels of the
// spine by name, and a number on each record.
import type * as THREE from 'three';
import { REGIONS } from './regions.ts';
import { drawnSides, spotFor } from './solid.ts';
import type { Area, Drawn, Region } from './types.ts';
import { SIDE } from './words.ts';

export interface Badge {
  key: string;
  text: string;
  hue: string;
  id: string;
  side: Drawn;
  /** The place on the whole body, when what is recorded is too fine to be seen there. */
  whole: string;
}
/** One of the two pictures: where its points fall, and from which face it is seen. */
export interface Picture {
  project: (p: THREE.Vector3) => { x: number; y: number };
  facing: 'front' | 'back';
  shown: boolean;
}
const JOINT =
  /^(?:shoulder|elbow|wrist|hip|knee|ankle|sacroiliac|level-|midfoot|(?:hand|foot)-\d-(?:cmc|mcp|pip|dip|ip))/;

/** The main joints on the whole body; the others are pressed on the bone or chosen by name. */
export function createLabels(layer: HTMLElement, press: (id: string, side: Drawn) => void) {
  const make = (tag: 'button' | 'span', name: string) => {
    const el = document.createElement(tag);
    el.className = name;
    return el;
  };
  const points = [0, 1].map((picture) =>
    REGIONS.filter((r) => JOINT.test(r.id) || (r.area === 'spine' && picture === 0)).flatMap((r) =>
      drawnSides(r.id, r.rule === 'paired' ? 'both' : 'midline').map((side) => {
        const el = make(
          'button',
          r.id.startsWith('level-') ? 'joint level' : r.area === 'spine' ? 'joint bone' : 'joint',
        );
        el.setAttribute('type', 'button');
        el.setAttribute('aria-label', side === 'midline' ? r.name : `${r.name}، ${SIDE[side]}`);
        el.dataset['place'] = `${r.id}/${side}`;
        if (picture === 1 && r.area === 'spine') el.classList.add('aside');
        // Both pictures show the same body: the keys go through one of them.
        if (picture === 1) el.tabIndex = -1;
        if (r.area === 'spine') el.textContent = r.id.replace('level-', '').replace('-', '–');
        el.addEventListener('click', () => {
          press(r.id, side);
        });
        return { r, side, el };
      }),
    ),
  );
  const badges = [make('span', 'badges'), make('span', 'badges')];
  layer.replaceChildren(...points.flat().map((p) => p.el), ...badges);
  const put = (el: HTMLElement, at: { x: number; y: number } | undefined) => {
    el.style.visibility = at ? 'visible' : 'hidden';
    if (at)
      el.style.transform = `translate(${String(at.x)}px,${String(at.y)}px) translate(-50%,-50%)`;
  };
  const seen = (r: Region, side: Drawn, area: Area, near: Drawn, facing: 'front' | 'back') => {
    if (r.area !== area) return false;
    if (area === 'body')
      return (r.only ?? facing) === facing && (!r.opens || /^(?:wrist|ankle)$/.test(r.id));
    return side === near || area === 'spine';
  };
  let shown: readonly Badge[] = [];
  return {
    badges: (all: readonly Badge[]) => {
      shown = all;
      for (const box of badges)
        box.replaceChildren(
          ...all.map((b) => {
            const el = make('span', 'pain-badge');
            el.textContent = b.text;
            el.style.setProperty('--hue', b.hue);
            return el;
          }),
        );
    },
    place: (
      pictures: readonly Picture[],
      now: {
        area: Area;
        side: Drawn;
        part: string | undefined;
        chosen: string | undefined;
        quiet: boolean;
      },
    ) => {
      pictures.forEach((pic, i) => {
        for (const { r, side, el } of points[i] ?? []) {
          const on =
            pic.shown &&
            !now.quiet &&
            seen(r, side, now.area, now.side, pic.facing) &&
            // From its side the toes hide each other.
            !(i === 1 && now.area === 'foot' && /-(?:pip|ip)$/.test(r.id)) &&
            !(now.area === 'foot' && r.id.endsWith('-dip')) &&
            (now.part === undefined || r.parent === now.part);
          if (on) el.setAttribute('aria-pressed', String(now.chosen === `${r.id}/${side}`));
          if (!on) put(el, undefined);
          else {
            const at = pic.project(spotFor(r.id, side).at.clone());
            // The names of a spine stand beside it: its levels on one side, its bones on the other.
            if (r.area === 'spine') at.x += i === 1 ? 118 : r.id.startsWith('level-') ? 78 : -78;
            put(el, at);
          }
        }
        const box = badges[i];
        const taken: { x: number; y: number }[] = [];
        shown.forEach((b, k) => {
          const el = box?.children[k] as HTMLElement | undefined;
          if (!el) return;
          const place = now.area === 'body' ? b.whole : b.id;
          const at = pic.project(spotFor(place, b.side).at.clone());
          // Records on one place stand side by side.
          while (taken.some((t) => Math.hypot(t.x - at.x, t.y - at.y) < 24)) at.x += 26;
          taken.push({ ...at });
          put(el, pic.shown && !now.quiet ? at : undefined);
        });
      });
    },
    end: () => {
      layer.replaceChildren();
    },
  };
}
