// What stands around every drawing: the preview's bar, the patient's head and the clinic's menu.
import { Badge, Button, cn, Icon, type IconName, SegmentedControl, Select } from '@shifa/ui';
import { type ReactNode, useEffect, useState } from 'react';

export type Size = 'laptop' | 'tablet' | 'phone';
export interface Case {
  id: string;
  name: string;
  draw: (size: Size) => ReactNode;
}
/** `#case=offered`, or `#offered`, opens one state directly, for a picture of it. */
const named = () => {
  const hash = location.hash.slice(1);
  // A published page keeps only a plain name after the sign.
  return new URLSearchParams(hash).get('case') ?? (/^[a-z][a-z0-9-]*$/.test(hash) ? hash : null);
};

/** From one drawing to another, where a button leads to a page of its own. */
export const openCase = (id: string) => {
  location.hash = `case=${id}`;
};

export function Preview({
  groups,
  theme,
  onTheme,
}: {
  groups: readonly { id: string; name: string; cases: readonly Case[] }[];
  theme: 'light' | 'dark';
  onTheme: (t: 'light' | 'dark') => void;
}) {
  const all = groups.flatMap((g) => g.cases);
  // For whoever opens every state by a script.
  Object.assign(globalThis, { CASES: all.map((c) => c.id) });
  const [id, setId] = useState(named() ?? all[0]?.id ?? '');
  const [turn, setTurn] = useState(0);
  const real = window.innerWidth < 1000;
  const [size, setSize] = useState<Size>(() =>
    window.innerWidth < 640 ? 'phone' : real ? 'tablet' : 'laptop',
  );
  useEffect(() => {
    const moved = () => {
      const next = named();
      if (!next) return;
      setId(next);
      setTurn((t) => t + 1);
    };
    addEventListener('hashchange', moved);
    return () => {
      removeEventListener('hashchange', moved);
    };
  }, []);
  const group = groups.find((g) => g.cases.some((c) => c.id === id)) ?? groups[0];
  const found = all.find((c) => c.id === id) ?? all[0];
  if (!found || !group) return null;
  const go = (next: string) => {
    setId(next);
    setTurn(turn + 1);
    history.replaceState(null, '', `#${next}`);
  };
  const toGroup = (v: string | null) => {
    const first = groups.find((g) => g.id === v)?.cases[0];
    if (first) go(first.id);
  };
  return (
    <div className="v-demo bg-bg-app text-text-default">
      <header className="v-demo-bar" aria-label="للمعاينة فقط">
        {real || groups.length > 6 ? (
          <div className="v-demo-case">
            <Select
              label="المجموعة"
              items={groups.map((g) => ({ value: g.id, label: g.name }))}
              value={group.id}
              onValueChange={toGroup}
            />
          </div>
        ) : (
          <SegmentedControl
            aria-label="المجموعة"
            items={groups.map((g) => ({ value: g.id, label: g.name }))}
            value={group.id}
            onValueChange={toGroup}
          />
        )}
        <div className="v-demo-case">
          <Select
            label="للمعاينة فقط: اختر الحالة"
            items={group.cases.map((c) => ({ value: c.id, label: c.name }))}
            value={found.id}
            onValueChange={(v) => {
              if (v) go(v);
            }}
          />
        </div>
        {real ? null : (
          <SegmentedControl
            aria-label="الجهاز"
            items={[
              { value: 'laptop', label: 'حاسوب' },
              { value: 'tablet', label: 'لوحي' },
            ]}
            value={size}
            onValueChange={(v) => {
              setSize(v as Size);
            }}
          />
        )}
        <SegmentedControl
          aria-label="المظهر"
          items={[
            { value: 'light', label: 'فاتح' },
            { value: 'dark', label: 'داكن' },
          ]}
          value={theme}
          onValueChange={(v) => {
            onTheme(v as 'light' | 'dark');
          }}
        />
        <Button
          variant="ghost"
          onClick={() => {
            setTurn(turn + 1);
          }}
        >
          ابدأ من جديد
        </Button>
      </header>
      <div className="v-frame" data-size={real ? 'real' : size}>
        <div className="v-scroll" key={`${id}${String(turn)}`}>
          {found.draw(size)}
        </div>
      </div>
    </div>
  );
}

export function PatientHead({
  alerts = true,
  late,
  child = false,
}: {
  alerts?: boolean;
  /** An overdue installment, to who may see money. */
  late?: string;
  child?: boolean;
}) {
  return (
    <section className="v-slim border-border-default bg-bg-surface" aria-label="هوية المريض">
      <h1>{child ? 'طفل تجريبي' : 'مريض تجريبي'}</h1>
      <span className="text-caption text-text-muted">
        {child ? 'ملف 1061 · ذكر · 9 سنوات' : 'ملف 1042 · ذكر · 42 سنة'}
      </span>
      {alerts && !child ? (
        <Badge tone="danger" icon="warning">
          مضاد تخثر: وارفارين
        </Badge>
      ) : null}
      {late ? (
        <Badge tone="danger" icon="wallet-money">
          {late}
        </Badge>
      ) : null}
    </section>
  );
}

export const Crumbs = ({ way }: { way: readonly string[] }) => (
  <nav className="v-crumbs text-caption text-text-muted" aria-label="المسار">
    {way.map((w, i) => (
      <span key={w}>
        {i > 0 ? <span aria-hidden="true"> ‹ </span> : null}
        {w}
      </span>
    ))}
  </nav>
);

export function Line({
  icon,
  children,
  tone,
}: {
  icon: IconName;
  children: ReactNode;
  tone?: 'warn' | 'good';
}) {
  return (
    <p
      className={cn(
        'b2-line text-caption',
        tone === 'warn'
          ? 'text-status-warning-fg'
          : tone === 'good'
            ? 'text-status-success-fg'
            : 'text-text-muted',
      )}
    >
      <Icon name={icon} />
      <span>{children}</span>
    </p>
  );
}

/** A dialog that belongs to one press. */
export const closes = (onClose: () => void) => (open: boolean) => {
  if (!open) onClose();
};
