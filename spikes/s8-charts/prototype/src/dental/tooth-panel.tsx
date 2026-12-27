// What is recorded on the chosen teeth, and the presses that record it: tooth first, then the item.
import { Button, SegmentedControl, ToggleChip } from '@shifa/ui';
import type { ReactNode } from 'react';
import { SURFACES, type Surface, toothArt } from '../art/tooth.ts';
import { ITEM_NAME, plannedName, surfaceName, toothName } from '../words.ts';
import { BridgeMaker } from './bridge-maker.tsx';
import {
  addBridge,
  bridgesAt,
  type Chart,
  clearTooth,
  entries,
  has,
  isGone,
  type Layer,
  record,
  removeBridge,
  type SurfaceItem,
  spanOf,
  swapMilk,
  toggleSurfaces,
  toggleWhole,
  type UnitRole,
  type Whole,
  whyNot,
} from './model.ts';
import { CheekView, TopView, type View } from './tooth-view.tsx';

const WHOLE: Readonly<Record<Layer, readonly Whole[]>> = {
  existing: ['crown', 'rootCanal', 'implant', 'extracted', 'missing'],
  planned: ['crown', 'rootCanal', 'extracted', 'implant'],
};

function Group({
  title,
  note,
  children,
}: {
  title: string;
  note?: string | undefined;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-label font-semibold">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
      {note ? <p className="text-caption text-text-muted">{note}</p> : null}
    </section>
  );
}

function LargeTooth({
  chart,
  n,
  view,
  surfaces,
  onSurface,
}: {
  chart: Chart;
  n: number;
  view: View;
  surfaces: ReadonlySet<Surface>;
  onSurface: (s: Surface) => void;
}) {
  const art = toothArt(n);
  const tooth = record(chart, n);
  const units = bridgesAt(chart, n).map((b) => ({ layer: b.bridge.layer, role: b.role }));
  const scale = Math.min(1.9, 190 / (2 * art.half));
  const middle = art.upper
    ? (art.rootLength - art.crownLength) / 2
    : (art.crownLength - art.rootLength) / 2;
  const bare = isGone(tooth) || (has(tooth.existing, 'implant') && !has(tooth.existing, 'crown'));
  const names = { M: art.sides.M, D: art.sides.D, B: art.sides.B, L: art.sides.L };
  return (
    <svg
      viewBox="0 0 480 304"
      direction="ltr"
      role="group"
      aria-label={`السن ${String(n)} مكبّرًا`}
      className="block h-auto w-full"
    >
      <g transform={`translate(66 ${String(152 + middle)})`}>
        <CheekView art={art} tooth={tooth} units={units} view={view} />
      </g>
      <g transform={`translate(306 152) scale(${String(scale)})`}>
        <TopView
          art={art}
          tooth={tooth}
          units={units}
          view={view}
          chosen={surfaces}
          onPick={onSurface}
          label={(s) => surfaceName(n, s)}
        />
      </g>
      {bare
        ? null
        : (Object.keys(names) as (keyof typeof names)[]).map((s) => {
            const [x, y] = names[s];
            const across = Math.abs(x) > Math.abs(y);
            const at = across ? (x > 0 ? 10 : -10) : y > 0 ? 24 : -12;
            return (
              <text
                key={s}
                x={306 + x * scale + (across ? at : 0)}
                y={152 + y * scale + (across ? 6 : at)}
                textAnchor={across ? (x > 0 ? 'start' : 'end') : 'middle'}
                fontSize="18"
                fill="var(--shifa-color-text-muted)"
              >
                {surfaceName(n, s)}
              </text>
            );
          })}
    </svg>
  );
}

export function ToothPanel({
  chart,
  chosen,
  layer,
  view,
  surfaces,
  roles,
  onLayer,
  onSurface,
  onRole,
  onChange,
}: {
  chart: Chart;
  chosen: readonly number[];
  layer: Layer;
  view: View;
  surfaces: ReadonlySet<Surface>;
  roles: Readonly<Record<number, UnitRole>>;
  onLayer: (layer: Layer) => void;
  onSurface: (s: Surface) => void;
  onRole: (n: number, role: UnitRole) => void;
  onChange: (next: Chart) => void;
}) {
  const [n] = chosen;
  if (n === undefined) {
    return (
      <div className="flex flex-col gap-2 p-2">
        <h2 className="text-title-sm font-semibold">اختر سنًّا</h2>
        <p className="text-body text-text-muted">
          اضغط سنًّا في المخطط، أو اكتب رقمه مثل 46. لاختيار عدة أسنان اسحب فوقها، أو اضغطها مع زر
          Ctrl.
        </p>
      </div>
    );
  }
  const one = chosen.length === 1;
  const tooth = record(chart, n);
  const each = (change: (c: Chart, tooth: number) => Chart) => {
    onChange(chosen.reduce(change, chart));
  };
  const on = (item: Whole) => chosen.every((c) => has(record(chart, c)[layer], item));
  const surfaceOn = (item: SurfaceItem) =>
    surfaces.size > 0 && [...surfaces].every((s) => tooth[layer].surfaces[s]?.includes(item));
  const blocked = (item: Whole | SurfaceItem) => {
    const n = chosen.find((c) => whyNot(chart, c, layer, item) !== undefined);
    if (n === undefined) return undefined;
    const why = whyNot(chart, n, layer, item);
    return one ? why : `السن ${String(n)}: ${why ?? ''}`;
  };
  const items: SurfaceItem[] = layer === 'existing' ? ['caries', 'filling'] : ['filling'];
  const surfaceNo = blocked('filling');
  const reasons = [
    ...new Set(
      WHOLE[layer].flatMap((i) => {
        const why = blocked(i);
        return why && (!one || why !== surfaceNo)
          ? [`${layer === 'planned' ? plannedName(i) : ITEM_NAME[i]}: ${why}`]
          : [];
      }),
    ),
  ];
  const lines = one ? entries(tooth) : [];
  const bridges = one ? bridgesAt(chart, n) : [];

  return (
    <div className="tooth-panel">
      <div aria-live="polite" className="tooth-panel-side">
        <h2 className="text-title-sm font-semibold">
          {one ? `السن ${String(n)}` : `${String(chosen.length)} أسنان: ${chosen.join('، ')}`}
        </h2>
        <p className="text-label text-text-muted">
          {one ? toothName(n) : 'ما تسجّله يُسجَّل على الأسنان المختارة كلها'}
        </p>
      </div>
      {one ? (
        <div className="tooth-panel-side">
          <LargeTooth chart={chart} n={n} view={view} surfaces={surfaces} onSurface={onSurface} />
        </div>
      ) : null}
      <div className="tooth-panel-tools flex flex-col gap-4">
        <SegmentedControl
          aria-label="ماذا تسجّل"
          items={[
            { value: 'existing', label: 'الموجود في الفم' },
            { value: 'planned', label: 'العلاج المخطط له' },
          ]}
          value={layer}
          onValueChange={(v) => {
            onLayer(v as Layer);
          }}
        />
        {layer === 'planned' ? (
          <p className="chart-planned-note text-label font-semibold">
            <span>ما تسجّله الآن خطة علاج، وليس موجودًا في الفم</span>
          </p>
        ) : null}
        {one ? (
          <>
            <Group title="السطح" note={surfaceNo}>
              {SURFACES.map((s) => (
                <ToggleChip
                  key={s}
                  pressed={surfaces.has(s)}
                  disabled={surfaceNo !== undefined}
                  onClick={() => {
                    onSurface(s);
                  }}
                >
                  {surfaceName(n, s)}
                </ToggleChip>
              ))}
            </Group>
            {surfaceNo ? null : (
              <Group
                title="على السطح المختار"
                note={surfaces.size === 0 ? 'اختر سطحًا أو أكثر من الرسم' : undefined}
              >
                {items.map((item) => (
                  <ToggleChip
                    key={item}
                    pressed={surfaceOn(item)}
                    disabled={surfaces.size === 0}
                    onClick={() => {
                      onChange(toggleSurfaces(chart, n, layer, [...surfaces], item));
                    }}
                  >
                    {ITEM_NAME[item]}
                  </ToggleChip>
                ))}
              </Group>
            )}
          </>
        ) : null}
        <Group title={one ? 'على السن كله' : 'على كل سن'} note={reasons.join('. ')}>
          {WHOLE[layer].map((item) => (
            <ToggleChip
              key={item}
              pressed={on(item)}
              disabled={blocked(item) !== undefined}
              onClick={() => {
                const all = on(item);
                each((c, t) =>
                  has(record(c, t)[layer], item) === all ? toggleWhole(c, t, layer, item) : c,
                );
              }}
            >
              {layer === 'planned' ? plannedName(item) : ITEM_NAME[item]}
            </ToggleChip>
          ))}
        </Group>
        {chosen.length > 1 ? (
          <BridgeMaker
            chart={chart}
            span={spanOf(chart, chosen)}
            layer={layer}
            roles={roles}
            onRole={onRole}
            onAdd={(units) => {
              onChange(addBridge(chart, layer, units));
            }}
          />
        ) : null}
      </div>
      {one && lines.length + bridges.length > 0 ? (
        <section className="tooth-panel-side flex flex-col gap-1">
          <h3 className="text-label font-semibold">المسجّل على هذا السن</h3>
          <ul className="flex flex-col divide-y divide-border-default">
            {lines.map((e) => (
              <li key={e.key} className="flex items-center justify-between gap-2 py-1">
                <span className="text-body">
                  {e.layer === 'planned' ? plannedName(e.item) : ITEM_NAME[e.item]}
                  {e.surfaces.length > 0
                    ? `: ${e.surfaces.map((s) => surfaceName(n, s)).join('، ')}`
                    : ''}
                  {e.layer === 'planned' ? (
                    <span className="text-text-muted"> (مخطط له)</span>
                  ) : null}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`حذف ${ITEM_NAME[e.item]}`}
                  onClick={() => {
                    onChange(
                      e.surfaces.length > 0
                        ? toggleSurfaces(chart, n, e.layer, e.surfaces, e.item as SurfaceItem)
                        : toggleWhole(chart, n, e.layer, e.item as Whole),
                    );
                  }}
                >
                  حذف
                </Button>
              </li>
            ))}
            {bridges.map(({ bridge, role }) => (
              <li key={bridge.id} className="flex items-center justify-between gap-2 py-1">
                <span className="text-body">
                  {`${role === 'pontic' ? 'دمية' : 'دعامة'} في جسر ${bridge.units.map((u) => u.n).join('، ')}`}
                  {bridge.layer === 'planned' ? (
                    <span className="text-text-muted"> (مخطط له)</span>
                  ) : null}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="حذف الجسر كله"
                  onClick={() => {
                    onChange(removeBridge(chart, bridge.id));
                  }}
                >
                  حذف الجسر
                </Button>
              </li>
            ))}
          </ul>
          {lines.length > 1 ? (
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => {
                onChange(clearTooth(chart, n));
              }}
            >
              مسح كل ما على السن
            </Button>
          ) : null}
        </section>
      ) : null}
      {one && chart.dentition === 'mixed' && (n > 50 || (n % 10 <= 5 && n < 50)) ? (
        <Button
          size="sm"
          className="tooth-panel-side justify-self-start"
          onClick={() => {
            onChange(swapMilk(chart, n));
          }}
        >
          {n > 50 ? `بزغ الدائم ${String(n - 40)} مكانه` : `ما زال اللبني ${String(n + 40)} مكانه`}
        </Button>
      ) : null}
    </div>
  );
}
