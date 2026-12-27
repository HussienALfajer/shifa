// Under the mouth: what the colours mean, and the exam in numbers.
import { type Exam, keyOf, type SiteKey, summary } from '../perio/model.ts';
import { place } from '../perio/words.ts';
import type { Shown } from './records.ts';

const KEYS = [
  ['caries', 'نخر'],
  ['fill', 'حشوة'],
  ['crown', 'تاج أو جسر'],
  ['canal', 'معالجة لبّية'],
  ['implant', 'زرعة'],
  ['extracted', 'مقلوع'],
  ['missing', 'مفقود'],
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

/** So many places, as Arabic counts them. */
const placesOf = (n: number) =>
  n === 0
    ? 'لا شيء'
    : n === 1
      ? 'موضع واحد'
      : n === 2
        ? 'موضعان'
        : `${String(n)} ${n <= 10 ? 'مواضع' : 'موضعًا'}`;

export function GumStrip({
  exam,
  whole,
  before,
  beforeDate,
  compare,
  deeper,
  skipped,
  onCompare,
  onSite,
  onTakeBack,
}: {
  exam: Exam;
  whole: readonly SiteKey[];
  before: Exam;
  beforeDate: string | undefined;
  compare: boolean;
  /** Deeper by 2 mm or more since the last exam. */
  deeper: readonly SiteKey[];
  skipped: readonly number[];
  onCompare: () => void;
  onSite: (s: SiteKey) => void;
  onTakeBack: (n: number) => void;
}) {
  const sums = summary(exam, whole);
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
            {sums.bleeding === undefined ? '–' : `${String(sums.bleeding)}% من المواضع`}
          </small>
        </li>
        {beforeDate && compare ? <li data-tone="rise">أعمق من الفحص السابق</li> : null}
      </ul>
      <p className="quiet">{`قيس ${String(sums.measured)} من ${String(sums.total)} موضعًا`}</p>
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
          {`أعد السن ${String(n)}`}
        </button>
      ))}
      {deeper.length > 0 ? (
        <div className="worse">
          <p>{`ازداد العمق 2 مم أو أكثر في ${String(deeper.length)} من المواضع:`}</p>
          {deeper.map((s) => (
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
        </div>
      ) : null}
    </div>
  );
}
