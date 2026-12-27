// One arch, or a quarter of the mouth: six numbers for each tooth around its drawing.
import { isUpper, toothArt } from '../art/tooth.ts';
import { type Chart, has, isGone, record } from '../dental/model.ts';
import { CheekView } from '../dental/tooth-view.tsx';
import {
  attachmentLoss,
  DEEP,
  type Exam,
  type Field,
  keyOf,
  REAL_CHANGE,
  type Side,
  type SiteKey,
  sameSite,
  sitesOf,
  VERY_DEEP,
} from './model.ts';
import { place } from './words.ts';

/** One tooth's column is 90 units wide: three sites of 30. */
const WIDE = 90;
const SCALE = 0.72;

function tone(depth: number | undefined): string {
  if (depth === undefined || depth < DEEP) return '';
  return depth >= VERY_DEEP
    ? 'bg-status-danger-solid text-status-danger-on-solid font-semibold'
    : 'bg-status-warning-bg text-status-warning-fg font-semibold';
}

/** The gum's edge and the pocket's floor, drawn over the teeth. */
function Lines({
  teeth,
  exam,
  out,
}: {
  teeth: readonly number[];
  exam: Exam;
  out: (n: number) => boolean;
}) {
  const upper = isUpper(teeth[0] ?? 11);
  const towardsRoot = upper ? -10 * SCALE : 10 * SCALE;
  return teeth.map((n, i) => {
    if (out(n)) return null;
    const points = sitesOf(n).flatMap((site, k) => {
      const v = exam[keyOf({ n, side: 'buccal', site })];
      if (v?.depth === undefined) return [];
      const x = i * WIDE + 15 + k * 30;
      const gum = (v.margin ?? 0) * towardsRoot;
      return [{ x, gum, floor: gum + v.depth * towardsRoot, margin: v.margin }];
    });
    if (points.length < 2) return null;
    // No line for a gum that was not measured; the pocket is then drawn from the enamel's edge.
    const gumKnown = points.every((p) => p.margin !== undefined);
    const line = (key: 'gum' | 'floor') => points.map((p) => `${String(p.x)},${String(p[key])}`);
    return (
      <g key={n}>
        {gumKnown ? (
          <>
            <polygon
              points={[...line('gum'), ...line('floor').toReversed()].join(' ')}
              fill="var(--shifa-color-status-danger-solid)"
              fillOpacity=".28"
            />
            <polyline
              points={line('gum').join(' ')}
              fill="none"
              stroke="var(--shifa-color-status-danger-solid)"
              strokeWidth="3"
            />
          </>
        ) : null}
        <polyline
          points={line('floor').join(' ')}
          fill="none"
          stroke="var(--shifa-color-status-info-solid)"
          strokeWidth="3"
        />
      </g>
    );
  });
}

export function PerioGrid({
  chart,
  exam,
  before,
  teeth,
  skipped,
  at,
  field,
  waiting,
  onSite,
  onBleed,
}: {
  chart: Chart;
  exam: Exam;
  before: Exam;
  teeth: readonly number[];
  skipped: readonly number[];
  at: SiteKey | undefined;
  field: Field;
  /** What stands in the empty cell after a press that needs a second one. */
  waiting: string;
  onSite: (site: SiteKey, what: Field) => void;
  onBleed: (site: SiteKey) => void;
}) {
  const comparing = Object.keys(before).length > 0;
  const out = (n: number) => isGone(record(chart, n)) || skipped.includes(n);
  const columns = { gridTemplateColumns: `repeat(${String(teeth.length * 3)}, minmax(0, 1fr))` };
  const label = 'flex items-center justify-start text-caption text-text-muted';
  const cells = (side: Side, what: 'bleeding' | 'margin' | 'depth' | 'loss') => (
    <div className="grid" style={columns}>
      {teeth.flatMap((n) =>
        sitesOf(n).map((site, k) => {
          const s: SiteKey = { n, side, site };
          const v = exam[keyOf(s)];
          const edge = k === 2 ? 'border-e border-border-default' : '';
          if (out(n)) {
            return <span key={keyOf(s)} className={`bg-bg-surface-raised ${edge}`} />;
          }
          if (what === 'loss') {
            return (
              <span
                key={keyOf(s)}
                className={`grid h-6 place-items-center text-caption tabular-nums text-text-muted ${edge}`}
              >
                {attachmentLoss(v)}
              </span>
            );
          }
          if (what === 'bleeding') {
            return (
              <button
                key={keyOf(s)}
                type="button"
                data-site={keyOf(s)}
                tabIndex={-1}
                aria-pressed={v?.bleeding === true}
                aria-label={`نزف، ${place(s)}`}
                className={`grid h-9 place-items-center ${edge}`}
                onClick={() => {
                  onBleed(s);
                }}
              >
                <span
                  className={`size-3 rounded-full border ${v?.bleeding ? 'border-status-danger-solid bg-status-danger-solid' : 'border-border-strong'}`}
                />
              </button>
            );
          }
          const value = v?.[what];
          const old = what === 'depth' ? before[keyOf(s)]?.depth : undefined;
          const here = what === field && at !== undefined && sameSite(s, at);
          const rose = value !== undefined && old !== undefined && value - old >= REAL_CHANGE;
          return (
            <button
              key={keyOf(s)}
              type="button"
              data-site={keyOf(s)}
              data-field={what}
              tabIndex={here ? 0 : -1}
              aria-current={here ? 'true' : undefined}
              aria-label={`${what === 'depth' ? 'العمق' : 'حافة اللثة'}، ${place(s)}: ${value === undefined ? 'فارغ' : String(value)}${old === undefined ? '' : `، السابق ${String(old)}`}`}
              className={`relative flex flex-col items-center justify-center text-data tabular-nums outline-none ${what === 'depth' ? 'h-11' : 'h-9'} ${edge} ${what === 'depth' ? tone(value) : ''} ${here ? 'z-10 rounded-control ring-2 ring-border-focus ring-inset' : ''}`}
              onClick={() => {
                onSite(s, what);
              }}
            >
              <span dir="ltr">{here && waiting ? waiting : value}</span>
              {old === undefined ? null : (
                <span
                  dir="ltr"
                  className={`text-caption leading-none ${rose ? 'font-semibold' : 'font-normal'} ${tone(value) ? '' : 'text-text-muted'}`}
                >
                  {rose ? `+${String(value - old)}` : old}
                </span>
              )}
            </button>
          );
        }),
      )}
    </div>
  );
  const row = (name: string, side: Side, what: 'bleeding' | 'margin' | 'depth' | 'loss') => (
    <>
      <span className={label}>{name}</span>
      {cells(side, what)}
    </>
  );
  const upper = isUpper(teeth[0] ?? 11);
  const art = (
    <>
      <span className={label}>
        <span className="flex flex-col gap-1">
          <span className="border-s-2 border-status-danger-solid ps-1">حافة اللثة</span>
          <span className="border-s-2 border-status-info-solid ps-1">قاع الجيب</span>
          <span>الرسم للجهة الدهليزية</span>
        </span>
      </span>
      <svg
        viewBox={`0 ${String(upper ? -128 : -84)} ${String(teeth.length * WIDE)} 212`}
        direction="ltr"
        aria-hidden="true"
        className="block w-full"
      >
        {teeth.map((n, i) => (
          <g
            key={n}
            opacity={skipped.includes(n) ? 0.3 : 1}
            transform={`translate(${String(i * WIDE + WIDE / 2)} 0) scale(${String(SCALE)})`}
          >
            <CheekView art={toothArt(n)} tooth={record(chart, n)} view="existing" />
          </g>
        ))}
        <Lines teeth={teeth} exam={exam} out={out} />
      </svg>
    </>
  );

  return (
    <>
      <div dir="ltr" className="perio-grid">
        <span />
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${String(teeth.length)}, minmax(0, 1fr))` }}
        >
          {teeth.map((n) => {
            const gone = isGone(record(chart, n));
            return (
              <span
                key={n}
                className={`grid h-7 place-items-center text-label font-semibold tabular-nums ${out(n) ? 'text-text-muted' : ''} ${n === at?.n ? 'rounded-control bg-selection-default' : ''}`}
              >
                {gone
                  ? `${String(n)} ×`
                  : has(record(chart, n).existing, 'implant')
                    ? `${String(n)} ز`
                    : n}
              </span>
            );
          })}
        </div>
        {row('نزف', 'buccal', 'bleeding')}
        {row('حافة', 'buccal', 'margin')}
        {row('عمق', 'buccal', 'depth')}
        {row('CAL', 'buccal', 'loss')}
        <span className="text-caption font-semibold">دهليزي</span>
        <span className="border-t border-border-default" />
        {art}
        <span className="text-caption font-semibold">{upper ? 'حنكي' : 'لساني'}</span>
        <span className="border-t border-border-default" />
        {row('عمق', 'lingual', 'depth')}
        {row('حافة', 'lingual', 'margin')}
        {row('CAL', 'lingual', 'loss')}
        {row('نزف', 'lingual', 'bleeding')}
      </div>
      <p className="text-caption text-text-muted">
        <span dir="ltr">CAL</span> هو فقد الارتباط: العمق مع حافة اللثة. علامة × سن غير موجود، وحرف
        ز زرعة.{comparing ? ' الرقم الصغير هو عمق الفحص السابق، ومع + مقدار الزيادة.' : ''}
      </p>
    </>
  );
}
