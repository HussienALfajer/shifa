// The solid mouth on the page: the drawing itself comes with three.js when it is first shown; the
// numbers, the signs and the dots over it are the page's own.
import { archOf, SURFACES } from '@shifa/dental-chart';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { type Failure, tooSlow } from '../drawing.ts';
import { dotOf, NO_MARKS } from '../marks.ts';
import type { MouthProps } from '../props.ts';
import { ToothButton, useToothKeys } from '../tooth-button.tsx';
import { crowdedOf } from './crowded.ts';
import type { Stage } from './mouth-stage.ts';
import type { Spot, Spots, ToothSpots } from './places.ts';

export interface SolidProps extends MouthProps {
  /** Where the last chosen tooth is drawn large (`ToothPicture`). */
  readonly lens?: HTMLCanvasElement | null | undefined;
  readonly onFail: (why: Failure) => void;
}
const at = ({ x, y }: Spot): CSSProperties => ({
  transform: `translate(${String(x)}px, ${String(y)}px) translate(-50%, -50%)`,
});
const NOTHING: readonly never[] = [];

function Dots({ n, spots, mouth }: { n: number; spots: ToothSpots; mouth: MouthProps }) {
  const marks = mouth.marks[n] ?? NO_MARKS;
  return SURFACES.map((s) => {
    const tone = dotOf(marks, s);
    return tone ? (
      <span key={s} className="mouth-dot" data-dot={s} style={at(spots.dots[s])}>
        {mouth.pieces.mark(tone)}
      </span>
    ) : null;
  });
}

export function MouthSolid(props: SolidProps) {
  const { teeth, marks, chosen, picked = NOTHING, lens = null, words } = props;
  const host = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [spots, setSpots] = useState<Spots | null>(null);
  const [ready, setReady] = useState(false);
  const keys = useToothKeys(teeth, chosen);
  /** The stage lives longer than one picture of the page: it always asks for the latest. */
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    let made: Stage | null = null;
    let gone = false;
    const lost = () => {
      if (!gone) latest.current.onFail('none');
    };
    import('./mouth-stage.ts')
      .then(({ createStage }) => {
        if (gone || !host.current) return;
        made = createStage(host.current, {
          press: (n, surface) => {
            latest.current.onPress(n, surface);
          },
          placed: setSpots,
          ready: (cost) => {
            setReady(true);
            if (tooSlow(cost)) latest.current.onFail('slow');
          },
          lost,
        });
        setStage(made);
      })
      .catch(lost);
    return () => {
      gone = true;
      made?.end();
    };
  }, []);
  useEffect(() => {
    stage?.show({ teeth, marks }, { chosen, picked, lens });
  }, [stage, teeth, marks, chosen, picked, lens]);
  return (
    <fieldset
      className="mouth-sheet mouth-solid"
      data-theme="light"
      data-drawing="solid"
      data-ready={ready ? '' : undefined}
      dir="ltr"
      aria-label={words.mouth}
      onKeyDown={keys.onKeyDown}
    >
      <div ref={host} className="mouth-stage" />
      <div className="mouth-names" aria-hidden="true">
        {(['upper', 'lower'] as const).map((jaw) => (
          <div key={jaw} data-jaw={jaw}>
            <span dir="auto">{words.right}</span>
            <b dir="auto">{words[jaw]}</b>
            <span dir="auto">{words.left}</span>
          </div>
        ))}
      </div>
      {ready && spots ? (
        <div className="mouth-over">
          {[...archOf(teeth, true), ...archOf(teeth, false)].map((n) => {
            const own = spots.get(n);
            return own ? (
              <div key={n}>
                <Dots n={n} spots={own} mouth={props} />
                <div
                  className="mouth-place"
                  data-crowded={crowdedOf(props.signs?.[n]?.length ?? 0, own.beside)}
                  style={at(own.number)}
                >
                  <ToothButton n={n} mouth={props} stop={keys.stop === n} onFocus={keys.onFocus} />
                </div>
              </div>
            ) : null;
          })}
        </div>
      ) : (
        <p role="status" dir="auto" className="mouth-wait">
          {words.building}
        </p>
      )}
    </fieldset>
  );
}
