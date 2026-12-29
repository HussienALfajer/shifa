// The patient's sentences (spec B-01b criteria 7, 8, 13): every item in the mouth and in the plan, by
// table. The words are the approved drawings'.
import { describe, expect, it } from 'vitest';
import {
  EXTRACTION_REASONS,
  type ExtractionReason,
  type Item,
  type Listener,
  patientTooth,
  patientWide,
  placeName,
  TOLD_MOST,
  tellAll,
  tellTooth,
} from '../src/index.ts';
import { Chart } from './chart.ts';

const on = (tooth: number, beside = false) => ({ tooth, beside });
const told = (c: Chart, tooth: number, to: Listener = 'self') => {
  const t = tellTooth(c.mouth, on(tooth), to);
  if (!t) throw new Error('nothing told');
  return t;
};
const listed = (c: Chart, tooth: number) => patientTooth(c.mouth, on(tooth), 'self');
/** Teeth 14 and 16 with a gap between them. */
const gap = () => new Chart().add(15, 'missing');
const BRIDGE = [
  [14, 'abutment'],
  [15, 'pontic'],
  [16, 'abutment'],
] as const;

describe('the place, as a patient says it', () => {
  it.each([
    [46, 'self', 'ضرس تحت، يمينك'],
    [21, 'self', 'سن أمامي فوق، يسارك'],
    [13, 'self', 'ناب فوق، يمينك'],
    [35, 'self', 'ضرس صغير تحت، يسارك'],
    [28, 'self', 'ضرس العقل فوق، يسارك'],
    [84, 'daughter', 'ضرس لبني تحت، يمين ابنتك'],
    [61, 'son', 'سن لبني فوق، يسار ابنك'],
  ] as const)('%s to %s: %s', (n, to, words) => {
    expect(placeName(on(n), to)).toBe(words);
  });
  it('says that an extra tooth is beside it', () => {
    expect(placeName(on(11, true), 'self')).toBe('سن زائد قرب سن أمامي فوق، يمينك');
  });
});

describe('what was found', () => {
  it.each([
    ['O', 46, 'على وجه المضغ'],
    ['O', 11, 'على حافة السن'],
    ['B', 46, 'من جهة الخد'],
    ['B', 11, 'من الأمام'],
    ['L', 16, 'من جهة سقف الحلق'],
    ['L', 46, 'من جهة اللسان'],
    ['M', 46, 'بينه وبين السن المجاور'],
    ['V', 46, 'قرب اللثة'],
  ] as const)('caries on %s of %s is %s, and is to be discussed', (s, n, where) => {
    const t = told(new Chart().caries(n, [s]), n);
    expect(t.now).toBe(`هنا نخر في السن، ${where}. لم يُحدَّد علاجه بعد، ويُناقش مع الطبيب.`);
    expect(t).toMatchObject({ title: 'نخر (تسوّس)', after: null, tone: 'caries' });
  });
  it('says two places once each', () => {
    const c = new Chart().caries(46, ['M', 'D', 'O']);
    expect(listed(c, 46).found).toEqual(['نخر (تسوّس) بينه وبين السن المجاور وعلى وجه المضغ']);
  });
  it.each([
    ['fracture', 'سن مكسور', 'في السن كسر.', 'found'],
    ['root_remnant', 'بقايا جذر', 'بقي من السن جذره فقط.', 'found'],
    ['periapical_lesion', 'التهاب حول الجذر', 'حول طرف الجذر التهاب في العظم.', 'found'],
    ['mobility', 'سن متحرك', 'السن يتحرك أكثر من الطبيعي.', 'found'],
    ['impacted', 'سن لم يخرج', 'السن لم يخرج إلى مكانه.', 'found'],
    ['partly_erupted', 'سن لم يكتمل خروجه', 'السن لم يكتمل خروجه بعد.', 'watch'],
    ['watch', 'سن نراقبه', 'نراقب هذا السن في الزيارات القادمة.', 'watch'],
  ] as const)('%s', (item, title, sentence, dot) => {
    const c = new Chart().add(38, item);
    const t = told(c, 38);
    expect(t.title).toBe(title);
    const ask = dot === 'watch' ? '' : ' لم يُحدَّد علاجه بعد، ويُناقش مع الطبيب.';
    expect(t.now).toBe(`${sentence}${ask}`);
    expect(listed(c, 38)).toMatchObject({ dot, found: [sentence.replace(/\.$/u, '')] });
  });
});

describe('what is planned', () => {
  it.each<[Item, string, string, string]>([
    ['root_canal', 'هذا هو السن الآن.', 'ننظّف داخل السن ونحشو جذوره.', 'تنظيف الجذور وحشوها'],
    ['crown', 'هذا هو السن الآن.', 'نغطي السن بتاج يحميه.', 'تاج'],
    ['steel_crown', 'هذا هو السن الآن.', 'نغطي السن بتاج معدني يحميه.', 'تاج معدني'],
    ['veneer', 'هذا هو السن الآن.', 'نضع قشرة رقيقة على وجه السن.', 'قشرة'],
    ['post_core', 'هذا هو السن الآن.', 'نثبّت داخل الجذر وتدًا يحمل السن.', 'وتد داخل الجذر'],
    ['pulpotomy', 'هذا هو السن الآن.', 'نزيل الجزء المصاب من عصب السن.', 'علاج عصب السن اللبني'],
    [
      'sealant',
      'هذا هو السن الآن.',
      'ندهن مادة تسدّ شقوق السن وتحميه من النخر.',
      'مادة تحمي من النخر',
    ],
    ['fluoride_varnish', 'هذا هو السن الآن.', 'ندهن الفلورايد ليقوى السن.', 'فلورايد'],
  ])('%s', (item, now, after, name) => {
    const c = new Chart().plan(46, item);
    expect(told(c, 46)).toMatchObject({ now, after, tone: 'planned', title: 'علاج مخطط له' });
    expect(listed(c, 46)).toMatchObject({
      plan: [name],
      words: `${now} ${after}`.replace(`${now} `, ''),
    });
  });
  it('a filling, over caries and by itself', () => {
    const over = new Chart().caries(46).plan(46, 'filling', { surfaces: ['O'] });
    expect(told(over, 46).after).toBe('نزيل النخر ونضع حشوة.');
    expect(told(over, 46).now).toBe('هنا نخر في السن، على وجه المضغ.');
    const alone = new Chart().plan(46, 'filling', { surfaces: ['O'] });
    expect(told(alone, 46).after).toBe('نضع حشوة جديدة.');
  });
  it('a root canal again', () => {
    const c = new Chart().add(46, 'root_canal').plan(46, 'root_canal');
    expect(told(c, 46)).toMatchObject({
      now: 'عولجت جذور هذا السن وحُشيت من قبل.',
      after: 'نعيد تنظيف داخل السن وحشو جذوره.',
    });
  });
  it('an implant, its crown, and a crown on one that stands', () => {
    const c = gap().plan(15, 'implant');
    expect(told(c, 15)).toMatchObject({
      title: 'سن مفقود',
      now: 'هنا مكان سن مفقود.',
      after: 'نضع زرعة مكان السن المفقود. ويُركَّب عليها سن فيما بعد.',
      implant: true,
    });
    c.plan(15, 'crown');
    expect(told(c, 15).after).toBe('نضع زرعة مكان السن المفقود. ثم نركّب عليها تاجًا.');
    const stood = new Chart().add(15, 'implant').plan(15, 'crown');
    expect(told(stood, 15)).toMatchObject({
      now: 'هنا زرعة مكان السن.',
      after: 'نركّب تاجًا على الزرعة.',
    });
  });
  it('a bridge on teeth, and one that hangs on an implant', () => {
    const c = gap();
    c.go(c.bridging(BRIDGE));
    expect(told(c, 15).after).toBe('نركّب جسرًا يستند إلى السنين المجاورين ويملأ الفراغ.');
    expect(told(c, 14).after).toBe('نغطيه بتاج يحمل الجسر الذي يملأ الفراغ المجاور.');
    const i = gap().add(16, 'implant');
    i.go(i.bridging(BRIDGE));
    expect(told(i, 15).after).toBe('نركّب جسرًا يثبت على ما بجانبه ويملأ الفراغ.');
  });
  it('a bridge that stands fills its gap', () => {
    const c = gap();
    c.go(c.bridging(BRIDGE, 'existing'));
    expect(listed(c, 15)).toMatchObject({
      has: ['سن غير موجود، يملأ مكانه جسر'],
      words: 'سن غير موجود، يملأ مكانه جسر.',
      kinds: { has: 'gone' },
    });
    expect(tellTooth(c.mouth, on(15), 'self')).toBeNull();
  });
  it('a space maintainer', () => {
    const c = new Chart(8).add(84, 'extracted').plan(84, 'space_maintainer');
    expect(told(c, 84, 'son')).toMatchObject({
      place: 'ضرس لبني تحت، يمين ابنك',
      after: 'نضع قطعة صغيرة تحفظ المكان للسن القادم.',
    });
  });
});

describe('an extraction is told with its reason', () => {
  it.each(EXTRACTION_REASONS.map((r) => [r] as const))('%s', (reason: ExtractionReason) => {
    const c = new Chart().plan(48, 'extracted', { reason });
    const { after, now, title } = told(c, 48);
    expect(after).toMatch(/^نقلع هذا السن لأن.+\.$/u);
    expect(now).toBe('');
    expect(title).toBe('سن يحتاج قلعًا');
    expect(listed(c, 48)).toMatchObject({ plan: ['قلع'], kinds: { plan: 'out' } });
  });
  it('a typed one stays as it was typed', () => {
    const c = new Chart().plan(48, 'extracted', { reason: null, reasonText: 'يضغط على جاره.' });
    expect(told(c, 48).after).toBe('نقلع هذا السن، والسبب: يضغط على جاره.');
  });
});

describe('another dentist does it', () => {
  it('all of it', () => {
    const c = new Chart().plan(46, 'root_canal', { referred: true });
    expect(told(c, 46).after).toBe('يُحال إلى طبيب آخر من أجل: تنظيف الجذور وحشوها.');
    // An extraction is never without its reason.
    c.plan(48, 'extracted', { referred: true });
    expect(told(c, 48).after).toBe(
      'يُحال إلى طبيب آخر من أجل: قلع. والقلع لأنه عالق في العظم ولا يستطيع الخروج.',
    );
    c.plan(38, 'extracted', { referred: true, reason: null, reasonText: 'طلبه المريض.' });
    expect(told(c, 38).after).toBe('يُحال إلى طبيب آخر من أجل: قلع. وسبب القلع: طلبه المريض.');
    expect(listed(c, 46).plan).toEqual(['تنظيف الجذور وحشوها (عند طبيب آخر)']);
  });
  it('a part of it', () => {
    const c = new Chart().plan(46, 'root_canal', { referred: true }).plan(46, 'crown');
    expect(told(c, 46).after).toBe(
      'ننظّف داخل السن ونحشو جذوره. نغطي السن بتاج يحميه. ومنه عند طبيب آخر: تنظيف الجذور وحشوها.',
    );
  });
});

describe('what is in the mouth', () => {
  it.each<[Item, string]>([
    ['root_canal', 'عولجت جذوره'],
    ['crown', 'مغطى بتاج'],
    ['implant', 'زرعة مكان السن'],
    ['extracted', 'سن مقلوع'],
    ['missing', 'سن غير موجود'],
    ['steel_crown', 'مغطى بتاج معدني'],
    ['veneer', 'على وجهه قشرة'],
    ['post_core', 'فيه وتد يحمله'],
    ['pulpotomy', 'عولج عصبه'],
    ['sealant', 'عليه مادة تحميه من النخر'],
    ['fluoride_varnish', 'دُهن بالفلورايد'],
  ])('%s', (item, words) => {
    const c = new Chart().add(46, item);
    expect(listed(c, 46)).toMatchObject({ has: [words], words: `${words}.`, found: [], plan: [] });
    // It is there and nothing is to be done: the explanation has nothing to say of it.
    expect(tellTooth(c.mouth, on(46), 'self')).toBeNull();
  });
  it('a tooth with nothing on it is empty', () => {
    expect(listed(new Chart(), 11)).toMatchObject({ found: [], has: [], plan: [], words: '' });
  });
  it('the whole mouth and an arch', () => {
    const c = new Chart();
    const wide = (item: 'scaling' | 'denture', area: 'mouth' | 'upper', said: object) =>
      c.go({
        kind: 'add',
        item,
        said,
        parts: [{ recordId: c.id('wide'), tooth: null, beside: false, area, role: null }],
        groupId: null,
      });
    wide('scaling', 'mouth', { status: 'planned' });
    wide('denture', 'upper', { detail: 'partial' });
    expect(patientWide(c.mouth)).toEqual([
      { text: 'مخطط له: تنظيف الأسنان من القلح وتلميعها', kind: 'plan' },
      { text: 'جهاز أسنان متحرك، الفك العلوي', kind: 'has' },
    ]);
  });
});

it('what matters most comes first', () => {
  const c = new Chart()
    .add(11, 'watch')
    .caries(46)
    .plan(48, 'extracted')
    .add(36, 'periapical_lesion')
    .add(21, 'crown')
    .plan(24, 'crown');
  expect(tellAll(c.mouth, 'self').map((t) => t.tooth)).toEqual([48, 36, 46, 11, 24]);
  expect(TOLD_MOST).toBe(6);
});
it('no letter of a surface and no Latin word is told', () => {
  const c = new Chart().caries(46, ['M', 'O', 'D']).plan(46, 'filling', { surfaces: ['M', 'O'] });
  expect(JSON.stringify([told(c, 46).now, told(c, 46).after])).not.toMatch(/[A-Za-z]/u);
});
