// What there is to explain to this patient, each with its place and in plain words. The wording is
// a proposal: a dentist reads it before a patient does.
import { isPrimary, isRight, isUpper, SURFACES, type Surface } from '../art/tooth.ts';
import { allTeeth, bridgesAt, type Chart, has, isGone, record } from '../dental/model.ts';
import {
  DEEP,
  type Exam,
  keyOf,
  SITES,
  type Side,
  type SiteKey,
  VERY_DEEP,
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
  };
}

const SIDES: readonly Side[] = ['buccal', 'lingual'];
/** The deepest place of each tooth, deepest teeth first; not more than a patient can take in. */
function gumStories(chart: Chart, exam: Exam): Story[] {
  const deepest = allTeeth(chart).flatMap((n) => {
    const all = SIDES.flatMap((side) =>
      SITES.map((site): Pocket => {
        const at = { n, side, site };
        return { ...at, depth: exam[keyOf(at)]?.depth ?? 0 };
      }),
    ).toSorted((a, b) => b.depth - a.depth);
    const [worst] = all;
    return worst && worst.depth > DEEP && !isGone(record(chart, n)) ? [worst] : [];
  });
  return deepest
    .toSorted((a, b) => b.depth - a.depth)
    .filter((p, i) => i < 2 || p.depth >= VERY_DEEP)
    .slice(0, 5)
    .map((gum) => ({
      id: `g${String(gum.n)}`,
      n: gum.n,
      tone: 'gum',
      title: 'جيب في اللثة',
      name: plainName(gum.n),
      now: `بين اللثة والسن جيب عمقه ${String(gum.depth)} مم. العمق السليم من 1 إلى 3 مم. في الجيب العميق تتجمع الجراثيم، ولا تصل إليه الفرشاة.`,
      after: undefined,
      view: gum.side === 'lingual' ? 'tongue' : 'cheek',
      inside: false,
      roots: false,
      gum,
    }));
}
export const stories = (chart: Chart, exam: Exam): Story[] => [
  ...allTeeth(chart).flatMap((n) => toothStory(chart, n) ?? []),
  ...gumStories(chart, exam),
];
