// Several neighbouring teeth become a bridge: which hold it, and which it replaces.
import { Button, Callout, SegmentedControl } from '@shifa/ui';
import { type Chart, type Layer, proposeUnits, type UnitRole, whyNoBridge } from './model.ts';

export function BridgeMaker({
  chart,
  span,
  layer,
  roles,
  onRole,
  onAdd,
}: {
  chart: Chart;
  span: readonly number[] | undefined;
  layer: Layer;
  roles: Readonly<Record<number, UnitRole>>;
  onRole: (n: number, role: UnitRole) => void;
  onAdd: (units: { n: number; role: UnitRole }[]) => void;
}) {
  if (!span) {
    return (
      <Callout tone="info">الجسر يحتاج أسنانًا متجاورة في فك واحد، بلا فجوة في الاختيار.</Callout>
    );
  }
  const units = proposeUnits(chart, span).map((u) => ({ ...u, role: roles[u.n] ?? u.role }));
  const no = whyNoBridge(chart, layer, units);
  return (
    <section className="flex flex-col gap-3 rounded-card border border-border-default p-3">
      <h3 className="text-label font-semibold">
        {layer === 'planned' ? 'جسر مخطط له' : 'جسر موجود'}
      </h3>
      <ul className="flex flex-col gap-2">
        {units.map((u) => (
          <li key={u.n} className="flex items-center justify-between gap-2">
            <span className="text-label font-semibold tabular-nums">{u.n}</span>
            <SegmentedControl
              aria-label={`دور السن ${String(u.n)} في الجسر`}
              items={[
                { value: 'abutment', label: 'دعامة' },
                { value: 'pontic', label: 'دمية' },
              ]}
              value={u.role}
              onValueChange={(v) => {
                onRole(u.n, v as UnitRole);
              }}
            />
          </li>
        ))}
      </ul>
      {no ? <p className="text-caption text-text-muted">{no}</p> : null}
      <Button
        variant="primary"
        disabled={no !== undefined}
        onClick={() => {
          onAdd(units);
        }}
      >
        تسجيل الجسر
      </Button>
    </section>
  );
}
