// The chosen tooth: enlarged, its surfaces, and what is recorded on it.
import type { Ref } from 'react';
import type { Surface } from '../art/tooth.ts';
import {
  type Bridge,
  bridgesAt,
  type Chart,
  type Entry,
  entries,
  isGone,
  record,
} from '../dental/model.ts';
import { ITEM_NAME, plainSurface, plannedName, surfaceName, toothName } from '../words.ts';

const toneOf = (e: Entry): string => {
  if (e.layer === 'planned') return e.item === 'extracted' ? 'out' : 'planned';
  return { filling: 'fill', rootCanal: 'canal' }[e.item as string] ?? e.item;
};
export function CardHead({ n }: { n: number }) {
  return (
    <header>
      <b dir="ltr">{n}</b>
      <h2>{toothName(n)}</h2>
    </header>
  );
}

export function ToothCard({
  chart,
  n,
  surface,
  lens,
  onPick,
  onRemove,
  onRemoveBridge,
  onClear,
  onSwap,
}: {
  chart: Chart;
  n: number | undefined;
  surface: Surface | undefined;
  lens: Ref<HTMLCanvasElement>;
  onPick: (s: Surface) => void;
  onRemove: (e: Entry) => void;
  onRemoveBridge: (b: Bridge) => void;
  onClear: () => void;
  onSwap: () => void;
}) {
  if (n === undefined) {
    return (
      <div className="card tooth-card" data-tour="card">
        <p className="quiet">اضغط أي سن على الرسم لتراه هنا مكبّرًا مع ما سُجّل عليه.</p>
      </div>
    );
  }
  const t = record(chart, n);
  const units = bridgesAt(chart, n);
  const list = entries(t);
  const milk = n > 50;
  return (
    <div className="card tooth-card" data-tour="card">
      <CardHead n={n} />
      <canvas ref={lens} className="lens" aria-hidden="true" />
      {isGone(t) ? null : (
        <fieldset className="chips" aria-label={`سطوح السن ${String(n)}`}>
          {(['O', 'B', 'L', 'M', 'D'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={surface === s}
              onClick={() => {
                onPick(s);
              }}
            >
              {surfaceName(n, s)}
              <small>{plainSurface(n, s)}</small>
            </button>
          ))}
        </fieldset>
      )}
      <ul aria-label="المسجّل على هذا السن">
        {units.map(({ bridge, role }) => (
          <li key={bridge.id} data-tone={bridge.layer === 'planned' ? 'planned' : 'crown'}>
            <span>
              {role === 'pontic' ? 'دمية في جسر' : 'دعامة جسر'}
              {bridge.layer === 'planned' ? '، مخطط له' : ''}
              <small dir="ltr">{bridge.units.map((u) => u.n).join(' – ')}</small>
            </span>
            <button
              type="button"
              aria-label="حذف الجسر كله"
              onClick={() => {
                onRemoveBridge(bridge);
              }}
            >
              ×
            </button>
          </li>
        ))}
        {list.map((e) => (
          <li key={e.key} data-tone={toneOf(e)}>
            <span>
              {e.layer === 'planned' ? `${plannedName(e.item)}، مخطط له` : ITEM_NAME[e.item]}
              {e.surfaces.length > 0 ? (
                <small>{e.surfaces.map((s) => surfaceName(n, s)).join('، ')}</small>
              ) : null}
            </span>
            <button
              type="button"
              aria-label={`حذف ${ITEM_NAME[e.item]}`}
              onClick={() => {
                onRemove(e);
              }}
            >
              ×
            </button>
          </li>
        ))}
        {list.length + units.length === 0 ? (
          <li className="quiet">لا شيء مسجّل على هذا السن</li>
        ) : null}
      </ul>
      {list.length > 1 ? (
        <button type="button" className="pill" onClick={onClear}>
          مسح كل ما على السن
        </button>
      ) : null}
      {chart.dentition === 'mixed' && (milk || n % 10 <= 5) ? (
        <button type="button" className="pill" onClick={onSwap}>
          {milk ? `بزغ الدائم ${String(n - 40)} مكانه` : `ما زال اللبني ${String(n + 40)} مكانه`}
        </button>
      ) : null}
    </div>
  );
}
