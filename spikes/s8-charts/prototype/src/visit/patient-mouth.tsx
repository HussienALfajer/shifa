// «مخطط أسناني» as the patient sees it on the phone: the solid mouth, still (OD-335), and under it everything in words.
// The clinic's preview before sending is the same piece.
import { useState } from 'react';
import { drawn } from './drawn.ts';
import type { Mouth } from './mouth.ts';
import { StillMouth } from './still-mouth.tsx';
import {
  KIND,
  type Kind,
  type Listener,
  type PatientTooth,
  patientTeeth,
  patientWide,
} from './tell.ts';

const SIDES = {
  self: ['يمينك', 'يسارك'],
  son: ['يمين ابنك', 'يسار ابنك'],
  daughter: ['يمين ابنتك', 'يسار ابنتك'],
} as const;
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
              <b>
                {t.place} <small>{`السن ${String(t.n)}`}</small>
              </b>
              {[...t.has, ...t.found].map((w) => (
                <span key={w} data-kind={t.found.includes(w) ? t.kind.found : t.kind.has}>
                  {w}
                </span>
              ))}
              {t.plan.length > 0 ? (
                <span data-kind={t.kind.plan}>{`مخطط له: ${t.plan.join('، ')}`}</span>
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
  const wide = patientWide(mouth);
  const dots = new Map<number, string>(
    teeth.flatMap((t) => {
      const dot = t.dot ?? (t.has.length > 0 && t.kind.has === 'has' ? 'has' : undefined);
      return dot ? [[t.n, dot] as const] : [];
    }),
  );
  const there = new Set<Kind>([
    ...teeth.flatMap((t) => [
      ...(t.found.length > 0 ? [t.kind.found] : []),
      ...(t.has.length > 0 ? [t.kind.has] : []),
      ...(t.plan.length > 0 ? [t.kind.plan] : []),
    ]),
    ...wide.map((w) => w.kind),
  ]);
  const told = teeth.find((t) => t.n === chosen);
  return (
    <div className="pa-mouth">
      <div className="pa-told" aria-live="polite">
        {chosen === undefined ? (
          <p>اضغط أي سن لتعرف ما فيه وما هو مخطط له.</p>
        ) : told ? (
          <>
            <h3>
              {told.place} <small>{`السن ${String(told.n)}`}</small>
            </h3>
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
        <StillMouth chart={chart} chosen={chosen} dots={dots} onTooth={pick} />
        <ul className="pa-key" aria-label="معنى الألوان">
          {(Object.keys(KIND) as Kind[])
            .filter((k) => there.has(k))
            .map((k) => (
              <li key={k} data-kind={k}>
                {KIND[k]}
              </li>
            ))}
        </ul>
      </div>
      {teeth.length + wide.length === 0 ? (
        <p className="pa-quiet">لا شيء مسجّل على الأسنان.</p>
      ) : null}
      <Rows title="يحتاج متابعة أو علاجًا" teeth={needs} chosen={chosen} onTooth={pick} />
      {wide.length > 0 ? (
        <section>
          <h3>الفم كله</h3>
          <ul>
            {wide.map((w) => (
              <li key={w.text} className="pa-wide">
                <span data-kind={w.kind}>{w.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {needs.length === 0 && teeth.length > 0 && !wide.some((w) => w.kind === 'plan') ? (
        <p className="pa-quiet">لا علاج مخطط له الآن.</p>
      ) : null}
      <Rows title="ما في الفم من قبل" teeth={rest} chosen={chosen} onTooth={pick} />
    </div>
  );
}
