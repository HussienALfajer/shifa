// What is laid over a flat tooth: paint on its surfaces, a crown, an implant, a cross.
import { SURFACES, type Surface } from '@shifa/dental-chart';
import { useId } from 'react';
import type { Marks } from '../marks.ts';
import { DASH, INK, type Paint } from './paint.tsx';

const at = (x: number, y: number) => `${String(x)} ${String(y)}`;

export function Cross({
  w,
  top,
  bottom,
  planned,
}: {
  w: number;
  top: number;
  bottom: number;
  planned: boolean;
}) {
  return (
    <path
      d={`M${at(-w, top)}L${at(w, bottom)}M${at(w, top)}L${at(-w, bottom)}`}
      stroke={planned ? INK.planned : INK.cross}
      strokeWidth="7"
      strokeLinecap="round"
      {...(planned ? DASH : {})}
    />
  );
}

/** Missing: a faint shadow. Extracted: an outline under a cross. */
export function Gone({ why, paths }: { why: 'missing' | 'extracted'; paths: readonly string[] }) {
  const missing = why === 'missing';
  return (
    <g
      fill={missing ? INK.gone : INK.paper}
      opacity={missing ? 0.22 : 1}
      stroke={missing ? 'none' : INK.gone}
      strokeWidth="2"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  );
}

export function CrownMark({ d, planned }: { d: string; planned: boolean }) {
  const ink = planned ? INK.planned : INK.existing;
  return (
    <path
      d={d}
      fill={ink}
      fillOpacity={planned ? 0.16 : 0.45}
      stroke={ink}
      strokeWidth="4.5"
      {...(planned ? DASH : {})}
    />
  );
}

export function Implant({ upper, planned }: { upper: boolean; planned: boolean }) {
  const y = upper ? 1 : -1;
  const p = (a: number, b: number) => at(a, b * y);
  const ink = planned ? INK.planned : INK.existing;
  const look = {
    fill: planned ? INK.planned : INK.metal,
    fillOpacity: planned ? 0.16 : 1,
    stroke: ink,
    strokeWidth: 3,
    ...(planned ? DASH : {}),
  };
  const thread = Array.from({ length: 8 }, (_, i) => {
    const w = 21 - i * 1.2;
    return `M${p(-w, -18 - i * 12)}L${p(w, -24 - i * 12)}`;
  }).join('');
  return (
    <g>
      <path
        d={`M${p(-19, -6)}L${p(-19, -60)}L${p(-10, -112)}Q${p(0, -122)} ${p(10, -112)}L${p(19, -60)}L${p(19, -6)}Z`}
        {...look}
      />
      <path d={thread} stroke={ink} strokeWidth="3" fill="none" />
      <path d={`M${p(-12, -6)}L${p(-9, 16)}L${p(9, 16)}L${p(12, -6)}Z`} {...look} />
    </g>
  );
}

/** What is recorded on the surfaces: a filling is plain, decay spotted, a plan striped. */
export function SurfaceMarks({
  marks,
  paths,
  soft,
  paint,
}: {
  marks: Marks;
  paths: Partial<Record<Surface, string>>;
  soft: number;
  paint: Paint;
}) {
  const id = useId();
  return SURFACES.map((s) => {
    const d = paths[s];
    if (!d) return null;
    const filled = marks.fill.includes(s);
    const decayed = marks.caries.includes(s);
    return (
      <g key={s}>
        {filled || decayed ? (
          <path d={d} fillOpacity={soft} fill={filled ? INK.existing : paint('caries')} />
        ) : null}
        {/* Decay beside a filling: around its edge. */}
        {filled && decayed ? (
          <>
            <clipPath id={`${id}${s}`}>
              <path d={d} />
            </clipPath>
            <path d={d} clipPath={`url(#${id}${s})`} stroke={paint('caries')} strokeWidth="13" />
          </>
        ) : null}
        {marks.planFill.includes(s) ? (
          <path d={d} fill={paint(filled || decayed ? 'plannedOver' : 'planned')} />
        ) : null}
      </g>
    );
  });
}
