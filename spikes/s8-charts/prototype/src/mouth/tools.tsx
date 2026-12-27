// What can be recorded on teeth; each tool is shown by what it leaves on a tooth.
import { useMemo } from 'react';
import { toothArt } from '../art/tooth.ts';
import {
  emptyChart,
  type Layer,
  record,
  type SurfaceItem,
  toggleSurfaces,
  toggleWhole,
  type Whole,
} from '../dental/model.ts';
import { CheekView } from '../dental/tooth-view.tsx';
import { ITEM_NAME, plannedName } from '../words.ts';

export type Tool = SurfaceItem | Whole | 'bridge';
export const onSurface = (t: Tool): t is SurfaceItem => t === 'caries' || t === 'filling';
const TOOLS: readonly Tool[] = [
  'caries',
  'filling',
  'rootCanal',
  'crown',
  'bridge',
  'implant',
  'extracted',
  'missing',
];
/** These are found in a mouth, not planned. */
export const onlyFound = (t: Tool) => t === 'caries' || t === 'missing';
export const toolName = (t: Tool, layer: Layer) =>
  t === 'bridge' ? 'جسر' : layer === 'planned' ? plannedName(t) : ITEM_NAME[t];

const SAMPLE = 46;
function sampleOf(tool: Exclude<Tool, 'bridge'>, layer: Layer) {
  const empty = emptyChart('permanent');
  if (onSurface(tool)) return toggleSurfaces(empty, SAMPLE, layer, ['O', 'B'], tool);
  const gap = layer === 'planned' && tool === 'implant';
  return toggleWhole(
    gap ? toggleWhole(empty, SAMPLE, 'existing', 'missing') : empty,
    SAMPLE,
    layer,
    tool,
  );
}
function Sample({ tool, layer }: { tool: Exclude<Tool, 'bridge'>; layer: Layer }) {
  const chart = useMemo(() => sampleOf(tool, layer), [tool, layer]);
  const whole = toothArt(SAMPLE);
  const alone = { ...whole, crown: '', roots: [], occlusal: '' };
  return (
    <svg viewBox="-62 -92 124 250" direction="ltr" aria-hidden="true">
      <CheekView
        art={tool === 'implant' && layer === 'planned' ? alone : whole}
        tooth={record(chart, SAMPLE)}
        view="all"
      />
    </svg>
  );
}
function BridgeSample({ layer }: { layer: Layer }) {
  const art = toothArt(SAMPLE);
  const fill = layer === 'planned' ? 'url(#planned)' : 'var(--chart-crown)';
  return (
    <svg viewBox="-160 -92 320 250" direction="ltr" aria-hidden="true">
      {[-1, 1].map((x) => (
        <g key={x} transform={`translate(${String(x * 100)} 0)`}>
          {art.roots.map((d) => (
            <path key={d} d={d} fill="var(--chart-dentine)" stroke="var(--chart-line-soft)" />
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
          stroke="var(--chart-line)"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

export function Tools({
  tool,
  layer,
  onTool,
  onLayer,
}: {
  tool: Tool | undefined;
  layer: Layer;
  onTool: (t: Tool | undefined) => void;
  onLayer: (l: Layer) => void;
}) {
  return (
    <div className="tools">
      <fieldset className="pair" aria-label="ماذا تسجّل" data-tour="layer">
        {(['existing', 'planned'] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={layer === l}
            data-planned={l === 'planned'}
            onClick={() => {
              onLayer(l);
            }}
          >
            {l === 'existing' ? 'موجود في الفم' : 'علاج مخطط له'}
          </button>
        ))}
      </fieldset>
      <fieldset className="tool-row" aria-label="الأدوات" data-tour="tools">
        {TOOLS.map((t) => (
          <button
            key={t}
            type="button"
            className="tool"
            aria-pressed={tool === t}
            disabled={onlyFound(t) && layer === 'planned'}
            onClick={() => {
              onTool(tool === t ? undefined : t);
            }}
          >
            {t === 'bridge' ? (
              <BridgeSample layer={layer} />
            ) : (
              <Sample tool={t} layer={onlyFound(t) ? 'existing' : layer} />
            )}
            <span>{toolName(t, onlyFound(t) ? 'existing' : layer)}</span>
          </button>
        ))}
      </fieldset>
    </div>
  );
}
