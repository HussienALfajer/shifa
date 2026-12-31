// Under the mouth of a visit: what is shown, and the meaning of the marks that are there now.
import { allTeeth, type Layer } from '../dental/model.ts';
import type { Shown } from '../mouth/records.ts';
import { type ExtraItem, isExtra, nameOf } from './catalogue.ts';
import { signsOf } from './drawn.ts';
import { linesOf, type Mouth } from './mouth.ts';
import { SignMark } from './sign.tsx';

const SHOWN: readonly { value: Shown; name: string }[] = [
  { value: 'all', name: 'الكل' },
  { value: 'existing', name: 'الموجود' },
  { value: 'planned', name: 'الخطة' },
  { value: 'here', name: 'عُمل عندنا' },
];
const TONES = [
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
const TONE: Readonly<Record<string, string>> = {
  filling: 'fill',
  rootCanal: 'canal',
  bridge: 'crown',
  steel: 'crown',
};

export function VisitStrip({
  mouth,
  shown,
  onShown,
  day,
  onDay,
  onPrint,
}: {
  mouth: Mouth;
  shown: Shown;
  onShown: (s: Shown) => void;
  day: string | undefined;
  onDay: () => void;
  onPrint: () => void;
}) {
  const there = new Set<string>();
  const shows = (layer: Layer) => shown !== 'existing' || layer === 'existing';
  for (const n of allTeeth(mouth.chart))
    for (const l of linesOf(mouth, n).filter((x) => shows(x.layer)))
      if (l.layer === 'planned' && !isExtra(l.item))
        there.add(l.item === 'extracted' ? 'out' : 'planned');
      else there.add(TONE[l.item] ?? l.item);
  const signs = [
    ...new Set(
      Object.values(signsOf(mouth))
        .flat()
        .map((s) => s.sign),
    ),
  ];
  const tones = TONES.filter(([tone]) => there.has(tone));
  return (
    <div className="strip">
      <fieldset className="pair small" aria-label="ما يظهر على الرسم">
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
      <button type="button" className="pill" onClick={onDay}>
        {day ? `الفم في ${day}` : 'المخطط في تاريخ سابق'}
      </button>
      <button type="button" className="pill" onClick={onPrint}>
        طباعة
      </button>
      {shown === 'here' && there.size === 0 ? (
        <p className="hint">لا علاج مسجّل على أنه عُمل في عيادتنا.</p>
      ) : null}
      {tones.length + signs.length > 0 ? (
        <ul className="legend" aria-label="معنى العلامات">
          {tones.map(([tone, text]) => (
            <li key={tone} data-tone={tone}>
              {text}
            </li>
          ))}
          {signs.map((s) => (
            <li key={s}>
              <SignMark sign={s} planned={false} />
              {s === 'note'
                ? 'ملاحظة'
                : s === 'begun'
                  ? 'سحب عصب بدأ ولم يكتمل'
                  : nameOf(s satisfies ExtraItem, 'existing')}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
