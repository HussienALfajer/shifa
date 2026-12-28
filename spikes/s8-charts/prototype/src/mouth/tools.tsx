// What can be recorded on teeth; each tool is shown by what it leaves on a tooth.
import { useMemo } from 'react';
import { type Surface, toothArt } from '../art/tooth.ts';
import {
  type Entry,
  emptyChart,
  type Layer,
  record,
  type SurfaceItem,
  toggleSurfaces,
  toggleWhole,
  type Whole,
} from '../dental/model.ts';
import { CheekView } from '../dental/tooth-view.tsx';
import { ITEM_NAME, plannedName, surfaceName } from '../words.ts';

export type Item = SurfaceItem | Whole;
export type Tool = Item | 'bridge';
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

export const ToolPicture = ({ tool, layer }: { tool: Tool; layer: Layer }) =>
  tool === 'bridge' ? <BridgeSample layer={layer} /> : <Sample tool={tool} layer={layer} />;

export function Layers({ layer, onLayer }: { layer: Layer; onLayer: (l: Layer) => void }) {
  return (
    <fieldset className="pair layers" aria-label="ماذا تسجّل" data-tour="layer">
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
  );
}

export function Tools({
  tool,
  layer,
  onTool,
}: {
  /** Taken, but not recorded yet. */
  tool: Tool | undefined;
  layer: Layer;
  onTool: (t: Tool) => void;
}) {
  return (
    <fieldset
      className="tool-row"
      aria-label={layer === 'planned' ? 'ماذا يحتاج السن؟' : 'ماذا يوجد في السن؟'}
      data-tour="tools"
    >
      {TOOLS.map((t) => (
        <button
          key={t}
          type="button"
          className="tool"
          aria-pressed={tool === t}
          disabled={onlyFound(t) && layer === 'planned'}
          onClick={() => {
            onTool(t);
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
  );
}

/** What was asked for and still waits: for a surface, or for a yes when it takes records away. */
export function Ask({
  item,
  layer,
  n,
  surfaces,
  no,
  aside,
  onConfirm,
  onCancel,
}: {
  item: Item;
  layer: Layer;
  n: number | undefined;
  surfaces: readonly Surface[];
  /** Why it cannot be recorded on this tooth. */
  no: string | undefined;
  aside: readonly Entry[];
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const name = toolName(item, layer);
  const plan = layer === 'planned' ? ' (مخطط له)' : '';
  const open = onSurface(item) && surfaces.length === 0;
  const lost = aside
    .map((e) => (e.layer === 'planned' ? `${plannedName(e.item)} مخطط له` : ITEM_NAME[e.item]))
    .join('، ');
  const on =
    onSurface(item) && n ? ` على ${surfaces.map((s) => surfaceName(n, s)).join('، ')}` : '';
  return (
    <section className="ask" data-loses={aside.length > 0} aria-live="polite">
      <p>
        {n === undefined
          ? `${name}${plan}: اضغط السن على الرسم.`
          : (no ??
            (open
              ? `${name}${plan}: اختر جهة أو أكثر من السن ${String(n)}.`
              : aside.length > 0
                ? `تسجيل «${name}» على السن ${String(n)} يزيل ما عليه: ${lost}.`
                : `${name}${plan} للسن ${String(n)}${on}.`))}
      </p>
      <div className="acts">
        {n === undefined || no ? null : (
          <button type="button" className="pill go" disabled={open} onClick={onConfirm}>
            {`سجّل ${name}`}
          </button>
        )}
        <button type="button" className="pill" onClick={onCancel}>
          إلغاء
        </button>
      </div>
    </section>
  );
}
