// The gum around the chosen tooth: where the exam stands, the tooth between its two neighbours with
// everything measured on it, and the keys.
import { type CSSProperties, Fragment, type Ref } from 'react';
import { isUpper } from '../art/tooth.ts';
import { archTeeth, type Chart } from '../dental/model.ts';
import {
  attachmentLoss,
  beside,
  type Exam,
  type Field,
  keyOf,
  MAX_DEPTH,
  onTheWay,
  REAL_CHANGE,
  type Side,
  type SiteKey,
  sameSite,
  sitesOf,
} from '../perio/model.ts';
import { place, SITE_WORD, sideWord } from '../perio/words.ts';
import { plainSurface } from '../words.ts';
import { depthTone, type Entering, FIELDS } from './gum-line.ts';
import { notMeasured } from './records.ts';
import { CardHead } from './tooth-card.tsx';

/** One number of the table. */
function Value({
  at,
  field,
  exam,
  before,
  entry,
  near,
}: {
  at: SiteKey;
  field: Field;
  exam: Exam;
  before: Exam;
  entry: Entering;
  /** On a neighbouring tooth: smaller, and without the last exam. */
  near: boolean;
}) {
  const v = exam[keyOf(at)];
  const here = entry.field === field && entry.at !== undefined && sameSite(entry.at, at);
  const waiting = here ? (entry.tens ? '1_' : entry.minus ? '−' : '') : '';
  const old = before[keyOf(at)]?.depth;
  const rise = old !== undefined && v?.depth !== undefined ? v.depth - old : 0;
  const value = v?.[field];
  const then = field === 'depth' && old !== undefined ? `، في الفحص السابق ${String(old)} مم` : '';
  const said = `${value === undefined ? 'بلا قياس' : `${String(value)} مم`}${then}`;
  const name = field === 'depth' ? '' : 'حافة اللثة، ';
  return (
    <button
      type="button"
      className={field}
      data-field={field}
      data-near={near}
      aria-current={here ? 'true' : undefined}
      data-deep={field === 'depth' ? depthTone(v?.depth) : undefined}
      aria-label={`${name}${near ? place(at) : `${sideWord(at.side, at.n)}، ${SITE_WORD[at.site]}`}: ${said}`}
      onClick={() => {
        entry.pick(at, field);
      }}
    >
      <span dir="ltr">{waiting === '' ? (value ?? '·') : waiting}</span>
      {field === 'depth' && !near && old !== undefined ? (
        <small dir="ltr" data-worse={rise >= REAL_CHANGE}>
          {rise >= REAL_CHANGE ? `▲${String(old)}` : old}
        </small>
      ) : null}
    </button>
  );
}

/** Bleeding is marked on its own place, whenever it is seen. */
function Drop({ at, exam, entry }: { at: SiteKey; exam: Exam; entry: Entering }) {
  const v = exam[keyOf(at)];
  return (
    <button
      type="button"
      className="drop"
      disabled={v?.depth === undefined}
      aria-pressed={v?.bleeding === true}
      aria-label={`نزف: ${place(at)}`}
      onClick={() => {
        entry.bleed(at);
      }}
    >
      <i />
    </button>
  );
}

/** Three teeth as they stand on the chart, the one that is measured in the middle. */
function Table({
  n,
  chart,
  skipped,
  exam,
  before,
  entry,
  alone,
}: {
  n: number;
  chart: Chart;
  skipped: readonly number[];
  exam: Exam;
  before: Exam;
  entry: Entering;
  /** Without the neighbours, where a finger needs the room. */
  alone: boolean;
}) {
  const [left, right] = alone ? [] : beside(archTeeth(chart, isUpper(n)), n);
  const teeth = [left, n, right];
  const why = (t: number) => notMeasured(chart, skipped, t);
  const active = entry.at?.side ?? entry.last?.side ?? 'buccal';
  const lost = sitesOf(n).some(
    (site) => attachmentLoss(exam[keyOf({ n, side: active, site })]) !== undefined,
  );
  const each = (row: string, cell: (at: SiteKey, near: boolean) => React.ReactNode, side: Side) =>
    teeth.map((t, i) =>
      t === undefined || why(t) !== undefined ? (
        <span key={`${row}${String(i)}`} className="gap" />
      ) : (
        sitesOf(t).map((site) => (
          <Fragment key={`${row}${String(t)}${site}`}>
            {cell({ n: t, side, site }, t !== n)}
          </Fragment>
        ))
      ),
    );
  const block = (side: Side) => (
    <div className="side" data-now={side === active} key={side}>
      {each(
        'd',
        (at, near) => (
          <Value at={at} field="depth" exam={exam} before={before} entry={entry} near={near} />
        ),
        side,
      )}
      <span className="name" dir="rtl">
        <b>{sideWord(side, n)}</b>
        {side === active ? plainSurface(n, side === 'buccal' ? 'B' : 'L') : null}
      </span>
      {each(
        'b',
        (at) => (
          <Drop at={at} exam={exam} entry={entry} />
        ),
        side,
      )}
      <span className="name" dir="rtl">
        نزف
      </span>
      {side === active ? (
        <>
          {each(
            'm',
            (at, near) => (
              <Value at={at} field="margin" exam={exam} before={before} entry={entry} near={near} />
            ),
            side,
          )}
          <span className="name" dir="rtl">
            الحافة
          </span>
          {lost ? (
            <>
              {each(
                'c',
                (at) => (
                  <span className="cal">{attachmentLoss(exam[keyOf(at)]) ?? ''}</span>
                ),
                side,
              )}
              <span className="name" dir="rtl">
                <bdi>CAL</bdi>
              </span>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
  return (
    <div
      className="six"
      dir="ltr"
      data-tour="six"
      style={
        { '--l': left === undefined ? 0 : 1, '--r': right === undefined ? 0 : 1 } as CSSProperties
      }
    >
      <div className="side heads">
        {teeth.map((t, i) =>
          t === undefined ? (
            <span key={String(i)} className="gap" />
          ) : t === n ? (
            sitesOf(t).map((s) => (
              <b key={s} dir="rtl">
                {SITE_WORD[s]}
              </b>
            ))
          ) : why(t) !== undefined ? (
            <span key={t} className="next" data-off="true" dir="rtl">
              {t}
              <small>{why(t)}</small>
            </span>
          ) : (
            <button
              key={t}
              type="button"
              className="next"
              aria-label={`انتقل إلى السن ${String(t)}`}
              onClick={() => {
                const [site] = sitesOf(t);
                if (site) entry.pick({ n: t, side: active, site }, entry.field);
              }}
            >
              {t}
            </button>
          ),
        )}
        <span className="name" dir="rtl">
          {Object.keys(before).length > 0 ? 'الصغير: السابق' : ''}
        </span>
      </div>
      {block('buccal')}
      {block('lingual')}
    </div>
  );
}

export function GumCard({
  n,
  chart,
  skipped,
  whole,
  exam,
  before,
  entry,
  phone,
  lens,
  onExplain,
}: {
  n: number | undefined;
  chart: Chart;
  skipped: readonly number[];
  whole: readonly SiteKey[];
  phone: boolean;
  exam: Exam;
  before: Exam;
  entry: Entering;
  lens: Ref<HTMLCanvasElement>;
  onExplain: () => void;
}) {
  const { at, bleedAt, field, tens, minus, resume, zero } = entry;
  const way = at && onTheWay(whole, at);
  /** Places with a depth but no margin yet. */
  const missing = whole.filter((s) => {
    const v = exam[keyOf(s)];
    return v?.depth !== undefined && v.margin === undefined;
  }).length;
  const bleeds = bleedAt !== undefined && exam[keyOf(bleedAt)]?.bleeding === true;
  return (
    <div className="card gum-card">
      <div className="who">
        {n === undefined ? null : <CardHead n={n} />}
        <p className="asked" aria-live="polite" data-tour="asked">
          {at && way ? (
            <>
              <b>{`${field === 'depth' ? 'العمق' : 'الحافة'}: ${sideWord(at.side, at.n)}، ${SITE_WORD[at.site]}`}</b>
              <small>
                {`الفك ${isUpper(at.n) ? 'العلوي' : 'السفلي'} من ${at.side === 'buccal' ? 'الخارج' : 'الداخل'}: السن ${String(way.i + 1)} من ${String(way.teeth.length)}`}
              </small>
            </>
          ) : (
            <>
              <b>{field === 'depth' ? 'انتهى قياس العمق' : 'انتهى قياس الحافة'}</b>
              <small>اضغط أي رقم لتعديله.</small>
            </>
          )}
        </p>
        {n === undefined ? null : <canvas ref={lens} className="lens" aria-hidden="true" />}
      </div>
      <div className="where">
        {n === undefined ? null : (
          <Table
            n={n}
            chart={chart}
            skipped={skipped}
            exam={exam}
            before={before}
            entry={entry}
            alone={phone}
          />
        )}
      </div>
      <div className="enter">
        <div className="what">
          <fieldset className="pair small" aria-label="ماذا تقيس" data-tour="field">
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
        <div className="keys" dir="ltr" data-tour="keys">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
            <button
              key={d}
              type="button"
              disabled={d === 0 && field === 'depth' ? !zero : !at || (tens && d > MAX_DEPTH - 10)}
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
            aria-pressed={bleeds}
            aria-label={bleedAt ? `نزف: ${place(bleedAt)}` : 'نزف، بعد أول قياس'}
            onClick={() => {
              entry.bleed();
            }}
          >
            نزف
            {bleedAt ? <small>{`${String(bleedAt.n)} ${SITE_WORD[bleedAt.site]}`}</small> : null}
          </button>
        </div>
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
          {at ? null : (
            <button type="button" className="pill go" onClick={onExplain}>
              اشرح النتيجة للمريض
            </button>
          )}
          {field === 'margin' && missing > 0 ? (
            <button type="button" className="pill" onClick={entry.restIsZero}>
              {`الباقي في مكانه: 0 في ${String(missing)}`}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
