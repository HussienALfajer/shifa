// The flat mouth: the same records and the same presses as the solid one, for a device that is too
// weak for it (B-01a criterion 21). Each tooth from the cheek with its roots, and from above.
import { archOf, type Surface } from '@shifa/dental-chart';
import { toothArt } from '@shifa/tooth-art';
import { memo } from 'react';
import { type Marks, NO_MARKS } from '../marks.ts';
import type { MouthProps } from '../props.ts';
import { ToothButton, useToothKeys } from '../tooth-button.tsx';
import { type Paint, usePaints } from './paint.tsx';
import { CheekView, TopView } from './tooth.tsx';

const ROOTS = 190;
const CROWN = 100;
const TOP = 60;
const HIGH = ROOTS + CROWN + TOP * 2 + 10;

/** The picture of one tooth. A press or a new record changes one of them: the others are not drawn
 * again, whether or not the caller keeps its `marks`. */
const Views = memo(
  function Views({ n, marks, picked, paint }: ViewsProps) {
    const art = toothArt(n);
    const top = art.upper ? CROWN + TOP + 5 : -(CROWN + TOP + 5);
    return (
      <>
        <CheekView art={art} marks={marks} paint={paint} />
        <g transform={`translate(0 ${String(top)})`}>
          <TopView art={art} marks={marks} paint={paint} picked={picked} />
        </g>
      </>
    );
  },
  (a, b) =>
    a.n === b.n &&
    a.paint === b.paint &&
    a.picked.join() === b.picked.join() &&
    (a.marks === b.marks || JSON.stringify(a.marks) === JSON.stringify(b.marks)),
);
interface ViewsProps {
  n: number;
  marks: Marks;
  picked: readonly Surface[];
  paint: Paint;
}

/** A tooth from both sides in its own picture; a press says which of its surfaces it was on. */
export function ToothViews({
  n,
  marks,
  picked = NOTHING,
  paint,
  onPress,
}: {
  n: number;
  marks: Marks;
  picked?: readonly Surface[] | undefined;
  paint: Paint;
  onPress: (surface: Surface | null) => void;
}) {
  const art = toothArt(n);
  const w = Math.max(art.half + 6, 44);
  // Roots point away from the bite, the chewing sides meet in the middle.
  const from = art.upper ? -ROOTS : -(HIGH - ROOTS);
  return (
    // The number above is the tooth's button; the picture only makes it larger for a finger.
    <svg
      viewBox={`${String(-w)} ${String(from)} ${String(w * 2)} ${String(HIGH)}`}
      aria-hidden="true"
      onClick={(e) => {
        const on = e.target instanceof Element ? e.target.getAttribute('data-surface') : null;
        onPress(SIDES.find((s) => s === on) ?? null);
      }}
    >
      <rect x={-w} y={from} width={w * 2} height={HIGH} fill="transparent" />
      <Views n={n} marks={marks} picked={picked} paint={paint} />
    </svg>
  );
}
const NOTHING: readonly never[] = [];
const SIDES = ['M', 'O', 'D', 'B', 'L'] as const;

export function MouthFlat(props: MouthProps) {
  const { teeth, chosen, words } = props;
  const [defs, paint] = usePaints();
  const keys = useToothKeys(teeth, chosen);
  return (
    <fieldset
      className="mouth-sheet mouth-flat"
      data-theme="light"
      data-drawing="flat"
      dir="ltr"
      aria-label={words.mouth}
      onKeyDown={keys.onKeyDown}
    >
      <svg className="mouth-paints" aria-hidden="true">
        {defs}
      </svg>
      <div className="mouth-scroll">
        <p className="mouth-sides" dir="ltr">
          <span dir="auto">{words.right}</span>
          <span dir="auto">{words.left}</span>
        </p>
        {[true, false].map((upper) => (
          <div key={String(upper)} className="mouth-row" data-jaw={upper ? 'upper' : 'lower'}>
            {archOf(teeth, upper).map((n) => (
              <div
                key={n}
                className="mouth-tooth"
                data-chosen={chosen.includes(n) ? '' : undefined}
                style={{ flexGrow: Math.max(toothArt(n).half + 6, 44) }}
              >
                <ToothButton n={n} mouth={props} stop={keys.stop === n} onFocus={keys.onFocus} />
                <ToothViews
                  n={n}
                  marks={props.marks[n] ?? NO_MARKS}
                  picked={chosen.includes(n) ? props.picked : NOTHING}
                  paint={paint}
                  onPress={(s) => {
                    props.onPress(n, s);
                  }}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </fieldset>
  );
}
