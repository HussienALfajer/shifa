// A short walk through the screen, one thing at a time, for whoever has not used it before.
import { useEffect, useState } from 'react';

export interface Stop {
  /** `data-tour` of what is lit. */
  at: string;
  title: string;
  text: string;
  /** A drawing of a healthy gum beside a pocket. */
  drawn?: true;
  /** On a phone it lies in the sheet of the chosen tooth. */
  sheet?: true;
}
const TEETH: readonly Stop[] = [
  {
    at: 'stage',
    title: 'فم المريض مفتوح أمامك',
    text: 'ترى الفك العلوي والفك السفلي معًا، ووجه المضغ لكل سن. اضغط السن الذي تريده، أو اكتب رقمه.',
  },
  {
    at: 'layer',
    sheet: true,
    title: 'موجود أم مخطط له؟',
    text: 'اختر أولًا: هل تسجّل شيئًا موجودًا في الفم الآن، أم علاجًا ستقوم به لاحقًا؟ العلاج المخطط له يظهر مخططًا بالبنفسجي ولا يمحو الموجود.',
  },
  {
    at: 'card',
    sheet: true,
    title: 'اختر الجهات',
    text: 'اضغط جهة أو أكثر، على الرسم المكبّر أو باسمها، وتبقى كلها مضاءة. اللون الصغير على الجهة هو ما سُجّل عليها من قبل.',
  },
  {
    at: 'tools',
    sheet: true,
    title: 'ثم اضغط ما فيه',
    text: 'ضغطة واحدة على «نخر» أو «حشوة» تسجّله على كل الجهات المضاءة. والباقي، مثل التاج، يُسجَّل على السن كله ولا يحتاج جهة.',
  },
  {
    at: 'undo',
    title: 'أخطأت؟',
    text: 'زر «تراجع» يلغي آخر تسجيل كله. ولحذف تسجيل أقدم اضغط × بجانبه في قائمة السن.',
  },
  {
    at: 'mode',
    title: 'ثم اشرح للمريض',
    text: 'اضغط «شرح للمريض»: تظلم الشاشة وينطبق الفكّان، وينتقل زر «التالي» بين كل ما سجّلته مع جملة بسيطة لكل حالة.',
  },
];
const GUMS: readonly Stop[] = [
  {
    at: 'stage',
    drawn: true,
    title: 'لماذا نقيس اللثة؟',
    text: 'لنكشف مرض اللثة قبل أن تتخلخل الأسنان، ثم لنعرف في الزيارة التالية هل تحسّنت. بين السن واللثة شق صغير: يُدخل الطبيب فيه أداة مدرّجة ويقرأ عمقه. إذا مرضت اللثة ابتعدت عن السن، فزاد العمق وصار الشق جيبًا.',
  },
  {
    at: 'scale',
    title: 'معنى الأرقام',
    text: 'من 1 إلى 3 مم سليم. 4 أو 5 جيب. 6 فأكثر جيب عميق. يتلوّن مكان الجيب على اللثة، وارتفاع اللون هو عمقه الحقيقي.',
  },
  {
    at: 'six',
    sheet: true,
    title: 'ستة مواضع حول كل سن',
    text: 'ثلاثة من الخارج نحو الخد أو الشفة، وثلاثة من الداخل نحو اللسان أو الحنك. «الإنسي» هو الطرف الأقرب إلى منتصف الفم، و«الوحشي» الطرف الأبعد عنه. الإطار الأخضر هو الموضع المطلوب الآن، وعلى جانبيه السنّان المجاوران بأرقامهما.',
  },
  {
    at: 'keys',
    sheet: true,
    title: 'اضغط الرقم فقط',
    text: 'اكتب الرقم من هذه اللوحة أو من لوحة المفاتيح، وتنتقل الشاشة وحدها إلى الموضع التالي ثم السن التالي. للعدد 10 اضغط 1 ثم 0، ولما فوقه اضغط 10+ أولًا.',
  },
  {
    at: 'bleed',
    sheet: true,
    title: 'هل نزفت؟',
    text: 'النزف بعد القياس علامة التهاب. إذا نزفت اللثة فاضغط «نزف»، ويُسجَّل على آخر موضع قسته. ولأي موضع آخر اضغط القطرة تحت رقمه في الجدول، في أي وقت. وإذا انتهيت فاضغط «لا نزف في بقية ما قيس» تحت الرسم، فتظهر النسبة.',
  },
  {
    at: 'field',
    sheet: true,
    title: 'حافة اللثة',
    text: 'قياس ثانٍ اختياري: كم انحسرت اللثة عن مكانها. 0 يعني أنها في مكانها، و2 يعني أنها تراجعت 2 مم وانكشف جزء من الجذر، وتراها تتراجع على الرسم. ثم يظهر سطر CAL: عمق الجيب مع التراجع، أي كم فقد السن من ارتباطه.',
  },
  {
    at: 'skip',
    sheet: true,
    title: 'سن لا يمكن قياسه؟',
    text: 'اضغط «تخطَّ السن» فينتقل القياس إلى الذي بعده. ويمكنك إعادته متى شئت من الزر الذي يظهر تحت الرسم.',
  },
  {
    at: 'compare',
    title: 'هل تحسّنت أم ساءت؟',
    text: 'إذا كان للمريض فحص سابق فالمواضع التي ازداد عمقها 2 مم أو أكثر تظهر بسهم ▲ على الرسم، وتجدها هنا بالاسم: كم كانت وكم صارت.',
  },
  {
    at: 'mode',
    title: 'ثم اشرح للمريض',
    text: 'في «شرح للمريض» يرى المريض الأداة داخل الجيب وعمقه، وخط الحد السليم.',
  },
];

/** The same tooth twice: a gum that holds it, and one that has come away. */
export function Pockets() {
  const one = (x: number, depth: number, colour: string, bone: number) => (
    <g transform={`translate(${String(x)} 0)`}>
      <path d={`M-52 ${String(bone)}H52V150H-52Z`} fill="#e9dcbf" />
      <path d="M-20 52C-20 100-12 132 0 140 12 132 20 100 20 52Z" fill="#e3cb99" />
      <path d="M-22 52C-30 24-22 6-10 10-4 12 4 12 10 10 22 6 30 24 22 52Z" fill="#fbf6ea" />
      <path
        d={`M-52 50Q-34 38-21 44V${String(48 + depth)}L-19 ${String(bone)}H-52Z`}
        fill="#de8f8b"
      />
      <path
        d={`M52 50Q38 38 ${String(21 + depth / 6)} 44L20 ${String(48 + depth)}V${String(bone)}H52Z`}
        fill="#de8f8b"
      />
      <path
        d={`M${String(21 + depth / 6)} 44L20 ${String(48 + depth)}`}
        stroke={colour}
        strokeWidth="5"
      />
      <path
        d={`M${String(24 + depth / 8)} -6L21 ${String(46 + depth)}`}
        stroke="#7d8b95"
        strokeWidth="3.5"
        strokeDasharray="8 2"
        strokeLinecap="round"
      />
    </g>
  );
  return (
    <svg viewBox="0 -10 250 186" role="img" aria-label="لثة سليمة ثم لثة فيها جيب عميق">
      <rect y="-10" width="250" height="186" rx="14" fill="#f3f8f6" />
      {one(62, 14, '#2f9e6b', 74)}
      {one(188, 46, '#c3161c', 104)}
      <g fill="#17332b" fontSize="15" fontWeight="700" textAnchor="middle">
        <text x="62" y="164">
          2 مم سليم
        </text>
        <text x="188" y="164">
          7 مم جيب
        </text>
      </g>
    </svg>
  );
}

/** `compared`: there is an exam to compare with. */
export const mouthStops = (gums: boolean, compared: boolean): readonly Stop[] =>
  gums ? GUMS.filter((s) => compared || s.at !== 'compare') : TEETH;

export function Tour({
  stops,
  onStop,
  onEnd,
}: {
  stops: readonly Stop[];
  /** On a phone: opens or closes the sheet for what is shown next. */
  onStop: ((sheet: boolean) => void) | undefined;
  onEnd: () => void;
}) {
  const [i, setI] = useState(0);
  const go = (to: number) => {
    setI(to);
    onStop?.(stops[to]?.sheet === true);
  };
  const stop = stops[i];
  const at = stop?.at;
  useEffect(() => {
    const lit = document.querySelector(`[data-tour="${at ?? ''}"]`);
    lit?.setAttribute('data-lit', '');
    lit?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return () => {
      lit?.removeAttribute('data-lit');
    };
  }, [at]);
  if (!stop) return null;
  const last = i === stops.length - 1;
  return (
    <section className="tour" data-at={at} aria-label="كيف تُستخدم هذه الشاشة">
      {stop.drawn ? <Pockets /> : null}
      <div aria-live="polite">
        <small>{`${String(i + 1)} من ${String(stops.length)}`}</small>
        <h2>{stop.title}</h2>
        <p>{stop.text}</p>
      </div>
      <div className="acts">
        <button
          type="button"
          className="pill go"
          onClick={() => {
            if (last) onEnd();
            else go(i + 1);
          }}
        >
          {last ? 'ابدأ العمل' : 'التالي'}
        </button>
        {i > 0 ? (
          <button
            type="button"
            className="pill"
            onClick={() => {
              go(i - 1);
            }}
          >
            السابق
          </button>
        ) : null}
        {last ? null : (
          <button type="button" className="pill" onClick={onEnd}>
            إغلاق
          </button>
        )}
      </div>
    </section>
  );
}
