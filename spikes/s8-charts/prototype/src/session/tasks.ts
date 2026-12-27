// The tasks of the doctors' trial (spec 0.3-S8): what is asked, the state it starts from and the
// state it has to end in. Every mouth and body here is invented.
import type { Surface } from '../art/tooth.ts';
import {
  addBridge,
  archTeeth,
  type Chart,
  emptyChart,
  toggleSurfaces,
  toggleWhole,
} from '../dental/model.ts';
import { lastExam } from '../examples.ts';
import { type Exam, keyOf, path, put, type SiteKey, worse } from '../perio/model.ts';
import type { Finding } from '../skeleton/model.ts';

export type ChartName = 'dental' | 'perio' | 'bones';
/** Everything a doctor can change during a task. */
export interface State {
  chart: Chart;
  exam: Exam;
  before: Exam;
  skipped: readonly number[];
  findings: readonly Finding[];
}
export interface Site {
  id: string;
  /** For somebody who is not a dentist, with the letters a dentist may say. */
  words: string;
}
export interface Task {
  id: string;
  chart: ChartName;
  /** Read aloud and shown; it does not use a word of the screen where the doctors have their own. */
  say: string;
  /** Seconds. */
  limit: number;
  start: State;
  goal: State;
  /** Answered aloud: the person running the session compares it with this. */
  answer?: readonly Site[];
  /** The numbers to call out, tooth by tooth in the order of the entry. */
  dictate?: readonly { side: string; teeth: readonly { n: number; depths: string }[] }[];
}

const inWords = ({ n, side, site }: SiteKey): Site => {
  const cheek = side === 'buccal';
  const end = { D: 'الطرف البعيد عن منتصف الفم', C: 'الوسط', M: 'الطرف الأقرب إلى منتصف الفم' };
  return {
    id: `${String(n)}-${side}-${site}`,
    words: `السن ${String(n)}: ${cheek ? 'جهة الخد' : 'جهة اللسان'}، ${end[site]} (${site}${cheek ? 'B' : 'L'})`,
  };
};

const EMPTY: State = {
  chart: emptyChart('permanent'),
  exam: {},
  before: {},
  skipped: [],
  findings: [],
};
const five = 5 * 60;
const dental = (
  id: string,
  say: string,
  goal: (c: Chart) => Chart,
  from: Chart = emptyChart('permanent'),
): Task => ({
  id,
  chart: 'dental',
  say,
  limit: five,
  start: { ...EMPTY, chart: from },
  goal: { ...EMPTY, chart: goal(from) },
});
const surfaces =
  (n: number, on: readonly Surface[], item: 'caries' | 'filling') =>
  (c: Chart): Chart =>
    toggleSurfaces(c, n, 'existing', on, item);

const treated = toggleWhole(emptyChart('permanent'), 26, 'existing', 'rootCanal');
const gap = toggleWhole(emptyChart('permanent'), 45, 'existing', 'extracted');
const mistaken = [
  surfaces(24, ['O'], 'caries'),
  surfaces(25, ['O'], 'filling'),
  surfaces(23, ['M'], 'caries'),
].reduce((c, f) => f(c), emptyChart('permanent'));

const adult = emptyChart('permanent');
const measured = lastExam(adult);
/** The lower right quadrant, first along the cheek and then back along the tongue. */
const QUADRANT = {
  buccal: [
    [47, '10 6 5'],
    [46, '5 3 4'],
    [45, '3 2 3'],
    [44, '3 2 2'],
    [43, '2 2 3'],
    [42, '2 1 2'],
    [41, '2 1 2'],
  ],
  lingual: [
    [41, '2 2 3'],
    [42, '3 2 2'],
    [43, '3 2 3'],
    [44, '2 2 3'],
    [45, '3 3 4'],
    [46, '4 3 5'],
    [47, '5 4 7'],
  ],
} as const;
const quadrantSites = path(archTeeth(adult, false)).filter((s) => s.n >= 41 && s.n <= 47);
const quadrantDepths = [...QUADRANT.buccal, ...QUADRANT.lingual].flatMap(([, depths]) =>
  depths.split(' ').map(Number),
);
const openQuadrant: Exam = Object.fromEntries(
  Object.entries(measured).filter(([key]) => !key.startsWith('4')),
);
const wholeQuadrant = quadrantSites.reduce<Exam>(
  (e, site, i) => put(e, site, { depth: quadrantDepths[i] ?? 0 }),
  openQuadrant,
);

const DEEPER: readonly (readonly [SiteKey, number])[] = [
  [{ n: 17, side: 'buccal', site: 'D' }, 3],
  [{ n: 26, side: 'buccal', site: 'M' }, 2],
  [{ n: 36, side: 'lingual', site: 'D' }, 2],
];
const later = DEEPER.reduce<Exam>(
  (e, [site, by]) =>
    put(e, site, { depth: (measured[keyOf(site)]?.depth ?? 0) + by, bleeding: true }),
  measured,
);
const everySite = [true, false].flatMap((upper) => path(archTeeth(adult, upper)));

export const DENTIST: readonly Task[] = [
  dental('D1', 'السن 36 فيه نخر على السطح الإطباقي.', surfaces(36, ['O'], 'caries')),
  dental(
    'D2',
    'السن 16 فيه حشوة قديمة على ثلاثة سطوح: الإنسي والإطباقي والوحشي (MOD).',
    surfaces(16, ['M', 'O', 'D'], 'filling'),
  ),
  dental('D3', 'السن 12 لم يتكوّن أصلًا، ولم يكن للمريض يومًا.', (c) =>
    toggleWhole(c, 12, 'existing', 'missing'),
  ),
  dental('D4', 'السن 46 خلعه طبيب آخر قبل سنتين.', (c) =>
    toggleWhole(c, 46, 'existing', 'extracted'),
  ),
  dental(
    'D5',
    'السن 26 سُحب عصبه من قبل، وهذا مسجّل عليه. خطّط له تاجًا.',
    (c) => toggleWhole(c, 26, 'planned', 'crown'),
    treated,
  ),
  dental(
    'D6',
    'السن 45 مخلوع. خطّط جسرًا من ثلاث وحدات يعوّضه، من 44 إلى 46.',
    (c) =>
      addBridge(c, 'planned', [
        { n: 46, role: 'abutment' },
        { n: 45, role: 'pontic' },
        { n: 44, role: 'abutment' },
      ]),
    gap,
  ),
  dental(
    'D7',
    'سُجّل نخر على السن 24 بالخطأ. احذفه، واترك كل ما عداه كما هو.',
    surfaces(24, ['O'], 'caries'),
    mistaken,
  ),
  dental(
    'D8',
    'طفل عمره 8 سنوات. السن اللبني 75 فيه نخر على السطح الإطباقي.',
    surfaces(75, ['O'], 'caries'),
    emptyChart('mixed'),
  ),
  {
    id: 'D9',
    chart: 'perio',
    say: 'أدخل عمق الجيوب في الربع السفلي الأيمن وأنا أقرأ لك الأرقام. السن 48 لا يمكن قياسه.',
    limit: 2 * five,
    start: { ...EMPTY, exam: openQuadrant },
    goal: { ...EMPTY, exam: wholeQuadrant },
    dictate: [
      {
        side: 'جهة الخد، من 47 إلى 41 (كل سن: الوحشي ثم الوسط ثم الإنسي)',
        teeth: asTeeth(QUADRANT.buccal),
      },
      {
        side: 'جهة اللسان، من 41 إلى 47 (كل سن: الإنسي ثم الوسط ثم الوحشي)',
        teeth: asTeeth(QUADRANT.lingual),
      },
    ],
  },
  {
    id: 'D10',
    chart: 'perio',
    say: 'لهذا المريض فحص سابق. قل لي: أي المواضع زاد عمقها منذ ذلك الفحص؟',
    limit: five,
    start: { ...EMPTY, exam: later, before: measured },
    goal: { ...EMPTY, exam: later, before: measured },
    answer: worse(later, measured, everySite).map(inWords),
  },
];

const finding = (f: Pick<Finding, 'region' | 'side'> & Partial<Finding>): Finding => ({
  id: 1,
  pressed: f.side === 'both' ? 'right' : f.side,
  signs: [],
  pain: undefined,
  ...f,
});
const pain = (
  kind: 'ache' | 'sharp',
  intensity: number,
  to?: { region: string; side: 'right' | 'left' },
) => ({ kind, intensity, radiates: to !== undefined, to });
const bones = (id: string, say: string, goal: Finding, from: readonly Finding[] = []): Task => ({
  id,
  chart: 'bones',
  say,
  limit: five,
  start: { ...EMPTY, findings: from },
  goal: { ...EMPTY, findings: [goal] },
});

export const SURGEON: readonly Task[] = [
  bones(
    'S1',
    'المريض يشكو من ركبته اليسرى: ألم كالطعن، شدته 7 من 10، ولا ينتقل إلى مكان آخر.',
    finding({ region: 'knee', side: 'left', pain: pain('sharp', 7) }),
  ),
  bones(
    'S2',
    'المفصل الذي في منتصف بنصر اليد اليمنى منتفخ. لا ألم.',
    finding({ region: 'hand-4-pip', side: 'right', signs: ['swelling'] }),
  ),
  bones(
    'S3',
    'ألم كالطعن بين الفقرتين القطنيتين الرابعة والخامسة، لا يميل إلى جهة. شدته 6 من 10، ولا ينتقل.',
    finding({ region: 'level-L4-L5', side: 'midline', pain: pain('sharp', 6) }),
  ),
  bones(
    'S4',
    'ألم كليل (dull) في أسفل الظهر، لا يميل إلى جهة. شدته 5 من 10، وينزل إلى الساق اليمنى.',
    finding({
      region: 'lumbar',
      side: 'midline',
      pain: pain('ache', 5, { region: 'leg', side: 'right' }),
    }),
  ),
  bones(
    'S5',
    'مفصلا الورك كلاهما يؤلمان ألمًا كليلًا (dull)، شدته 4 من 10، ولا ينتقل.',
    finding({ region: 'hip', side: 'both', pain: pain('ache', 4) }),
  ),
  bones(
    'S6',
    'سُجّل هذا الألم على الركبة اليمنى بالخطأ، والصحيح أنه في اليسرى. صحّح الجهة.',
    finding({ region: 'knee', side: 'left', pain: pain('ache', 5) }),
    [finding({ region: 'knee', side: 'right', pain: pain('ache', 5) })],
  ),
];

function asTeeth(rows: readonly (readonly [number, string])[]) {
  return rows.map(([n, depths]) => ({ n, depths }));
}
export const DENTISTS = ['D1', 'D2', 'D3'] as const;
export const SURGEONS = ['S1', 'S2'] as const;
/** The first letter of the code says what the participant is. */
export const tasksFor = (code: string): readonly Task[] =>
  code.startsWith('S') ? SURGEON : DENTIST;
