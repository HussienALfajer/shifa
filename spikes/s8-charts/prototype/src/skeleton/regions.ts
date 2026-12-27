// The named places of the skeleton: joints and bones on the whole body, and the finer ones of a
// hand, a foot and the spine. A place's id is also its name in the solid (`art/bones.json`),
// without the side.
import type { Area, Region, SideRule } from './types.ts';

type More = Pick<Region, 'opens' | 'only'>;
const place =
  (rule: SideRule) =>
  (id: string, name: string, more: More = {}): Region => ({
    id,
    name,
    rule,
    area: 'body',
    ...more,
  });
const paired = place('paired');
const middle = place('midline');
const spine = place('spine');

export const BODY: readonly Region[] = [
  middle('head', 'الرأس'),
  middle('jaw', 'الفك السفلي', { only: 'front' }),
  paired('jaw-joint', 'مفصل الفك'),
  spine('neck', 'الفقرات الرقبية (الرقبة)', { opens: 'spine' }),
  spine('thoracic', 'الفقرات الظهرية', { opens: 'spine', only: 'back' }),
  spine('lumbar', 'الفقرات القطنية (أسفل الظهر)', { opens: 'spine' }),
  spine('sacrum', 'العجز', { only: 'back' }),
  spine('coccyx', 'العصعص', { only: 'back' }),
  paired('chest', 'الأضلاع'),
  middle('sternum', 'عظم القص', { only: 'front' }),
  paired('clavicle', 'الترقوة', { only: 'front' }),
  paired('collar-in', 'مفصل الترقوة مع القص', { only: 'front' }),
  paired('collar-out', 'مفصل الترقوة مع لوح الكتف'),
  paired('scapula', 'لوح الكتف', { only: 'back' }),
  paired('shoulder', 'الكتف'),
  paired('upper-arm', 'العضد'),
  paired('elbow', 'المرفق (الكوع)'),
  paired('radius', 'الساعد: الكعبرة'),
  paired('ulna', 'الساعد: الزند'),
  paired('wrist', 'الرسغ', { opens: 'hand' }),
  paired('hand', 'اليد', { opens: 'hand' }),
  paired('pelvis', 'الحوض (الحرقفة)'),
  middle('pubis', 'ارتفاق العانة', { only: 'front' }),
  paired('sacroiliac', 'المفصل العجزي الحرقفي', { only: 'back' }),
  paired('ischium', 'عظم الجلوس (الإسك)', { only: 'back' }),
  paired('hip', 'مفصل الورك'),
  paired('trochanter', 'المدور الكبير للفخذ'),
  paired('thigh', 'الفخذ'),
  paired('knee', 'الركبة'),
  paired('patella', 'الرضفة (صابونة الركبة)', { only: 'front' }),
  paired('plateau', 'أعلى الظنبوب (هضبة الظنبوب)'),
  paired('leg', 'الساق: الظنبوب'),
  paired('fibula', 'الساق: الشظية'),
  paired('ankle', 'الكاحل', { opens: 'foot' }),
  paired('heel', 'العقب (كعب القدم)', { opens: 'foot' }),
  paired('foot', 'القدم', { opens: 'foot' }),
];

const NEAR = 'السلامية الأولى';
const MIDDLE = 'السلامية الوسطى';
const END = 'السلامية الأخيرة';
const DIGIT_PARTS = [
  ['mc', 'عظم المشط'],
  ['mcp', 'مفصل قاعدة الإصبع'],
  ['p1', NEAR],
  ['pip', 'المفصل الأوسط (PIP)'],
  ['p2', MIDDLE],
  ['dip', 'المفصل الأخير (DIP)'],
  ['p3', END],
] as const;
const FIRST_PARTS = [
  ['mc', 'عظم المشط'],
  ['mcp', 'مفصل قاعدة الإصبع'],
  ['p1', NEAR],
  ['ip', 'المفصل الأخير (IP)'],
  ['p3', END],
] as const;
const FINGERS = ['الإبهام', 'السبابة', 'الوسطى', 'البنصر', 'الخنصر'];
const TOES = [
  'إصبع القدم الكبير',
  'إصبع القدم الثاني',
  'إصبع القدم الثالث',
  'إصبع القدم الرابع',
  'إصبع القدم الصغير',
];
const digits = (area: 'hand' | 'foot', names: readonly string[]): Region[] =>
  names.flatMap((digit, i) =>
    (i === 0 ? FIRST_PARTS : DIGIT_PARTS).map(([part, name]): Region => {
      const known = part === 'mcp' ? `${name} (${area === 'hand' ? 'MCP' : 'MTP'})` : name;
      return {
        id: `${area}-${String(i + 1)}-${part}`,
        name: `${digit}: ${known}`,
        rule: 'paired',
        area,
        parent: area,
      };
    }),
  );
const inside =
  (area: Area, parent: string, rule: SideRule = 'paired') =>
  ([id, name]: readonly [string, string]): Region => ({ id, name, rule, area, parent });

const PARTS = [
  ['neck', 'C', 7],
  ['thoracic', 'T', 12],
  ['lumbar', 'L', 5],
] as const;
const VERTEBRAE = PARTS.flatMap(([part, letter, count]) =>
  Array.from({ length: count }, (_, i) => ({ part, id: `${letter}${String(i + 1)}` })),
);

export const DETAILS: readonly Region[] = [
  ...(
    [
      ['scaphoid', 'العظم الزورقي'],
      ['lunate', 'العظم الهلالي'],
      ['triquetral', 'العظم المثلثي'],
      ['pisiform', 'العظم الحمصي'],
      ['trapezium', 'العظم المربعي'],
      ['trapezoid', 'العظم شبه المنحرف'],
      ['capitate', 'العظم الكبير'],
      ['hamate', 'العظم الكلّابي'],
    ] as const
  ).map(inside('hand', 'wrist')),
  inside('hand', 'hand')(['hand-1-cmc', 'الإبهام: مفصل الرسغ مع المشط (CMC)']),
  ...digits('hand', FINGERS),
  inside('foot', 'ankle')(['talus', 'الكاحل: عظم الكاحل (القعب)']),
  ...(
    [
      ['navicular', 'العظم الزورقي للقدم'],
      ['cuboid', 'العظم النردي'],
      ['cuneiform-medial', 'العظم الإسفيني الإنسي'],
      ['cuneiform-intermediate', 'العظم الإسفيني الأوسط'],
      ['cuneiform-lateral', 'العظم الإسفيني الوحشي'],
      ['midfoot', 'مفصل وسط القدم'],
    ] as const
  ).map(inside('foot', 'foot')),
  ...digits('foot', TOES),
  ...VERTEBRAE.map(({ part, id }) => inside('spine', part, 'spine')([id, `الفقرة ${id}`])),
  ...VERTEBRAE.map(({ part, id }, i) => {
    const next = VERTEBRAE[i + 1]?.id ?? 'S1';
    return inside('spine', part, 'spine')([`level-${id}-${next}`, `المستوى ${id}–${next}`]);
  }),
];

export const REGIONS: readonly Region[] = [...BODY, ...DETAILS];
const BY_ID = new Map(REGIONS.map((r) => [r.id, r]));
export function region(id: string): Region {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`No region ${id}`);
  return found;
}
/** Where a mark is seen on the whole body: a finger's joint shows on the hand. */
export const onBody = (r: Region): Region => (r.parent ? region(r.parent) : r);
/** What is looked at from near once this place is chosen. */
export const areaOf = (id: string): Area => {
  const r = region(id);
  return r.opens ?? r.area;
};

/** Places that lie on or under one another, so that a press cannot tell them apart. */
const CLOSE: readonly (readonly string[])[] = [
  ['knee', 'patella', 'plateau'],
  ['shoulder', 'collar-out', 'scapula', 'collar-in', 'clavicle'],
  ['hip', 'trochanter', 'pelvis', 'sacroiliac', 'ischium'],
  ['sacrum', 'coccyx', 'sacroiliac'],
  ['head', 'jaw', 'jaw-joint'],
  ['radius', 'ulna'],
  ['leg', 'fibula', 'plateau'],
];
/** The places offered by name beside the drawing. */
export function partsNear(id: string): readonly Region[] {
  const here = region(id);
  const area = areaOf(id);
  if (area === 'spine') return DETAILS.filter((r) => r.parent === onBody(here).id);
  if (area === 'body') {
    const near = CLOSE.filter((g) => g.includes(id)).flat();
    return [...new Set(near)].map(region);
  }
  const digit = /^(?:hand|foot)-\d/.exec(id)?.[0];
  if (digit) return DETAILS.filter((r) => r.id.startsWith(`${digit}-`));
  const limb = area === 'hand' ? ['hand', 'wrist'] : ['foot', 'ankle', 'heel'];
  return [...limb.map(region), ...DETAILS.filter((r) => r.area === area && !/-\d-/.test(r.id))];
}
