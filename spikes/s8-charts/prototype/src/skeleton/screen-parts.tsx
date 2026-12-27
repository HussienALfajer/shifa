// What the skeleton's screen says around the drawing: the walk, the sides, questions, the records.
import { useEffect, useRef } from 'react';
import type { Stop } from '../mouth/tour.tsx';
import type { Finding } from './model.ts';
import { hueOf } from './pictures.ts';
import type { Area, Drawn } from './types.ts';
import { placeOf, whatOf } from './words.ts';

export const STOPS: readonly Stop[] = [
  {
    at: 'stage',
    title: 'الهيكل من الأمام ومن الخلف',
    text: 'اضغط المكان الذي يشكو منه المريض: مفصلًا أو عظمًا. النقاط البيضاء هي المفاصل الكبيرة، وتستطيع ضغط أي عظم. إذا ضغطت اليد أو القدم أو العمود الفقري اقترب الرسم لتختار الإصبع أو الفقرة بدقة.',
  },
  {
    at: 'panel',
    sheet: true,
    title: 'الجهة أولًا',
    text: 'بعد الضغط يسألك: يمين المريض أم يساره؟ لا يُحفظ شيء دون جهة، لأن الخطأ في الجهة خطير. وإذا اختلفت عن المكان الذي ضغطته نبّهتك الشاشة.',
  },
  {
    at: 'panel',
    sheet: true,
    title: 'الألم وما وجدته',
    text: 'اختر نوع الألم وشدته من 0 إلى 10. إذا كان يمتد، كألم الظهر الذي ينزل إلى الساق، فاختر «يمتد» واضغط المكان الذي يصل إليه، فيُرسم طريقه على الجسم. ثم أضف ما وجدته، مثل التورّم.',
  },
  {
    at: 'mode',
    title: 'ثم اشرح للمريض',
    text: 'اضغط «شرح للمريض»: تظلم الشاشة ويقترب الرسم من كل شكوى مع جملة بسيطة. اسحب الجسم بإصبعك لتديره.',
  },
];
export function SavedList({
  findings,
  open,
  onEdit,
  onRemove,
}: {
  findings: readonly Finding[];
  open: number | undefined;
  onEdit: (f: Finding) => void;
  onRemove: (f: Finding) => void;
}) {
  if (findings.length === 0) return null;
  return (
    <div className="card saved">
      <h2>المسجّل في هذه الزيارة</h2>
      <ul>
        {findings.map((f) => (
          <li key={f.id} aria-current={f.id === open ? 'true' : undefined}>
            <i style={{ background: hueOf(f) }} />
            <span>
              {placeOf(f.region, f.side)}
              <small>{whatOf(f)}</small>
            </span>
            <button
              type="button"
              aria-label={`عدّل ${placeOf(f.region, f.side)}`}
              onClick={() => {
                onEdit(f);
              }}
            >
              ✎
            </button>
            <button
              type="button"
              aria-label={`احذف ${placeOf(f.region, f.side)}`}
              onClick={() => {
                onRemove(f);
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
/** How a picture is seen: its name with the side it shows, and what stands at its two edges. */
export interface Face {
  name: string;
  edges: readonly [string, string];
}
const NONE = ['', ''] as const;
const FRONT = ['يمين المريض', 'يسار المريض'] as const;
const BACK = [FRONT[1], FRONT[0]] as const;
const limbOf = (area: Area, side: Drawn) =>
  `${area === 'hand' ? 'اليد' : 'القدم'} ${side === 'right' ? 'اليمنى' : 'اليسرى'}`;

/** `said`: the side is chosen, and not only the one that was pressed. */
export function recordFace(area: Area, second: boolean, side: Drawn, said: boolean): Face {
  if (area === 'body') return second ? TURNED[180] : TURNED[0];
  if (area === 'spine')
    return second ? { name: 'من الجانب', edges: ['الخلف', 'الأمام'] } : TURNED[180];
  const seen =
    area === 'hand' ? (second ? 'الظهر' : 'الراحة') : second ? 'من الجانب الخارجي' : 'من الأعلى';
  return { name: `${limbOf(area, side)}: ${seen}${said ? '' : ' (كما ضغطت)'}`, edges: NONE };
}
const TURNED = {
  0: { name: 'من الأمام', edges: FRONT },
  180: { name: 'من الخلف', edges: BACK },
  90: { name: 'من جهة اليمين', edges: NONE },
  270: { name: 'من جهة اليسار', edges: NONE },
} as const;
/** While explaining the body turns: the edges say at every turn where right and left are. */
export function turnedFace(area: Area, yaw: number, side: Drawn): Face {
  if (area === 'hand' || area === 'foot') return { name: limbOf(area, side), edges: NONE };
  const turn = ((yaw % 360) + 360) % 360;
  if (turn < 60 || turn > 300) return TURNED[0];
  if (turn > 120 && turn < 240) return TURNED[180];
  return turn < 180 ? TURNED[90] : TURNED[270];
}
export function Faces({ faces }: { faces: readonly Face[] }) {
  return (
    <div className="faces" data-single={faces.length === 1}>
      {faces.map(({ name, edges }) => (
        <div key={name}>
          <span>{edges[0]}</span>
          <b dir="rtl">{name}</b>
          <span>{edges[1]}</span>
        </div>
      ))}
    </div>
  );
}

/** A question that has to be answered before going on. */
export function AskCard({
  text,
  answers,
}: {
  text: string;
  answers: readonly { label: string; run: () => void }[];
}) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    card.current?.scrollIntoView({ block: 'nearest' });
    card.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={card} className="card ask" role="alertdialog" aria-label={text}>
      <p>{text}</p>
      <div className="acts">
        {answers.map(({ label, run }, i) => (
          <button key={label} type="button" className={i === 0 ? 'pill go' : 'pill'} onClick={run}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** What was recorded on this very place before, so that it is not recorded twice unseen. */
export function Again({
  records,
  onEdit,
}: {
  records: readonly Finding[];
  onEdit: (f: Finding) => void;
}) {
  return records.map((f) => (
    <p key={f.id} className="card again">
      <span>{`مسجّل من قبل: ${placeOf(f.region, f.side)}`}</span>
      <button
        type="button"
        className="pill"
        onClick={() => {
          onEdit(f);
        }}
      >
        عدّله
      </button>
    </p>
  ));
}

/** What the marks mean, and whose bones these are. */
export const Credit = () => (
  <div className="quiet credit">
    <p>الرقم على الرسم شدة الألم من 10، والنقطة علامة وُجدت عند الفحص دون ألم.</p>
    <p dir="ltr">Skeleton: BodyParts3D, © The Database Center for Life Science, CC BY 4.0</p>
  </div>
);
