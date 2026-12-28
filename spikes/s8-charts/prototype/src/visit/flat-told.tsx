// One tooth explained on the flat drawing: large, and beside it the same tooth after the treatment.
import { type Surface, toothArt } from '../art/tooth.ts';
import { bridgesAt, type Chart, record } from '../dental/model.ts';
import { CheekView, TopView } from '../dental/tooth-view.tsx';

const NOBODY: readonly Surface[] = [];
export function FlatTold({
  now,
  after,
  n,
  time,
}: {
  now: Chart;
  after: Chart;
  n: number;
  time: 'now' | 'both' | 'after';
}) {
  const art = toothArt(n);
  const w = art.half + 14;
  const one = (chart: Chart, words: string) => {
    const tooth = record(chart, n);
    const units = bridgesAt(chart, n).map((b) => ({ layer: b.bridge.layer, role: b.role }));
    const [from, high] = art.upper ? [-190, 350] : [-160, 350];
    return (
      <figure>
        <svg
          viewBox={`${String(-w)} ${String(from)} ${String(w * 2)} ${String(high)}`}
          role="img"
          aria-label={words}
        >
          <CheekView art={art} tooth={tooth} units={units} />
        </svg>
        <svg viewBox="-70 -70 140 140" aria-hidden="true">
          <TopView art={art} tooth={tooth} units={units} picked={NOBODY} />
        </svg>
        <figcaption>{words}</figcaption>
      </figure>
    );
  };
  return (
    <div className="flat flat-told" dir="rtl">
      {time === 'after' ? null : one(now, 'الآن')}
      {time === 'now' ? null : one(after, 'بعد العلاج')}
    </div>
  );
}
