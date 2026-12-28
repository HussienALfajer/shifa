// «مخطط أسناني» as the patient sees it on the phone: a flat drawing and under it everything in words.
// The clinic's preview before sending is the same piece.
import { useState } from 'react';
import { toothArt } from '../art/tooth.ts';
import { bridgesAt, type Chart, record } from '../dental/model.ts';
import { TopView } from '../dental/tooth-view.tsx';
import { archOf } from './arch.ts';
import { drawn } from './drawn.ts';
import type { Mouth } from './mouth.ts';
import { type Listener, type PatientTooth, patientTeeth } from './tell.ts';

const SIDES = {
  self: ['يمينك', 'يسارك'],
  son: ['يمين ابنك', 'يسار ابنك'],
  daughter: ['يمين ابنتك', 'يسار ابنتك'],
} as const;
const ROOM = 62;

function Arch({
  chart,
  upper,
  chosen,
  onTooth,
}: {
  chart: Chart;
  upper: boolean;
  chosen: number | undefined;
  onTooth: (n: number) => void;
}) {
  const { teeth, w, h } = archOf(chart, upper);
  const top = upper ? -h - ROOM : -ROOM;
  return (
    <svg
      viewBox={`${String(-w / 2 - ROOM)} ${String(top)} ${String(w + ROOM * 2)} ${String(h + ROOM * 2)}`}
      aria-hidden="true"
    >
      {teeth.map(({ n, x, y, turn }) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: every tooth is a button of the list below
        // biome-ignore lint/a11y/useKeyWithClickEvents: every tooth is a button of the list below
        <g
          key={n}
          data-tooth={n}
          transform={`translate(${String(x)} ${String(y)}) rotate(${String(turn)})`}
          onClick={() => {
            onTooth(n);
          }}
        >
          <circle
            r="56"
            fill={chosen === n ? 'var(--pa-ring)' : 'transparent'}
            className="pa-ring"
          />
          <TopView
            art={toothArt(n)}
            tooth={record(chart, n)}
            units={bridgesAt(chart, n).map((b) => ({ layer: b.bridge.layer, role: b.role }))}
          />
        </g>
      ))}
    </svg>
  );
}

function Rows({
  title,
  teeth,
  chosen,
  onTooth,
}: {
  title: string;
  teeth: readonly PatientTooth[];
  chosen: number | undefined;
  onTooth: (n: number) => void;
}) {
  if (teeth.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul>
        {teeth.map((t) => (
          <li key={t.n}>
            <button
              type="button"
              aria-expanded={chosen === t.n}
              onClick={() => {
                onTooth(t.n);
              }}
            >
              <b>{t.place}</b>
              {[...t.has, ...t.found].map((w) => (
                <span key={w} data-kind={t.found.includes(w) ? 'found' : 'has'}>
                  {w}
                </span>
              ))}
              {t.plan.length > 0 ? (
                <span data-kind="plan">{`مخطط له: ${t.plan.join('، ')}`}</span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PatientMouth({ mouth, to }: { mouth: Mouth; to: Listener }) {
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const teeth = patientTeeth(mouth, to);
  const chart = drawn(mouth);
  const needs = teeth.filter((t) => t.found.length + t.plan.length > 0);
  const rest = teeth.filter((t) => t.found.length + t.plan.length === 0);
  const pick = (n: number) => {
    setChosen(chosen === n ? undefined : n);
  };
  const told = teeth.find((t) => t.n === chosen);
  return (
    <div className="pa-mouth">
      <div className="pa-told" aria-live="polite">
        {chosen === undefined ? (
          <p>اضغط أي سن لتعرف ما فيه وما هو مخطط له.</p>
        ) : told ? (
          <>
            <h3>{told.place}</h3>
            <p>{told.words}</p>
          </>
        ) : (
          <p>لا شيء مسجّل على هذا السن.</p>
        )}
      </div>
      <div className="pa-sheet">
        <p dir="ltr">
          <span>{SIDES[to][0]}</span>
          <span>{SIDES[to][1]}</span>
        </p>
        <Arch chart={chart} upper chosen={chosen} onTooth={pick} />
        <Arch chart={chart} upper={false} chosen={chosen} onTooth={pick} />
        <ul className="pa-key" aria-label="معنى الألوان">
          <li data-kind="found">يحتاج علاجًا</li>
          <li data-kind="has">عولج</li>
          <li data-kind="plan">مخطط له</li>
        </ul>
      </div>
      {teeth.length === 0 ? <p className="pa-quiet">لا شيء مسجّل على الأسنان.</p> : null}
      <Rows title="يحتاج متابعة أو علاجًا" teeth={needs} chosen={chosen} onTooth={pick} />
      {needs.length === 0 && teeth.length > 0 ? (
        <p className="pa-quiet">لا علاج مخطط له الآن.</p>
      ) : null}
      <Rows title="ما في الفم من قبل" teeth={rest} chosen={chosen} onTooth={pick} />
    </div>
  );
}
