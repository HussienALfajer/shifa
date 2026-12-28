// No tooth is chosen: the plan of the whole mouth, and what belongs to an arch and not to a tooth.
import { useState } from 'react';
import {
  type Area,
  addWide,
  doneWide,
  dropWide,
  plansOf,
  WIDE_NAME,
  type Wide,
  wideFact,
} from './mouth.ts';
import type { VisitState } from './use-visit.ts';

const AREAS: readonly Area[] = ['الفم كله', 'الفك العلوي', 'الفك السفلي'];
export function WholeMouth({
  visit,
  did,
}: {
  visit: VisitState;
  /** Says it, so that undo can name it. */
  did: (words: string, more?: string) => void;
}) {
  const { mouth, readOnly, save, fact, me } = visit;
  const plans = plansOf(mouth);
  const [item, setItem] = useState<Wide['item'] | undefined>(undefined);
  return (
    <section className="card whole" aria-label="الفم كله">
      <header>
        <h2>الفم كله</h2>
      </header>
      {plans.length + mouth.wide.length === 0 ? (
        <p className="quiet">
          {readOnly ? 'لا خطة علاج مسجّلة.' : 'اضغط سنًا على الرسم أو اكتب رقمه لتبدأ.'}
        </p>
      ) : (
        <>
          <p className="quiet">{`الخطة: ${String(plans.length + mouth.wide.filter((w) => w.layer === 'planned').length)}`}</p>
          <ul>
            {mouth.wide.map((w) => (
              <li
                key={w.id}
                className="record"
                data-tone={w.layer === 'planned' ? 'planned' : 'fill'}
              >
                <div className="what">
                  <b>{WIDE_NAME[w.item]}</b>
                  <span>{w.area}</span>
                  <small>
                    {w.layer === 'planned' ? 'مخطط له' : `تم هنا ${wideFact(mouth, w)?.done ?? ''}`}
                  </small>
                </div>
                {readOnly ? null : (
                  <div className="does">
                    {w.layer === 'planned' ? (
                      <button
                        type="button"
                        className="pill go"
                        onClick={() => {
                          save(doneWide(mouth, w.id, me));
                          did(`تم اليوم: ${WIDE_NAME[w.item]}، ${w.area}`);
                        }}
                      >
                        تم اليوم
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="round"
                      aria-label={`حذف ${WIDE_NAME[w.item]}`}
                      onClick={() => {
                        save(dropWide(mouth, w.id));
                        did(`حُذف: ${WIDE_NAME[w.item]}، ${w.area}`);
                      }}
                    >
                      ×
                    </button>
                  </div>
                )}
              </li>
            ))}
            {plans.map((l) => (
              <li key={l.key} className="plan-line">
                <b dir="ltr">{l.teeth ? l.teeth.join(' – ') : l.n}</b>
                <span>{l.teeth ? 'جسر' : l.name}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {readOnly ? null : (
        <>
          <div className="acts">
            {(['scaling', 'partial', 'full'] as const).map((k) => (
              <button
                key={k}
                type="button"
                className="pill"
                aria-expanded={item === k}
                onClick={() => {
                  setItem(item === k ? undefined : k);
                }}
              >
                {WIDE_NAME[k]}
              </button>
            ))}
          </div>
          {item ? (
            <fieldset className="answers" aria-label={`${WIDE_NAME[item]}: أين`}>
              <span>أين؟</span>
              {AREAS.filter((a) => item === 'scaling' || a !== 'الفم كله').map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => {
                    save(addWide(mouth, { item, area, layer: 'planned' }, fact()));
                    did(`سُجّل: ${WIDE_NAME[item]}، ${area} (مخطط له)`);
                    setItem(undefined);
                  }}
                >
                  {area}
                </button>
              ))}
            </fieldset>
          ) : null}
        </>
      )}
    </section>
  );
}
