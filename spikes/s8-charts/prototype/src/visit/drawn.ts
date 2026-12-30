// What a mouth of the visit looks like: the extras that have a shape, and the signs of the rest.
import {
  type Chart,
  has,
  isGone,
  type Layer,
  record,
  toggleSurfaces,
  toggleWhole,
} from '../dental/model.ts';
import { type ExtraItem, FACE } from './catalogue.ts';
import type { Mouth } from './mouth.ts';

/** What the drawing shows for the extras: a steel crown is a crown, a veneer a covered face. */
export function drawn(m: Mouth): Chart {
  let { chart } = m;
  const add = (n: number, layer: Layer, change: (c: Chart) => Chart) => {
    if (!isGone(record(chart, n)) && !has(record(chart, n)[layer], 'crown')) chart = change(chart);
  };
  for (const x of m.extras) {
    const face = FACE[x.item];
    if (x.item === 'steel') add(x.n, x.layer, (c) => toggleWhole(c, x.n, x.layer, 'crown'));
    if (face)
      add(x.n, x.layer, (c) =>
        record(c, x.n)[x.layer].surfaces.B?.includes('filling')
          ? c
          : toggleSurfaces(c, x.n, x.layer, face, 'filling'),
      );
  }
  return chart;
}

export interface Sign {
  sign: ExtraItem | 'note' | 'begun';
  planned: boolean;
}
/** The small signs beside a tooth's number. */
export function signsOf(m: Mouth): Readonly<Record<number, readonly Sign[]>> {
  const out: Record<number, Sign[]> = {};
  for (const n of Object.keys(m.begun ?? {}))
    (out[Number(n)] ??= []).push({ sign: 'begun', planned: false });
  for (const x of m.extras)
    (out[x.n] ??= []).push({ sign: x.item, planned: x.layer === 'planned' });
  for (const [n, text] of Object.entries(m.notes))
    if (text !== '') (out[Number(n)] ??= []).push({ sign: 'note', planned: false });
  return out;
}
