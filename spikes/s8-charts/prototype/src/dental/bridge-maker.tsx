// Several neighbouring teeth become a bridge: which hold it, and which it replaces.
import { type Chart, type Layer, proposeUnits, type UnitRole, whyNoBridge } from './model.ts';

const ROLES = [
  { value: 'abutment', name: 'دعامة' },
  { value: 'pontic', name: 'دمية' },
] as const;

export function BridgeMaker({
  chart,
  span,
  layer,
  roles,
  onRole,
  onAdd,
  onCancel,
}: {
  chart: Chart;
  span: readonly number[];
  layer: Layer;
  roles: Readonly<Record<number, UnitRole>>;
  onRole: (n: number, role: UnitRole) => void;
  onAdd: (units: { n: number; role: UnitRole }[]) => void;
  onCancel: () => void;
}) {
  const units = proposeUnits(chart, span, layer).map((u) => ({
    ...u,
    role: roles[u.n] ?? u.role,
  }));
  const no = whyNoBridge(chart, layer, units);
  return (
    <section className="card" aria-label="جسر جديد">
      <h2>{layer === 'planned' ? 'جسر مخطط له' : 'جسر موجود'}</h2>
      <p className="quiet">الدعامة سن أو زرعة تحمل الجسر، والدمية سن صناعي مكان المفقود.</p>
      <ul>
        {units.map((u) => (
          <li key={u.n}>
            <b className="unit">{u.n}</b>
            <fieldset className="pair" aria-label={`دور السن ${String(u.n)} في الجسر`}>
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={u.role === r.value}
                  onClick={() => {
                    onRole(u.n, r.value);
                  }}
                >
                  {r.name}
                </button>
              ))}
            </fieldset>
          </li>
        ))}
      </ul>
      {no ? <p className="quiet">{no}</p> : null}
      <div className="acts">
        <button
          type="button"
          className="pill go"
          disabled={no !== undefined}
          onClick={() => {
            onAdd(units);
          }}
        >
          سجّل الجسر
        </button>
        <button type="button" className="pill" onClick={onCancel}>
          إلغاء
        </button>
      </div>
    </section>
  );
}
