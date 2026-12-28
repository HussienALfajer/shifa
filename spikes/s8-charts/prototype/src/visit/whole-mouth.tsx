// No tooth is chosen: the plan of the whole mouth, and what belongs to an arch and not to a tooth.
import { useState } from 'react';
import { type Dentition, withDentition } from '../dental/model.ts';
import type { Teeth } from '../mouth/use-teeth.ts';
import {
  type Area,
  addWide,
  doneWide,
  dropWide,
  type Fact,
  plansOf,
  TODAY,
  WIDE_NAME,
  type Wide,
  wideFact,
} from './mouth.ts';
import type { VisitState } from './use-visit.ts';

const AREAS: readonly Area[] = ['الفم كله', 'الفك العلوي', 'الفك السفلي'];
const QUARTERS: readonly Area[] = [
  'الربع العلوي الأيمن',
  'الربع العلوي الأيسر',
  'الربع السفلي الأيسر',
  'الربع السفلي الأيمن',
];
const ASK = {
  existing: { scaling: 'أُزيل اليوم، أين؟', denture: 'جهاز يلبسه الآن، أين؟' },
  planned: { scaling: 'مخطط له، أين؟', denture: 'جهاز مخطط له، أين؟' },
} as const;
const KINDS: readonly { value: Dentition; name: string }[] = [
  { value: 'permanent', name: 'دائمة' },
  { value: 'mixed', name: 'مختلطة' },
  { value: 'primary', name: 'لبنية' },
];
const wideStatus = (f: Fact | undefined, w: Wide) =>
  w.layer === 'planned' ? 'مخطط له' : f?.done ? `تم هنا ${f.done}` : 'موجود في الفم';
type Asked = Wide['item'] | 'kind';

export function WholeMouth({ visit, teeth }: { visit: VisitState; teeth: Teeth }) {
  const { mouth, readOnly, save, fact, me } = visit;
  const { did, layer } = teeth;
  const { chart } = mouth;
  const plans = plansOf(mouth);
  const [item, setItem] = useState<Asked | undefined>(undefined);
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
                  <small>{wideStatus(wideFact(mouth, w), w)}</small>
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
                <button
                  type="button"
                  onClick={() => {
                    teeth.choose(l.n);
                  }}
                >
                  <b dir="ltr">{l.teeth ? l.teeth.join(' – ') : l.n}</b>
                  {l.teeth ? 'جسر' : l.name}
                </button>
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
            <button
              type="button"
              className="pill"
              aria-expanded={item === 'kind'}
              onClick={() => {
                setItem(item === 'kind' ? undefined : 'kind');
              }}
            >
              {`الأسنان: ${KINDS.find((k) => k.value === chart.dentition)?.name ?? ''}`}
            </button>
          </div>
          {item === 'kind' ? (
            <fieldset className="answers" aria-label="نوع الأسنان">
              {KINDS.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  aria-pressed={chart.dentition === k.value}
                  onClick={() => {
                    const next = withDentition(chart, k.value);
                    if (!next) teeth.say('لم يتغير شيء. على أسنان ستختفي سجلات، فغيّرها سنًا سنًا.');
                    else {
                      save({ ...mouth, chart: next });
                      did(`أسنان المريض: ${k.name}`);
                    }
                    setItem(undefined);
                  }}
                >
                  {k.name}
                </button>
              ))}
              {chart.dentition === 'mixed' && !chart.sevens ? (
                <button
                  type="button"
                  onClick={() => {
                    save({ ...mouth, chart: { ...chart, sevens: true } });
                    did('بزغت الأرحاء الثانية الدائمة');
                    setItem(undefined);
                  }}
                >
                  بزغت الأرحاء الثانية
                </button>
              ) : null}
            </fieldset>
          ) : item ? (
            <fieldset className="answers" aria-label={`${WIDE_NAME[item]}: أين`}>
              <span>{ASK[layer][item === 'scaling' ? 'scaling' : 'denture']}</span>
              {(item === 'scaling' ? [...AREAS, ...QUARTERS] : AREAS.slice(1)).map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => {
                    const today = item === 'scaling' && layer === 'existing';
                    const said = today ? 'تم اليوم' : layer === 'planned' ? 'مخطط له' : 'موجود';
                    save(
                      addWide(
                        mouth,
                        { item, area, layer },
                        { ...fact(), ...(today ? { done: TODAY } : {}) },
                      ),
                    );
                    did(`سُجّل: ${WIDE_NAME[item]}، ${area} (${said})`);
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
