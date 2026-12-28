// The chosen tooth: enlarged, its surfaces, and what is recorded on it.
import type { ReactNode, Ref } from 'react';
import { type Surface, toothArt } from '../art/tooth.ts';
import {
  type Bridge,
  bridgesAt,
  type Chart,
  type Entry,
  entries,
  isGone,
  record,
  sharesPlace,
  type ToothRecord,
} from '../dental/model.ts';
import { ITEM_NAME, plainSurface, plannedName, surfaceName, toothName } from '../words.ts';

const toneOf = (e: Entry): string => {
  if (e.layer === 'planned') return e.item === 'extracted' ? 'out' : 'planned';
  return { filling: 'fill', rootCanal: 'canal' }[e.item as string] ?? e.item;
};
const SHOWN: readonly Surface[] = ['O', 'B', 'L', 'M', 'D'];
/** The three surfaces dentists name in one breath. */
const MOD: readonly Surface[] = ['M', 'O', 'D'];
/** What one surface already holds, as the signs shown on its button. */
function heldOn(t: ToothRecord, s: Surface): { tone: string; words: string }[] {
  return entries(t)
    .filter((e) => e.surfaces.includes(s))
    .map((e) => ({
      tone: toneOf(e),
      words: e.layer === 'planned' ? `${plannedName(e.item)} مخطط له` : ITEM_NAME[e.item],
    }));
}

export function CardHead({ n, children }: { n: number; children?: ReactNode }) {
  return (
    <header>
      <b dir="ltr">{n}</b>
      <h2>{toothName(n)}</h2>
      {children}
    </header>
  );
}

/** The chosen tooth enlarged, and the surfaces the next record goes on. */
export function ToothCard({
  chart,
  n,
  surfaces,
  lens,
  picture,
  onPick,
  onPickAll,
  onExplain,
}: {
  chart: Chart;
  n: number | undefined;
  surfaces: readonly Surface[];
  lens: Ref<HTMLCanvasElement>;
  /** In place of the solid tooth, on a device that draws the mouth flat. */
  picture?: ReactNode;
  onPick: (s: Surface) => void;
  onPickAll: (all: readonly Surface[]) => void;
  /** Undefined when there is nothing to tell the patient about it; null where nobody explains. */
  onExplain: (() => void) | undefined | null;
}) {
  if (n === undefined) {
    return (
      <div className="card tooth-card" data-tour="card">
        <p className="quiet">اضغط أي سن على الرسم، أو اكتب رقمه. يظهر هنا مكبّرًا مع جهاته.</p>
      </div>
    );
  }
  const t = record(chart, n);
  const gone = isGone(t);
  const all = MOD.every((s) => surfaces.includes(s));
  return (
    <div className="card tooth-card" data-tour="card">
      <CardHead n={n}>
        {onExplain ? (
          <button type="button" className="pill tell" onClick={onExplain}>
            اشرح هذا السن
          </button>
        ) : entries(t).length > 0 && onExplain !== null ? (
          <small className="tell-none">لا مشكلة تُشرح هنا</small>
        ) : null}
      </CardHead>
      <div className="near">
        {picture ?? <canvas ref={lens} className="lens" aria-hidden="true" />}
        {gone ? (
          <p className="quiet">لا سن هنا، فلا جهات تُختار.</p>
        ) : (
          <fieldset className="chips" aria-label={`جهات السن ${String(n)}`}>
            {SHOWN.map((s) => {
              const held = heldOn(t, s);
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={surfaces.includes(s)}
                  aria-label={[
                    surfaceName(n, s),
                    plainSurface(n, s),
                    ...held.map((h) => h.words),
                  ].join('، ')}
                  onClick={() => {
                    onPick(s);
                  }}
                >
                  {surfaceName(n, s)}
                  <small>{plainSurface(n, s)}</small>
                  <span className="held">
                    {held.map((h) => (
                      <i key={h.words} data-tone={h.tone} />
                    ))}
                  </span>
                </button>
              );
            })}
            {toothArt(n).kind === 'anterior' ? null : (
              <button
                type="button"
                className="mod"
                aria-pressed={all}
                aria-label="الإنسي والإطباقي والوحشي معًا"
                onClick={() => {
                  const others = surfaces.filter((s) => !MOD.includes(s));
                  onPickAll(all ? others : [...others, ...MOD]);
                }}
              >
                MOD
                <small>الثلاث معًا</small>
              </button>
            )}
          </fieldset>
        )}
      </div>
    </div>
  );
}

/** What is recorded on the chosen tooth; the only place where a record is taken away. */
export function Recorded({
  chart,
  n,
  onRemove,
  onRemoveBridge,
  onClear,
  onSwap,
}: {
  chart: Chart;
  n: number;
  onRemove: (e: Entry, only?: Surface) => void;
  onRemoveBridge: (b: Bridge) => void;
  onClear: () => void;
  onSwap: () => void;
}) {
  const units = bridgesAt(chart, n);
  const list = entries(record(chart, n));
  const milk = n > 50;
  const other = sharesPlace(n);
  /** The history of the tooth that stood here before. */
  const kept = chart.dentition === 'mixed' ? entries(record(chart, other)) : [];
  return (
    <div className="card recorded">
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
              {e.surfaces.length === 1 ? (
                <small>{e.surfaces.map((s) => surfaceName(n, s))}</small>
              ) : null}
              {e.surfaces.length > 1 ? (
                <span className="parts">
                  {e.surfaces.map((s) => (
                    <span key={s}>
                      {surfaceName(n, s)}
                      <button
                        type="button"
                        aria-label={`حذف ${ITEM_NAME[e.item]} من ${surfaceName(n, s)} فقط`}
                        onClick={() => {
                          onRemove(e, s);
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </span>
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
      {kept.length > 0 ? (
        <p className="quiet">
          {`محفوظ من السن ${milk ? 'الدائم' : 'اللبني'} ${String(other)}: ${kept
            .map((e) => {
              const what =
                e.layer === 'planned' ? `${plannedName(e.item)} مخطط له` : ITEM_NAME[e.item];
              const on = e.surfaces.map((s) => surfaceName(other, s)).join('، ');
              return on === '' ? what : `${what} (${on})`;
            })
            .join('، ')}.`}
        </p>
      ) : null}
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
