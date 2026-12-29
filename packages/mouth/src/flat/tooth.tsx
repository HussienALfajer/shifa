// One flat tooth from its art and its marks: seen from the cheek, and from above.
import { SURFACES, type Surface } from '@shifa/dental-chart';
import type { ToothArt, Top } from '@shifa/tooth-art';
import { useId } from 'react';
import { type Marks, openGap } from '../marks.ts';
import { DASH, INK, type Paint } from './paint.tsx';
import { Cross, CrownMark, Gone, Implant, SurfaceMarks } from './parts.tsx';

interface Props {
  art: ToothArt;
  marks: Marks;
  paint: Paint;
}
const TOPS = SURFACES.filter((s): s is Top => s !== 'V');

function Body({ art, marks, paint }: Props) {
  const id = useId();
  const crowned = marks.crown || marks.crownPlan;
  return (
    <>
      {marks.implant ? (
        <Implant upper={art.upper} planned={false} />
      ) : (
        <>
          {art.back ? (
            <path d={art.back} fill={INK.back} stroke={INK.root} strokeWidth="1.6" />
          ) : null}
          {art.roots.map((d) => (
            <path key={d} d={d} fill={paint('dentine')} stroke={INK.root} strokeWidth="1.8" />
          ))}
        </>
      )}
      {marks.implant && !crowned ? null : (
        <>
          <clipPath id={id}>
            <path d={art.crown} />
          </clipPath>
          <path d={art.crown} fill={paint('enamel')} />
          <g clipPath={`url(#${id})`}>
            <SurfaceMarks marks={marks} paths={art.face} soft={0.88} paint={paint} />
          </g>
          {art.grooves.map((d) => (
            <path
              key={d}
              d={d}
              stroke={INK.soft}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity=".7"
            />
          ))}
          <path d={art.crown} stroke={INK.line} strokeWidth="2.2" />
        </>
      )}
    </>
  );
}

function Canals({ art, planned, paint }: { art: ToothArt; planned: boolean; paint: Paint }) {
  const ink = planned ? INK.planned : INK.existing;
  return (
    <>
      <path d={art.pulp} fill={planned ? paint('planned') : ink} stroke={ink} strokeWidth="2" />
      {art.canals.map((d) => (
        <path
          key={d}
          d={d}
          stroke={ink}
          strokeWidth="5"
          strokeLinecap="round"
          {...(planned ? DASH : {})}
        />
      ))}
    </>
  );
}

export function CheekView({ art, marks, paint }: Props) {
  const top = art.upper ? -art.rootLength + 12 : -art.crownLength + 6;
  const bottom = art.upper ? art.crownLength - 6 : art.rootLength - 12;
  const cross = { w: art.half * 0.9, top, bottom };
  return (
    <g fill="none">
      {marks.gone ? (
        <>
          <Gone why={marks.gone} paths={[...art.roots, art.crown]} />
          {marks.gone === 'extracted' ? <Cross {...cross} planned={false} /> : null}
        </>
      ) : (
        <Body art={art} marks={marks} paint={paint} />
      )}
      {marks.crown ? <CrownMark d={art.crown} planned={false} /> : null}
      {marks.canal ? <Canals art={art} planned={false} paint={paint} /> : null}
      {marks.crownPlan ? <CrownMark d={art.crown} planned /> : null}
      {marks.canalPlan ? <Canals art={art} planned paint={paint} /> : null}
      {marks.implantPlan ? <Implant upper={art.upper} planned /> : null}
      {marks.out && !marks.gone ? <Cross {...cross} planned /> : null}
    </g>
  );
}

/** The chewing side with its five surfaces, each of which can be pressed. */
export function TopView({
  art,
  marks,
  paint,
  picked = [],
  onSurface,
}: Props & { picked?: readonly Surface[]; onSurface?: ((s: Surface) => void) | undefined }) {
  const id = useId();
  const size = art.half * 0.75;
  // From above an implant without its crown is only its head in the gum.
  if (marks.implant && !marks.crown && !marks.crownPlan) {
    return (
      <g fill="none" stroke={INK.existing}>
        <circle r="17" fill={INK.metal} strokeWidth="4" />
        <path d="M-9 0h18M0 -9v18" strokeWidth="4" strokeLinecap="round" />
      </g>
    );
  }
  if (marks.gone && openGap(marks) && !marks.crownPlan) {
    return (
      <g fill="none">
        <Gone why={marks.gone} paths={[art.occlusal]} />
        {marks.gone === 'extracted' ? (
          <Cross w={size} top={-size} bottom={size} planned={false} />
        ) : (
          <circle r={size * 0.8} stroke={INK.gone} strokeWidth="4" strokeDasharray="8 6" />
        )}
        {marks.implantPlan ? <circle r={size * 0.7} fill={paint('planned')} /> : null}
      </g>
    );
  }
  return (
    <g fill="none">
      <clipPath id={id}>
        <path d={art.occlusal} />
      </clipPath>
      <path d={art.occlusal} fill={paint('enamel')} />
      <g clipPath={`url(#${id})`}>
        <SurfaceMarks marks={marks} paths={art.surfaces} soft={0.9} paint={paint} />
        {TOPS.filter((s) => picked.includes(s)).map((s) => (
          <path key={s} d={art.surfaces[s]} fill={INK.picked} fillOpacity=".45" />
        ))}
        {/* The same surfaces are buttons beside the picture, so here they only take a pointer. */}
        {TOPS.map((s) => (
          <path
            key={s}
            d={art.surfaces[s]}
            fill="transparent"
            stroke={INK.soft}
            strokeWidth="1.6"
            data-surface={s}
            onClick={
              onSurface &&
              (() => {
                onSurface(s);
              })
            }
          />
        ))}
      </g>
      {/* What lies over the surfaces lets a press through to them. */}
      <g pointerEvents="none">
        <path d={art.occlusal} stroke={INK.line} strokeWidth="2.2" />
        {marks.crown ? <CrownMark d={art.occlusal} planned={false} /> : null}
        {marks.crownPlan ? <CrownMark d={art.occlusal} planned /> : null}
        {marks.canal || marks.canalPlan ? (
          <circle
            r="11"
            fill={INK.paper}
            stroke={marks.canalPlan ? INK.planned : INK.existing}
            strokeWidth="6"
            // Six even pieces, whatever the browser makes of the circle's length.
            {...(marks.canalPlan ? { pathLength: 60, strokeDasharray: '6.5 3.5' } : {})}
          />
        ) : null}
        {marks.out ? <Cross w={size} top={-size} bottom={size} planned /> : null}
      </g>
    </g>
  );
}
