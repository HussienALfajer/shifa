// Under the mouth: what the colours mean, and the exam in numbers.
import { useState } from 'react';
import { type Exam, keyOf, type SiteKey, summary } from '../perio/model.ts';
import { inPlaces, place, placesOf } from '../perio/words.ts';
import type { Shown } from './records.ts';

const KEYS = [
  ['caries', 'نخر'],
  ['fill', 'حشوة'],
  ['crown', 'تاج أو جسر'],
  ['canal', 'معالجة لبّية'],
  ['implant', 'زرعة'],
  ['extracted', 'مقلوع'],
  ['missing', 'غير موجود'],
  ['planned', 'علاج مخطط له'],
  ['out', 'قلع مخطط له'],
] as const;
const SHOWN: readonly { value: Shown; name: string }[] = [
  { value: 'all', name: 'الكل' },
  { value: 'existing', name: 'الموجود' },
  { value: 'planned', name: 'الخطة' },
];

export function TeethStrip({ shown, onShown }: { shown: Shown; onShown: (s: Shown) => void }) {
  return (
    <div className="strip">
      <fieldset className="pair small" aria-label="ما يظهر على الرسم" data-tour="shown">
        {SHOWN.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={shown === s.value}
            onClick={() => {
              onShown(s.value);
            }}
          >
            {s.name}
          </button>
        ))}
      </fieldset>
      <ul className="legend">
        {KEYS.map(([tone, text]) => (
          <li key={tone} data-tone={tone}>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** So many worse places are named before the rest is asked for. */
const FEW = 3;
export function GumStrip({
  exam,
  whole,
  before,
  beforeDate,
  compare,
  deeper,
  lighter,
  skipped,
  onCompare,
  onSite,
  onTakeBack,
  onDry,
}: {
  exam: Exam;
  whole: readonly SiteKey[];
  before: Exam;
  beforeDate: string | undefined;
  compare: boolean;
  /** Deeper by 2 mm or more since the last exam. */
  deeper: readonly SiteKey[];
  /** How many are shallower by as much. */
  lighter: number;
  skipped: readonly number[];
  onCompare: () => void;
  onSite: (s: SiteKey) => void;
  onTakeBack: (n: number) => void;
  /** Every measured place nobody spoke of did not bleed. */
  onDry: () => void;
}) {
  const sums = summary(exam, whole);
  const [all, setAll] = useState(false);
  return (
    <div className="gum-strip">
      <ul className="scale" data-tour="scale" aria-label="معنى الأرقام">
        <li data-tone="fine">
          <b>1 إلى 3 مم</b> سليم
        </li>
        <li data-tone="deep">
          <b>4 أو 5 مم</b> جيب
          <small>{placesOf(sums.deep - sums.veryDeep)}</small>
        </li>
        <li data-tone="very">
          <b>6 مم أو أكثر</b> جيب عميق
          <small>{placesOf(sums.veryDeep)}</small>
        </li>
        <li data-tone="blood">
          نزف
          <small>
            {sums.bleeding !== undefined
              ? `${String(sums.bleeding)}% من المواضع`
              : sums.unasked === 0
                ? '–'
                : `${sums.bled > 0 ? `${placesOf(sums.bled)}، ` : ''}لم يُحدَّد ${inPlaces(sums.unasked)}`}
          </small>
        </li>
        {beforeDate && compare ? (
          <>
            <li data-tone="rise">
              ازداد
              <small>{placesOf(deeper.length)}</small>
            </li>
            <li data-tone="fall">
              تحسّن
              <small>{placesOf(lighter)}</small>
            </li>
          </>
        ) : null}
      </ul>
      {beforeDate || skipped.length > 0 || sums.unasked > 0 ? (
        <div className="turns">
          {sums.unasked > 0 ? (
            <button type="button" className="pill" onClick={onDry}>
              {`لا نزف في بقية ما قيس (${String(sums.unasked)})`}
            </button>
          ) : null}
          {beforeDate ? (
            <button type="button" className="pill" data-tour="compare" onClick={onCompare}>
              {`${compare ? 'أخفِ المقارنة بفحص' : 'قارن بفحص'} ${beforeDate}`}
            </button>
          ) : null}
          {skipped.map((n) => (
            <button
              key={n}
              type="button"
              className="pill"
              onClick={() => {
                onTakeBack(n);
              }}
            >
              {`أعد قياس السن ${String(n)}`}
            </button>
          ))}
        </div>
      ) : null}
      {deeper.length > 0 ? (
        <div className="worse">
          <p>ازداد العمق 2 مم أو أكثر:</p>
          {(all ? deeper : deeper.slice(0, FEW)).map((s) => (
            <button
              key={keyOf(s)}
              type="button"
              className="pill"
              onClick={() => {
                onSite(s);
              }}
            >
              {`${place(s)}: `}
              <b>{`كان ${String(before[keyOf(s)]?.depth)} وصار ${String(exam[keyOf(s)]?.depth)}`}</b>
            </button>
          ))}
          {deeper.length > FEW ? (
            <button
              type="button"
              className="pill"
              aria-expanded={all}
              onClick={() => {
                setAll(!all);
              }}
            >
              {all ? 'اعرض أقل' : `اعرض الكل (${String(deeper.length)})`}
            </button>
          ) : null}
        </div>
      ) : null}
      <p className="quiet">{`قيس ${String(sums.measured)} من ${String(sums.total)} موضعًا`}</p>
      <p className="quiet by-keys">
        من لوحة المفاتيح: الأرقام، و<kbd>B</kbd> نزف، و<kbd>+</kbd> لعشرة فأكثر، و
        <kbd>Backspace</kbd> مسح.
      </p>
    </div>
  );
}
