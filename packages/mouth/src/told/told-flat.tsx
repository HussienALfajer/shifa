// The explanation on the flat drawing, for a weak device: the whole mouth, or one tooth large with the
// same tooth after the treatment beside it.
import { archOf } from '@shifa/dental-chart';
import { toothArt } from '@shifa/tooth-art';
import { ToothViews } from '../flat/mouth-flat.tsx';
import { usePaints } from '../flat/paint.tsx';
import { CheekView, TopView } from '../flat/tooth.tsx';
import { type Marks, NO_MARKS } from '../marks.ts';
import type { ToldProps } from './props.ts';

const FROM = { upper: -190, lower: -160 } as const;
const HIGH = 350;

function One({
  n,
  marks,
  buried,
  name,
}: {
  n: number;
  marks: Marks;
  /** Under the gum and leaning, as an impacted tooth lies. */
  buried: boolean;
  name: string;
}) {
  const [defs, paint] = usePaints();
  const art = toothArt(n);
  const w = art.half + 14;
  const from = FROM[art.upper ? 'upper' : 'lower'];
  const cheek = <CheekView art={art} marks={marks} paint={paint} />;
  return (
    <figure>
      <svg
        viewBox={`${String(-w)} ${String(from)} ${String(w * 2)} ${String(HIGH)}`}
        aria-hidden="true"
      >
        {defs}
        {buried && marks.gone === null ? (
          <>
            <g transform={`rotate(${art.upper ? '-28' : '28'}) scale(0.82)`}>{cheek}</g>
            <rect
              className="told-gum"
              x={-w}
              y={art.upper ? 30 : -120}
              width={w * 2}
              height="90"
              rx="18"
            />
          </>
        ) : (
          cheek
        )}
      </svg>
      <svg viewBox="-70 -70 140 140" aria-hidden="true">
        <TopView art={art} marks={marks} paint={paint} />
      </svg>
      <figcaption dir="auto">{name}</figcaption>
    </figure>
  );
}

function Whole({ teeth, now, words, onPress }: ToldProps) {
  const [defs, paint] = usePaints();
  return (
    <>
      <svg className="mouth-paints" aria-hidden="true">
        {defs}
      </svg>
      <div className="mouth-scroll" role="img" aria-label={words.mouth}>
        <p className="mouth-sides">
          <span dir="auto">{words.right}</span>
          <span dir="auto">{words.left}</span>
        </p>
        {[true, false].map((upper) => (
          <div key={String(upper)} className="mouth-row" data-jaw={upper ? 'upper' : 'lower'}>
            {archOf(teeth, upper).map((n) => (
              // The same teeth are buttons under the drawing; a press on the picture is one more way.
              <div
                key={n}
                className="mouth-tooth"
                style={{ flexGrow: Math.max(toothArt(n).half + 6, 44) }}
              >
                <span className="told-number">{n}</span>
                <ToothViews
                  n={n}
                  marks={now[n] ?? NO_MARKS}
                  paint={paint}
                  onPress={() => {
                    onPress(n);
                  }}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

export function ToldFlat(props: ToldProps) {
  const { story, look, now, after, words } = props;
  const time = (story?.after ?? null) === null ? 'now' : look.time;
  return (
    <div
      className="told-stage told-flat"
      data-theme="light"
      data-drawing="flat"
      data-ready=""
      dir="ltr"
    >
      {story ? (
        // What will be is on the left, as in the solid mouth: read from the right.
        <div className="told-figures">
          {time === 'now' ? null : (
            <One
              n={story.tooth}
              marks={after[story.tooth] ?? NO_MARKS}
              buried={story.buried}
              name={words.after}
            />
          )}
          {time === 'after' ? null : (
            <One
              n={story.tooth}
              marks={now[story.tooth] ?? NO_MARKS}
              buried={story.buried}
              name={words.now}
            />
          )}
        </div>
      ) : (
        <Whole {...props} />
      )}
    </div>
  );
}
