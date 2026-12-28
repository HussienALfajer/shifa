// One tooth drawn from its art and its record: seen from the cheek, and from above.
import type { ReactNode } from 'react';
import { SURFACES, type Surface, type ToothArt } from '../art/tooth.ts';
import { has, isGone, type Layer, type ToothRecord, type UnitRole } from './model.ts';

export type View = 'all' | Layer;
export interface UnitMark {
  layer: Layer;
  role: UnitRole;
}
interface Props {
  art: ToothArt;
  tooth: ToothRecord;
  units?: readonly UnitMark[];
  view?: View;
}

const COLOUR: Readonly<Record<Layer, string>> = {
  existing: 'var(--chart-existing)',
  planned: 'var(--chart-planned)',
};
const LAYERS = ['existing', 'planned'] as const;
const dash = (layer: Layer) => (layer === 'planned' ? 'chart-dash' : undefined);

/** Gradients and hatches; once per page. */
export function ChartDefs() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <defs>
        <linearGradient id="enamel">
          <stop offset="0" stopColor="var(--chart-enamel-shade)" />
          <stop offset=".3" stopColor="var(--chart-enamel)" />
          <stop offset=".62" stopColor="var(--chart-enamel)" />
          <stop offset="1" stopColor="var(--chart-enamel-shade)" />
        </linearGradient>
        <linearGradient id="dentine">
          <stop offset="0" stopColor="var(--chart-dentine-shade)" />
          <stop offset=".35" stopColor="var(--chart-dentine)" />
          <stop offset="1" stopColor="var(--chart-dentine-shade)" />
        </linearGradient>
        <pattern
          id="planned"
          width="15"
          height="15"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="9" height="15" fill="#fff" />
          <rect x="1.5" width="6" height="15" fill="var(--shifa-color-signal-violet-600)" />
        </pattern>
      </defs>
    </svg>
  );
}

function Cross({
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
      d={`M${String(-w)} ${String(top)}L${String(w)} ${String(bottom)}M${String(w)} ${String(top)}L${String(-w)} ${String(bottom)}`}
      stroke={planned ? COLOUR.planned : 'var(--shifa-color-text-default)'}
      strokeWidth="7"
      strokeLinecap="round"
      className={planned ? 'chart-dash' : undefined}
    />
  );
}

/** Missing: a faint shadow. Extracted: an outline under a cross. */
function Gone({ tooth, paths }: { tooth: ToothRecord; paths: readonly string[] }) {
  const missing = has(tooth.existing, 'missing');
  return (
    <g
      fill={missing ? 'var(--shifa-color-border-strong)' : 'var(--shifa-color-bg-surface)'}
      opacity={missing ? 0.22 : 1}
      stroke={missing ? 'none' : 'var(--shifa-color-border-strong)'}
      strokeWidth="2"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  );
}

function CrownMark({ d, layer }: { d: string; layer: Layer }) {
  return (
    <path
      d={d}
      fill={COLOUR[layer]}
      fillOpacity={layer === 'planned' ? 0.16 : 0.45}
      stroke={COLOUR[layer]}
      strokeWidth="4.5"
      className={dash(layer)}
    />
  );
}

function Implant({ upper, layer }: { upper: boolean; layer: Layer }) {
  const y = upper ? 1 : -1;
  const p = (a: number, b: number) => `${String(a)} ${String(b * y)}`;
  const look = {
    fill: layer === 'planned' ? COLOUR.planned : 'var(--chart-metal)',
    fillOpacity: layer === 'planned' ? 0.16 : 1,
    stroke: COLOUR[layer],
    strokeWidth: 3,
    className: dash(layer),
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
      <path d={thread} stroke={COLOUR[layer]} strokeWidth="3" fill="none" />
      <path d={`M${p(-12, -6)}L${p(-9, 16)}L${p(9, 16)}L${p(12, -6)}Z`} {...look} />
    </g>
  );
}

function SurfaceMarks({
  tooth,
  paths,
  view,
  soft,
  id,
}: {
  tooth: ToothRecord;
  paths: Partial<Record<Surface, string>>;
  view: View;
  soft: number;
  id: string;
}) {
  return SURFACES.map((s): ReactNode => {
    const d = paths[s];
    const now = tooth.existing.surfaces[s];
    return d ? (
      <g key={s}>
        {now && view !== 'planned' ? (
          <path
            d={d}
            fillOpacity={soft}
            fill={now.includes('filling') ? 'var(--chart-existing)' : 'var(--chart-finding)'}
          />
        ) : null}
        {now && now.length > 1 && view !== 'planned' ? (
          <>
            <clipPath id={`${id}-${s}`}>
              <path d={d} />
            </clipPath>
            <path
              d={d}
              clipPath={`url(#${id}-${s})`}
              stroke="var(--chart-finding)"
              strokeWidth="13"
            />
          </>
        ) : null}
        {tooth.planned.surfaces[s] && view !== 'existing' ? (
          <path d={d} fill="url(#planned)" />
        ) : null}
      </g>
    ) : null;
  });
}

const shown = (view: View, layer: Layer) => view === 'all' || view === layer;

export function CheekView({ art, tooth, units = [], view = 'all' }: Props) {
  const { existing, planned } = tooth;
  const gone = isGone(tooth);
  const implant = has(existing, 'implant');
  const id = `cheek-${String(art.n)}`;
  const top = art.upper ? -art.rootLength + 12 : -art.crownLength + 6;
  const bottom = art.upper ? art.crownLength - 6 : art.rootLength - 12;
  const crowned = (layer: Layer) =>
    has(tooth[layer], 'crown') || units.some((u) => u.layer === layer);
  return (
    <g fill="none">
      {gone ? (
        <>
          <Gone tooth={tooth} paths={[...art.roots, art.crown]} />
          {has(existing, 'extracted') ? (
            <Cross w={art.half * 0.9} top={top} bottom={bottom} planned={false} />
          ) : null}
        </>
      ) : (
        <>
          {implant ? (
            <Implant upper={art.upper} layer="existing" />
          ) : (
            <>
              {art.back ? (
                <path d={art.back} fill="#c9ae78" stroke="#8a7348" strokeWidth="1.6" />
              ) : null}
              {art.roots.map((d) => (
                <path key={d} d={d} fill="url(#dentine)" stroke="#8a7348" strokeWidth="1.8" />
              ))}
            </>
          )}
          {implant && !crowned('existing') ? null : (
            <>
              <clipPath id={id}>
                <path d={art.crown} />
              </clipPath>
              <path d={art.crown} fill="url(#enamel)" />
              <g clipPath={`url(#${id})`}>
                <SurfaceMarks tooth={tooth} paths={art.face} view={view} soft={0.88} id={id} />
              </g>
              {art.grooves.map((d) => (
                <path
                  key={d}
                  d={d}
                  stroke="var(--chart-line-soft)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  opacity=".7"
                />
              ))}
              <path d={art.crown} stroke="var(--chart-line)" strokeWidth="2.2" />
            </>
          )}
        </>
      )}
      {LAYERS.filter((l) => shown(view, l)).map((layer) => (
        <g key={layer}>
          {crowned(layer) ? <CrownMark d={art.crown} layer={layer} /> : null}
          {has(tooth[layer], 'rootCanal') ? (
            <>
              <path
                d={art.pulp}
                fill={layer === 'planned' ? 'url(#planned)' : COLOUR.existing}
                stroke={COLOUR[layer]}
                strokeWidth="2"
              />
              {art.canals.map((d) => (
                <path
                  key={d}
                  d={d}
                  stroke={COLOUR[layer]}
                  strokeWidth="5"
                  strokeLinecap="round"
                  className={dash(layer)}
                />
              ))}
            </>
          ) : null}
        </g>
      ))}
      {has(planned, 'implant') && shown(view, 'planned') ? (
        <Implant upper={art.upper} layer="planned" />
      ) : null}
      {has(planned, 'extracted') && !gone && shown(view, 'planned') ? (
        <Cross w={art.half * 0.9} top={top} bottom={bottom} planned />
      ) : null}
    </g>
  );
}

/** The chewing side with its five surfaces, each of which can be pressed. */
export function TopView({
  art,
  tooth,
  units = [],
  view = 'all',
  picked = [],
  onSurface,
}: Props & { picked?: readonly Surface[]; onSurface?: (s: Surface) => void }) {
  const { existing, planned } = tooth;
  const id = `top-${String(art.n)}`;
  const size = art.half * 0.75;
  if (isGone(tooth) && units.length === 0) {
    return (
      <g fill="none">
        <Gone tooth={tooth} paths={[art.occlusal]} />
        {has(existing, 'extracted') ? (
          <Cross w={size} top={-size} bottom={size} planned={false} />
        ) : null}
        {has(planned, 'implant') && view !== 'existing' ? (
          <circle r={size * 0.7} fill="url(#planned)" />
        ) : null}
      </g>
    );
  }
  return (
    <g fill="none">
      <clipPath id={id}>
        <path d={art.occlusal} />
      </clipPath>
      <path d={art.occlusal} fill="url(#enamel)" />
      <g clipPath={`url(#${id})`}>
        <SurfaceMarks tooth={tooth} paths={art.surfaces} view={view} soft={0.9} id={id} />
        {picked.map((s) => (
          <path key={s} d={art.surfaces[s]} fill="var(--brand)" fillOpacity=".45" />
        ))}
        {SURFACES.map((s) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: the same surfaces are buttons beside it
          <path
            key={s}
            d={art.surfaces[s]}
            fill="transparent"
            stroke="var(--chart-line-soft)"
            strokeWidth="1.6"
            onClick={
              onSurface
                ? () => {
                    onSurface(s);
                  }
                : undefined
            }
          />
        ))}
      </g>
      {LAYERS.filter((l) => shown(view, l)).map((layer) =>
        has(tooth[layer], 'crown') || units.some((u) => u.layer === layer) ? (
          <CrownMark key={layer} d={art.occlusal} layer={layer} />
        ) : null,
      )}
      {has(existing, 'rootCanal') && shown(view, 'existing') ? (
        <circle r="9" fill="#fff" stroke={COLOUR.existing} strokeWidth="6" />
      ) : null}
      {has(planned, 'rootCanal') && shown(view, 'planned') ? (
        <circle r="9" fill="#fff" stroke={COLOUR.planned} strokeWidth="6" className="chart-dash" />
      ) : null}
      <path d={art.occlusal} stroke="var(--chart-line)" strokeWidth="2.2" />
      {has(planned, 'extracted') && shown(view, 'planned') ? (
        <Cross w={size} top={-size} bottom={size} planned />
      ) : null}
    </g>
  );
}
