// Single teeth beside the mouth: the chosen one enlarged for the card, and what each item leaves on a
// tooth for the picker.
import './mouth.css';
import type { Item, Surface } from '@shifa/dental-chart';
import { toothArt } from '@shifa/tooth-art';
import type { Ref } from 'react';
import { INK, type Paint, usePaints } from './flat/paint.tsx';
import { CheekView, TopView } from './flat/tooth.tsx';
import { type Marks, NO_MARKS } from './marks.ts';
import type { Drawing } from './props.ts';

export function ToothPicture({
  drawing,
  n,
  marks,
  picked,
  onSurface,
  canvas,
}: {
  drawing: Drawing;
  n: number;
  marks: Marks;
  picked: readonly Surface[];
  onSurface: (s: Surface) => void;
  /** Given to the solid mouth as its `lens`, which draws into it and takes its presses. */
  canvas: Ref<HTMLCanvasElement>;
}) {
  const [defs, paint] = usePaints();
  if (drawing === 'solid') return <canvas ref={canvas} className="mouth-lens" aria-hidden="true" />;
  return (
    <svg
      className="mouth-lens"
      viewBox="-70 -70 140 140"
      data-theme="light"
      direction="ltr"
      aria-hidden="true"
    >
      {defs}
      <TopView
        art={toothArt(n)}
        marks={marks}
        paint={paint}
        picked={marks.gone ? [] : picked}
        onSurface={onSurface}
      />
    </svg>
  );
}

const SAMPLE = 46;
const ON = ['O', 'B'] as const;
/** What a sample tooth has; an item without a picture of its own has a sign. */
const SAMPLES: Partial<Record<Item, (planned: boolean) => Partial<Marks>>> = {
  caries: () => ({ caries: ON }),
  filling: (planned) => (planned ? { planFill: ON } : { fill: ON }),
  crown: (planned) => (planned ? { crownPlan: true } : { crown: true }),
  root_canal: (planned) => (planned ? { canalPlan: true } : { canal: true }),
  implant: (planned) => (planned ? { implantPlan: true } : { implant: true }),
  extracted: (planned) => (planned ? { out: true } : { gone: 'extracted' }),
  missing: () => ({ gone: 'missing' }),
};
/** Whether the item is shown on a tooth; else by its sign. */
export const hasPicture = (item: Item) => item === 'bridge' || SAMPLES[item] !== undefined;

function Bridge({ planned, paint }: { planned: boolean; paint: Paint }) {
  const art = toothArt(SAMPLE);
  const fill = planned ? paint('planned') : 'var(--shifa-color-clinical-bg-crown)';
  return (
    <>
      {[-1, 1].map((x) => (
        <g key={x} transform={`translate(${String(x * 100)} 0)`}>
          {art.roots.map((d) => (
            <path key={d} d={d} fill={paint('dentine')} stroke={INK.soft} />
          ))}
        </g>
      ))}
      <rect x="-100" y="-62" width="200" height="22" fill={fill} />
      {[-1, 0, 1].map((x) => (
        <path
          key={x}
          d={art.crown}
          transform={`translate(${String(x * 100)} 0)`}
          fill={fill}
          stroke={INK.line}
          strokeWidth="2"
        />
      ))}
    </>
  );
}

/** What an item leaves on a tooth. Decoration: its name stands beside it. */
export function ItemPicture({ item, planned }: { item: Item; planned: boolean }) {
  const [defs, paint] = usePaints();
  const sample = SAMPLES[item]?.(planned);
  const bridge = item === 'bridge';
  if (!sample && !bridge) return null;
  const whole = toothArt(SAMPLE);
  // A tooth is the same in both themes; what stands alone on the tile, with no tooth behind it, is not.
  const alone =
    item === 'missing' || (item === 'extracted' && !planned) || (item === 'implant' && planned);
  // A planned implant stands in an empty place.
  const art =
    item === 'implant' && planned
      ? { ...whole, crown: '', roots: [], back: undefined, grooves: [] }
      : whole;
  return (
    <svg
      className="mouth-item"
      viewBox={bridge ? '-160 -92 320 250' : '-62 -92 124 250'}
      data-theme={alone ? undefined : 'light'}
      data-alone={alone ? '' : undefined}
      direction="ltr"
      aria-hidden="true"
    >
      {defs}
      {sample ? (
        <CheekView art={art} marks={{ ...NO_MARKS, ...sample }} paint={paint} />
      ) : (
        <Bridge planned={planned} paint={paint} />
      )}
    </svg>
  );
}
