// What is said of a record to the patient: only what was recorded, in everyday words, with the side
// inside the name. A proposal for the medical advisor.
import type { Draft, Finding, PainKind, Sign } from './model.ts';
import { onBody, region } from './regions.ts';
import type { Side } from './types.ts';

type Gender = 'f' | 'm';
const SIDED: Readonly<Record<Gender, Readonly<Record<Side, string>>>> = {
  f: { right: ' اليمنى', left: ' اليسرى', both: ' في الجهتين', midline: '' },
  m: { right: ' الأيمن', left: ' الأيسر', both: ' في الجهتين', midline: '' },
};
const NAMES: Readonly<Record<string, readonly [string, Gender]>> = {
  head: ['الرأس', 'm'],
  jaw: ['الفك السفلي', 'm'],
  'jaw-joint': ['مفصل الفك', 'm'],
  chest: ['الأضلاع', 'f'],
  sternum: ['عظمة الصدر', 'f'],
  clavicle: ['عظمة الترقوة', 'f'],
  'collar-in': ['مفصل الترقوة', 'm'],
  'collar-out': ['مفصل الترقوة', 'm'],
  scapula: ['لوح الكتف', 'm'],
  shoulder: ['الكتف', 'f'],
  'upper-arm': ['أعلى الذراع', 'f'],
  elbow: ['الكوع', 'm'],
  radius: ['الساعد', 'm'],
  ulna: ['الساعد', 'm'],
  wrist: ['المعصم', 'm'],
  hand: ['اليد', 'f'],
  pelvis: ['عظم الحوض', 'm'],
  pubis: ['مقدمة الحوض', 'f'],
  sacroiliac: ['مفصل الحوض الخلفي', 'm'],
  ischium: ['عظم الجلوس', 'm'],
  hip: ['مفصل الورك', 'm'],
  trochanter: ['جانب الورك', 'm'],
  thigh: ['الفخذ', 'f'],
  knee: ['الركبة', 'f'],
  patella: ['صابونة الركبة', 'f'],
  plateau: ['أعلى الساق', 'f'],
  leg: ['الساق', 'f'],
  fibula: ['جانب الساق', 'f'],
  ankle: ['الكاحل', 'm'],
  heel: ['كعب القدم', 'f'],
  foot: ['القدم', 'f'],
  midfoot: ['وسط القدم', 'f'],
};
const BACK: Readonly<Record<string, string>> = {
  neck: 'الرقبة',
  thoracic: 'أعلى الظهر',
  lumbar: 'أسفل الظهر',
  sacrum: 'أسفل الظهر عند الحوض',
  coccyx: 'العصعص',
};
const DIGITS = {
  hand: ['إبهام اليد', 'سبابة اليد', 'وسطى اليد', 'بنصر اليد', 'خنصر اليد'],
  foot: ['الكبير', 'الثاني', 'الثالث', 'الرابع', 'الصغير'].map((n) => `الإصبع ${n} من القدم`),
} as const;
const PART: Readonly<Record<string, string>> = {
  cmc: 'أول مفصل في',
  mc: 'عظم المشط عند',
  mcp: 'مفصل قاعدة',
  pip: 'المفصل الأوسط في',
  dip: 'المفصل الأخير في',
  ip: 'المفصل الأخير في',
};

export function plainPlace(id: string, side: Side | undefined): string {
  const r = region(id);
  const at = side ?? 'midline';
  if (r.rule === 'spine') {
    const name = BACK[onBody(r).id] ?? r.name;
    return at === 'midline'
      ? name
      : `${name} ${{ right: 'من اليمين', left: 'من اليسار', both: 'من الجهتين' }[at]}`;
  }
  const own = NAMES[id];
  if (own) return own[0] + SIDED[own[1]][at];
  const [, limb, digit, part] = /^(hand|foot)-(\d)-(.+)$/.exec(id) ?? [];
  if (limb === 'hand' || limb === 'foot') {
    const name = DIGITS[limb][Number(digit) - 1] ?? '';
    return `${PART[part ?? ''] ?? 'عظم'} ${name}${SIDED.f[at]}`;
  }
  return `عظم صغير في ${r.area === 'hand' ? 'اليد' : 'القدم'}${SIDED.f[at]}`;
}

const HOW: Readonly<Record<PainKind, string>> = {
  ache: 'ألم ثقيل',
  sharp: 'ألم حاد كالطعن',
  burning: 'حرقة',
  numb: 'خدر',
  tingling: 'تنميل كوخز الإبر',
  other: 'ألم',
};
const SEEN: Readonly<Record<Sign, string>> = {
  swelling: 'تورّم',
  tenderness: 'ألم عند الضغط عليه',
  stiffness: 'صعوبة في الحركة',
  deformity: 'تغيّر في الشكل',
  fracture: 'كسر',
};
export function told(f: Draft | Finding): string {
  const { pain, signs } = f;
  const felt = pain ? `تشعر هنا ب${HOW[pain.kind]}، وشدته ${String(pain.intensity)} من 10.` : '';
  const goes = pain?.to ? `ويمتد إلى ${plainPlace(pain.to.region, pain.to.side)}.` : '';
  const found = signs.length > 0 ? `وجدنا عند الفحص: ${signs.map((s) => SEEN[s]).join('، ')}.` : '';
  return [felt, goes, found].filter((s) => s !== '').join(' ');
}
