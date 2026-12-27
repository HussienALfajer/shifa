// The gum around the chosen tooth: six places, the number that is asked for now, and the keys.
import type { Ref } from 'react';
import {
  attachmentLoss,
  DEEP,
  type Exam,
  type Field,
  keyOf,
  MAX_DEPTH,
  REAL_CHANGE,
  type Side,
  type SiteKey,
  sameSite,
  sitesOf,
  VERY_DEEP,
} from '../perio/model.ts';
import type { useEntry } from '../perio/use-entry.ts';
import { place, SITE_WORD, sideWord } from '../perio/words.ts';
import { plainSurface } from '../words.ts';
import { CardHead } from './tooth-card.tsx';

export type Entering = ReturnType<typeof useEntry>;
const depthTone = (v: number | undefined) =>
  v === undefined ? undefined : v >= VERY_DEEP ? 'very' : v >= DEEP ? 'deep' : 'fine';

function Site({
  at,
  exam,
  before,
  entry,
}: {
  at: SiteKey;
  exam: Exam;
  before: Exam;
  entry: Entering;
}) {
  const v = exam[keyOf(at)];
  const { field } = entry;
  const here = entry.at !== undefined && sameSite(entry.at, at);
  const waiting = here ? (entry.tens ? '1_' : entry.minus ? '−' : '') : '';
  const old = before[keyOf(at)]?.depth;
  const rise = old !== undefined && v?.depth !== undefined ? v.depth - old : 0;
  const value = v?.[field];
  const said = value === undefined ? 'بلا قياس' : `${String(value)} مم`;
  return (
    <button
      type="button"
      data-field={field}
      aria-current={here ? 'true' : undefined}
      data-deep={depthTone(v?.depth)}
      aria-label={`${sideWord(at.side, at.n)}، ${SITE_WORD[at.site]}: ${said}${v?.bleeding ? '، نزف' : ''}`}
      onClick={() => {
        entry.pick(at, field);
      }}
    >
      <span dir="ltr">{waiting === '' ? (value ?? '·') : waiting}</span>
      {field === 'depth' && old !== undefined ? (
        <small dir="ltr" data-worse={rise >= REAL_CHANGE}>
          {rise >= REAL_CHANGE ? `+${String(rise)}` : old}
        </small>
      ) : null}
      {field === 'margin' && attachmentLoss(v) !== undefined ? (
        <small dir="ltr">{`CAL ${String(attachmentLoss(v))}`}</small>
      ) : null}
      {v?.bleeding ? <em /> : null}
    </button>
  );
}

const FIELDS: readonly { value: Field; name: string }[] = [
  { value: 'depth', name: 'عمق الجيب' },
  { value: 'margin', name: 'حافة اللثة' },
];

export function GumCard({
  n,
  exam,
  before,
  entry,
  lens,
  missingMargins,
}: {
  n: number | undefined;
  exam: Exam;
  before: Exam;
  entry: Entering;
  lens: Ref<HTMLCanvasElement>;
  /** Places with a depth but no margin yet. */
  missingMargins: number;
}) {
  const { at, bleedAt, field, tens, minus, resume } = entry;
  const row = (side: Side) =>
    n === undefined ? null : (
      <>
        <span>
          <b>{sideWord(side, n)}</b>
          {plainSurface(n, side === 'buccal' ? 'B' : 'L')}
        </span>
        <div className="sites" dir="ltr">
          {sitesOf(n).map((site) => (
            <Site key={site} at={{ n, side, site }} exam={exam} before={before} entry={entry} />
          ))}
        </div>
      </>
    );
  return (
    <div className="card gum-card">
      <div className="who">
        {n === undefined ? null : <CardHead n={n} />}
        <p className="asked" aria-live="polite" data-tour="asked">
          {at ? (
            <>
              {field === 'depth' ? 'أدخل عمق الجيب: ' : 'أدخل حافة اللثة: '}
              <b>{`${sideWord(at.side, at.n)}، ${SITE_WORD[at.site]}`}</b>
            </>
          ) : (
            'قيست كل المواضع. اضغط أي رقم لتعديله.'
          )}
        </p>
        {n === undefined ? null : <canvas ref={lens} className="lens" aria-hidden="true" />}
      </div>
      <div className="where">
        {n === undefined ? null : (
          <>
            <div className="six" data-tour="six">
              <span />
              <div className="heads" dir="ltr">
                {sitesOf(n).map((s) => (
                  <span key={s}>
                    <b>{SITE_WORD[s]}</b>
                    {s === 'C' ? null : plainSurface(n, s)}
                  </span>
                ))}
              </div>
              {row('buccal')}
              {row('lingual')}
            </div>
            {field === 'depth' && Object.keys(before).length > 0 ? (
              <p className="quiet">الرقم الصغير هو القياس السابق، ومع + مقدار الزيادة.</p>
            ) : field === 'margin' ? (
              <p className="quiet">0 اللثة في مكانها، و2 انحسرت 2 مم. CAL هو العمق مع الانحسار.</p>
            ) : null}
          </>
        )}
      </div>
      <div className="enter">
        <fieldset className="pair" aria-label="ماذا تقيس" data-tour="field">
          {FIELDS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={field === f.value}
              onClick={() => {
                entry.chooseField(f.value);
              }}
            >
              {f.name}
            </button>
          ))}
        </fieldset>
        <div className="keys" dir="ltr" data-tour="keys">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
            <button
              key={d}
              type="button"
              disabled={!at || (tens && d > MAX_DEPTH - 10)}
              onClick={() => {
                entry.enter(d);
              }}
            >
              {tens ? 10 + d : minus && d > 0 ? `−${String(d)}` : d}
            </button>
          ))}
          {field === 'depth' ? (
            <button
              type="button"
              aria-pressed={tens}
              aria-label="عشرة فأكثر"
              onClick={() => {
                entry.setTens(!tens);
              }}
            >
              10+
            </button>
          ) : (
            <button
              type="button"
              aria-pressed={minus}
              aria-label="اللثة تغطي جزءًا من التاج، قيمة سالبة"
              onClick={() => {
                entry.setMinus(!minus);
              }}
            >
              −
            </button>
          )}
          <button type="button" className="two" dir="rtl" onClick={entry.back}>
            مسح
          </button>
          <button
            type="button"
            className="two bleed"
            dir="rtl"
            data-tour="bleed"
            disabled={!bleedAt}
            aria-pressed={bleedAt !== undefined && exam[keyOf(bleedAt)]?.bleeding === true}
            aria-label={bleedAt ? `نزف: ${place(bleedAt)}` : 'نزف، بعد أول قياس'}
            onClick={() => {
              entry.bleed();
            }}
          >
            نزف
          </button>
        </div>
        {bleedAt ? (
          <p className="quiet">
            {`زر «نزف» يُسجَّل على: ${bleedAt.n === n ? '' : `السن ${String(bleedAt.n)}، `}${sideWord(bleedAt.side, bleedAt.n)}، ${SITE_WORD[bleedAt.site]}`}
          </p>
        ) : null}
        <div className="acts">
          {resume ? (
            <button
              type="button"
              className="pill go"
              onClick={() => {
                entry.go(resume);
              }}
            >
              {`أكمل من السن ${String(resume.n)}`}
            </button>
          ) : null}
          {field === 'margin' && missingMargins > 0 ? (
            <button type="button" className="pill" onClick={entry.restIsZero}>
              {`الباقي سليم: 0 في ${String(missingMargins)} موضعًا`}
            </button>
          ) : null}
          {at ? (
            <button
              type="button"
              className="pill"
              data-tour="skip"
              onClick={() => {
                entry.skip(at.n);
              }}
            >
              {`تخطَّ السن ${String(at.n)}`}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
