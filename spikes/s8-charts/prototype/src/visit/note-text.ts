// The visit's records as text for the note: one line for each tooth, only what is new.
import { allTeeth } from '../dental/model.ts';
import { DETAIL } from './catalogue.ts';
import { type Line, linesOf, type Mouth, surfacesWords, WIDE_NAME, wideFact } from './mouth.ts';

export interface NoteLine {
  /** The records it is made of: each is written once. */
  ids: readonly string[];
  /** The tooth, or nothing for the whole mouth. */
  n?: number;
  text: string;
}
const one = (l: Line) => {
  const ask = DETAIL[l.item]?.ask;
  const detail = l.fact?.detail ? `${ask ? `${ask} ` : ''}${l.fact.detail}` : '';
  const why = l.fact?.reason ? `بسبب ${l.fact.reason}` : '';
  const sent = l.fact?.referred && l.layer === 'planned' ? 'محوّل إلى طبيب آخر' : '';
  const more = [surfacesWords(l.n, l.surfaces), detail, why, sent]
    .filter((w) => w !== '')
    .join('، ');
  return `${l.name}${more === '' ? '' : ` (${more})`}`;
};
const idOf = (l: Line) =>
  [l.key, l.layer, l.surfaces.join(''), l.fact?.done, l.fact?.detail].join('|');

const idsOf = (m: Mouth) =>
  new Set([
    ...allTeeth(m.chart).flatMap((n) => linesOf(m, n).map(idOf)),
    ...m.wide.map((w) => `w${String(w.id)}|${w.layer}`),
  ]);
/** Lines that stand in the note and are no longer true: their record was changed or taken off. A
 * later line on the same tooth corrects them. What was typed is never changed. */
export function staleLines(m: Mouth, lines: readonly NoteLine[], note: string): NoteLine[] {
  const there = idsOf(m);
  return lines.filter(
    (l, i) =>
      note.includes(l.text) &&
      l.ids.some((id) => !there.has(id)) &&
      !lines.slice(i + 1).some((x) => x.n !== undefined && x.n === l.n && note.includes(x.text)),
  );
}
/** What this visit recorded and is not in the note yet. */
export function noteLines(m: Mouth, before: readonly NoteLine[]): NoteLine[] {
  const written = new Set(before.flatMap((l) => l.ids));
  const told = new Set(before.map((l) => l.n));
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
    return [
      {
        ids: lines.map(idOf),
        n,
        text: `${told.has(n) ? 'تصحيح أو إضافة، ' : ''}السن ${String(n)}: ${parts.join('. ')}.`,
      },
    ];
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
