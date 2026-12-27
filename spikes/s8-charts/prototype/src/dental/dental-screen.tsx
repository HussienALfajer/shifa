import { Button, SegmentedControl, ToggleChip } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import type { Surface } from '../art/tooth.ts';
import { ArchChart } from './arch-chart.tsx';
import {
  allTeeth,
  type Chart,
  clearTooth,
  entries,
  type Layer,
  record,
  sideEffect,
  type UnitRole,
} from './model.ts';
import { ToothPanel } from './tooth-panel.tsx';
import type { View } from './tooth-view.tsx';

function Key({ fill, children }: { fill: string; children: string }) {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
        <rect width="20" height="20" rx="5" fill={fill} />
      </svg>
      {children}
    </span>
  );
}

const SAID = {
  lost: 'أُزيل مع هذا التغيير شيء كان مسجّلًا. زر «تراجع» يعيده.',
  restored: 'عاد ما كان مسجّلًا على السن من قبل.',
} as const;

export function DentalScreen({
  chart,
  canUndo,
  onChange,
  onUndo,
}: {
  chart: Chart;
  canUndo: boolean;
  onChange: (next: Chart) => void;
  onUndo: () => void;
}) {
  const [chosen, setChosen] = useState<readonly number[]>([]);
  const [surfaces, setSurfaces] = useState<ReadonlySet<Surface>>(new Set());
  const [roles, setRoles] = useState<Readonly<Record<number, UnitRole>>>({});
  const [layer, setLayer] = useState<Layer>('existing');
  const [view, setView] = useState<View>('all');
  const [many, setMany] = useState(false);
  /** After a record the next press begins a new choice, so nothing is added to the last teeth. */
  const [fresh, setFresh] = useState(false);
  const [typed, setTyped] = useState('');
  const [notice, setNotice] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (typed === '') return undefined;
    const clock = setTimeout(() => {
      setTyped('');
    }, 1500);
    return () => {
      clearTimeout(clock);
    };
  }, [typed]);

  const here = allTeeth(chart);
  const still = chosen.filter((n) => here.includes(n));
  const choose = (teeth: readonly number[]) => {
    setChosen(teeth);
    setTyped('');
    setNotice(undefined);
    setFresh(false);
    setSurfaces(new Set());
    setRoles({});
  };
  /** `wipe`: the press itself removes everything, so any record that goes is told. */
  const change = (next: Chart, wipe = false) => {
    // A milk tooth and the permanent one share a place: the choice follows the place.
    const [n] = still;
    const swapped = n !== undefined && !allTeeth(next).includes(n);
    if (swapped) choose([n > 50 ? n - 40 : n + 40]);
    if (next === chart) return;
    if (next.bridges.length > chart.bridges.length) setRoles({});
    const wiped = still.some(
      (t) => entries(record(chart, t)).length > entries(record(next, t)).length,
    );
    const effect = (wipe || swapped) && wiped ? 'lost' : sideEffect(chart, next, still);
    setNotice(effect && SAID[effect]);
    setSurfaces(new Set());
    setFresh(true);
    onChange(next);
  };

  const undo = () => {
    setNotice(undefined);
    onUndo();
  };

  const onKey = (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undo();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') choose([]);
    else if (event.key === 'Delete' && still.length > 0)
      change(still.reduce(clearTooth, chart), true);
    else if (/^\d$/.test(event.key)) {
      const digits = typed + event.key;
      if (digits.length === 1) {
        setTyped(digits);
        return;
      }
      const n = Number(digits);
      choose(here.includes(n) ? [n] : []);
      if (!here.includes(n)) setNotice(`لا سنّ برقم ${digits} في هذا الفم.`);
    } else setTyped('');
  };
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      latest.current(event);
    };
    window.addEventListener('keydown', listen);
    return () => {
      window.removeEventListener('keydown', listen);
    };
  }, []);

  return (
    <div className="chart-layout">
      <section className="flex flex-col gap-3 rounded-card border border-border-default bg-bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            aria-label="ما يظهر في المخطط"
            items={[
              { value: 'all', label: 'الكل' },
              { value: 'existing', label: 'الموجود' },
              { value: 'planned', label: 'المخطط له' },
            ]}
            value={view}
            onValueChange={(v) => {
              setView(v as View);
              if (v !== 'all') setLayer(v as Layer);
            }}
          />
          <ToggleChip
            pressed={many}
            onClick={() => {
              if (many && still.length > 1) choose([]);
              setMany(!many);
            }}
          >
            اختيار عدة أسنان
          </ToggleChip>
          <Button startIcon="rotate" disabled={!canUndo} onClick={undo} className="ms-auto">
            تراجع
          </Button>
        </div>
        <p aria-live="polite" className="chart-notice text-label">
          {typed ? (
            <strong className="font-semibold" dir="ltr">{`${typed}_`}</strong>
          ) : (
            (notice ??
            (many
              ? 'كل ضغطة تضيف سنًّا أو تزيله. بعد التسجيل تبدأ الضغطة التالية اختيارًا جديدًا.'
              : ''))
          )}
        </p>
        <ArchChart
          chart={chart}
          chosen={still}
          many={many}
          view={view}
          onChoose={(teeth) => {
            const added = teeth.filter((n) => !still.includes(n));
            choose(many && fresh && added.length > 0 ? added : teeth);
          }}
        />
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-caption text-text-muted">
          <Key fill="var(--chart-finding)">حالة تحتاج علاجًا</Key>
          <Key fill="var(--chart-existing)">موجود في الفم</Key>
          <Key fill="url(#planned)">مخطط له</Key>
          <span>ظلّ باهت: مفقود</span>
          <span>علامة ×: مقلوع</span>
        </div>
      </section>
      <section
        aria-label="السن المختار"
        className="rounded-card border border-border-default bg-bg-surface p-4"
      >
        <ToothPanel
          chart={chart}
          chosen={still}
          layer={layer}
          view={view}
          surfaces={surfaces}
          roles={roles}
          onLayer={(l) => {
            setLayer(l);
            if (view !== 'all') setView(l);
          }}
          onSurface={(s) => {
            const next = new Set(surfaces);
            if (!next.delete(s)) next.add(s);
            setSurfaces(next);
          }}
          onRole={(n, role) => {
            setRoles({ ...roles, [n]: role });
          }}
          onChange={change}
        />
      </section>
    </div>
  );
}
