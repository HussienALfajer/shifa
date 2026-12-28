// What there is to explain to this patient, each with its place and in plain words. The wording is
// a proposal: a dentist reads it before a patient does.
import { isPrimary, isRight, isUpper, SURFACES, type Surface } from '../art/tooth.ts';
import { allTeeth, bridgesAt, type Chart, has, isGone, record } from '../dental/model.ts';
import {
  DEEP,
  type Exam,
  keyOf,
  REAL_CHANGE,
  SITES,
  type Side,
  type SiteKey,
} from '../perio/model.ts';

export interface Pocket extends SiteKey {
  depth: number;
}
export interface Story {
  id: string;
  n: number;
  tone: 'caries' | 'planned' | 'gum';
  title: string;
  /** The tooth as a patient says it. */
  name: string;
  now: string;
  /** What is done about it, when something is planned. */
  after: string | undefined;
  view: 'top' | 'cheek' | 'tongue';
  /** The treatment goes on inside the tooth; its roots are part of the story. */
  inside: boolean;
  roots: boolean;
  gum: Pocket | undefined;
  /** The depth of the same place in the last exam. */
  was: number | undefined;
}

const FAMILY = [
  '',
  'سن أمامي',
  'سن أمامي',
  'ناب',
  'ضرس صغير',
  'ضرس صغير',
  'ضرس',
  'ضرس',
  'ضرس العقل',
];
const isFront = (n: number) => n % 10 <= 3;
export function plainName(n: number): string {
  const family = isPrimary(n) ? (isFront(n) ? 'سن لبني' : 'ضرس لبني') : (FAMILY[n % 10] ?? '');
  return `${family} ${isUpper(n) ? 'فوق' : 'تحت'}، ${isRight(n) ? 'يمينك' : 'يسارك'}`;
}
function plainPlace(n: number, s: Surface): string {
  switch (s) {
    case 'O':
      return isFront(n) ? 'على حافة السن' : 'على وجه المضغ';
    case 'B':
      return isFront(n) ? 'من الأمام' : 'من جهة الخد';
    case 'L':
      return isUpper(n) ? 'من جهة سقف الحلق' : 'من جهة اللسان';
    case 'M':
    case 'D':
      return 'بينه وبين السن المجاور';
  }
}

function toothStory(chart: Chart, n: number): Story | undefined {
  const t = record(chart, n);
  const rot = SURFACES.filter((s) => t.existing.surfaces[s]?.includes('caries'));
  const fills = Object.keys(t.planned.surfaces).length > 0;
  const plan = (item: Parameters<typeof has>[1]) => has(t.planned, item);
  const hangs = bridgesAt(chart, n).some(
    (u) => u.bridge.layer === 'planned' && u.role === 'pontic',
  );
  if (rot.length === 0 && t.planned.whole.length === 0 && !fills && !hangs) return undefined;
  const steps = [
    plan('extracted') ? 'نقلع هذا السن.' : '',
    plan('rootCanal') ? 'ننظّف داخل السن ونحشو جذوره.' : '',
    fills ? (rot.length > 0 ? 'نزيل النخر ونضع حشوة.' : 'نضع حشوة جديدة.') : '',
    plan('implant') ? 'نضع زرعة مكان السن المفقود.' : '',
    plan('crown') ? (plan('implant') ? 'ثم نركّب عليها تاجًا.' : 'نغطي السن بتاج يحميه.') : '',
    hangs ? 'نركّب جسرًا يستند إلى السنين المجاورين ويملأ الفراغ.' : '',
  ].filter((s) => s !== '');
  const gone = isGone(t);
  /** Where there is something to see: the caries, or else the planned filling. */
  const worked = rot.length > 0 ? rot : SURFACES.filter((s) => t.planned.surfaces[s]);
  const places = [...new Set(rot.map((s) => plainPlace(n, s)))].join(' و');
  return {
    id: `t${String(n)}`,
    n,
    tone: rot.length > 0 ? 'caries' : 'planned',
    title:
      rot.length > 0
        ? 'نخر (تسوّس)'
        : gone
          ? 'سن مفقود'
          : plan('extracted')
            ? 'سن يحتاج قلعًا'
            : 'علاج مخطط له',
    name: plainName(n),
    now:
      rot.length > 0
        ? `هنا نخر في السن، ${places}.`
        : gone
          ? 'هنا مكان سن مفقود.'
          : 'هذا هو السن الآن.',
    after: steps.join(' ') || undefined,
    view: !isFront(n) && worked.some((s) => s !== 'B') ? 'top' : 'cheek',
    inside: plan('rootCanal'),
    roots: plan('implant') || plan('extracted'),
    gum: undefined,
    was: undefined,
  };
}

const SIDES: readonly Side[] = ['buccal', 'lingual'];
/** Not more pockets than a patient can take in. */
export const MOST_POCKETS = 6;
/** The deepest place of each tooth with a pocket. A tooth that got worse is never left out for a
 * deeper one that did not. */
function gumStories(chart: Chart, exam: Exam, before: Exam, skipped: readonly number[]): Story[] {
  const rise = (p: Pocket) => p.depth - (before[keyOf(p)]?.depth ?? p.depth);
  const deeper = (a: Pocket, b: Pocket) => b.depth - a.depth || rise(b) - rise(a);
  const deepest = allTeeth(chart).flatMap((n) => {
    const [worst] = SIDES.flatMap((side) =>
      SITES.map((site): Pocket => {
        const at = { n, side, site };
        return { ...at, depth: exam[keyOf(at)]?.depth ?? 0 };
      }),
    ).toSorted(deeper);
    const told = worst && worst.depth >= DEEP && !isGone(record(chart, n)) && !skipped.includes(n);
    return told ? [worst] : [];
  });
  const worsened = (p: Pocket) => Number(rise(p) >= REAL_CHANGE);
  return deepest
    .toSorted((a, b) => worsened(b) - worsened(a) || deeper(a, b))
    .slice(0, MOST_POCKETS)
    .toSorted(deeper)
    .map((gum, i) => ({
      id: `g${String(gum.n)}`,
      n: gum.n,
      tone: 'gum',
      title: 'جيب في اللثة',
      name: plainName(gum.n),
      now: [
        i === 0
          ? `بين اللثة والسن جيب عمقه ${String(gum.depth)} مم. العمق السليم من 1 إلى 3 مم. في الجيب العميق تتجمع الجراثيم، ولا تصل إليه الفرشاة.`
          : `هنا أيضًا جيب، عمقه ${String(gum.depth)} مم.`,
        exam[keyOf(gum)]?.bleeding ? 'ونزفت اللثة هنا عند القياس.' : '',
      ]
        .join(' ')
        .trim(),
      after: undefined,
      view: gum.side === 'lingual' ? 'tongue' : 'cheek',
      inside: false,
      roots: false,
      gum,
      was: before[keyOf(gum)]?.depth,
    }));
}
export const stories = (
  chart: Chart,
  exam: Exam,
  before: Exam = {},
  skipped: readonly number[] = [],
): Story[] => [
  ...allTeeth(chart).flatMap((n) => toothStory(chart, n) ?? []),
  ...gumStories(chart, exam, before, skipped),
];

/** What the two pictures side by side say: the pocket in the last exam, and now. */
export function sinceThen(was: number, now: number, date: string): string {
  const by = Math.abs(now - was);
  const change =
    by === 0
      ? 'لم يتغيّر'
      : by < REAL_CHANGE
        ? 'الفرق صغير'
        : `${now > was ? 'ازداد' : 'تحسّن'} ${String(by)} مم`;
  return `في فحص ${date} كان العمق ${String(was)} مم، وهو الآن ${String(now)} مم: ${change}. الخط الأبيض هو الحد السليم، 3 مم.`;
}
