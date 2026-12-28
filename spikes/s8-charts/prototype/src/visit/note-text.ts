// The visit's records as text for the note: one line for each tooth, only what is new.
import { allTeeth } from '../dental/model.ts';
import { DETAIL } from './catalogue.ts';
import { type Line, linesOf, type Mouth, surfacesWords, WIDE_NAME, wideFact } from './mouth.ts';

export interface NoteLine {
  /** The records it is made of: each is written once. */
  ids: readonly string[];
  text: string;
}
const one = (l: Line) => {
  const ask = DETAIL[l.item]?.ask;
  const detail = l.fact?.detail ? `${ask ? `${ask} ` : ''}${l.fact.detail}` : '';
  const why = l.fact?.reason ? `بسبب ${l.fact.reason}` : '';
  const more = [surfacesWords(l.n, l.surfaces), detail, why].filter((w) => w !== '').join('، ');
  return `${l.name}${more === '' ? '' : ` (${more})`}`;
};
const idOf = (l: Line) =>
  [l.key, l.layer, l.surfaces.join(''), l.fact?.done, l.fact?.detail].join('|');

/** What this visit recorded and is not in the note yet. */
export function noteLines(m: Mouth, written: ReadonlySet<string>): NoteLine[] {
  const seen = new Set<string>();
  const teeth = allTeeth(m.chart).flatMap((n): NoteLine[] => {
    const lines = linesOf(m, n).filter((l) => {
      const id = idOf(l);
      if (l.fact?.now !== true || written.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    if (lines.length === 0) return [];
    const said = (title: string, all: readonly Line[]) =>
      all.length === 0 ? '' : `${title}${all.map(one).join('، ')}`;
    const parts = [
      said(
        '',
        lines.filter((l) => l.layer === 'existing' && !l.fact?.done),
      ),
      said(
        'تم اليوم ',
        lines.filter((l) => l.layer === 'existing' && l.fact?.done),
      ),
      said(
        'الخطة ',
        lines.filter((l) => l.layer === 'planned'),
      ),
    ].filter((w) => w !== '');
    return [{ ids: lines.map(idOf), text: `السن ${String(n)}: ${parts.join('. ')}.` }];
  });
  const wide = m.wide.flatMap((w): NoteLine[] => {
    const f = wideFact(m, w);
    const id = `w${String(w.id)}|${w.layer}`;
    if (!f?.now || written.has(id)) return [];
    const how = w.layer === 'planned' ? 'مخطط له' : f.done ? 'تم اليوم' : 'موجود';
    return [{ ids: [id], text: `${WIDE_NAME[w.item]}، ${w.area}: ${how}.` }];
  });
  return [...teeth, ...wide];
}
