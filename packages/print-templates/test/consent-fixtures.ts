// Consents for the tests of their paper: nobody's, with the text of the drawings.
import type { ConsentPaper, PageData } from '@shifa/contracts';
import { page } from './fixtures.ts';

export const drawn = (extra: Partial<ConsentPaper> = {}): ConsentPaper => ({
  kind: 'extraction',
  text: {
    source: 'clinic',
    version: '3',
    title: 'موافقة على قلع سن',
    parts: {
      what: 'نخدّر المكان بإبرة، ثم نُخرج السن. قد نحتاج إلى قطب صغيرة.',
      benefits: 'السن متضرر ولا يفيد ترميمه، أو يسبب ألمًا أو التهابًا.',
      risks: [
        'ألم وتورّم ليومين أو ثلاثة، ونزف خفيف في اليوم الأول.',
        'قد يلتهب مكان السن ويحتاج إلى علاج.',
        'نادرًا: خدر في الشفة أو اللسان يزول غالبًا خلال أسابيع، وقد يبقى.',
        'قد يتأثر سن مجاور أو حشوته.',
      ].join('\n'),
      alternatives: 'معالجة السن وترميمه إن كان ذلك ممكنًا. اسأل طبيبك.',
      without: 'قد يزيد الألم أو ينتشر الالتهاب، وقد يصعب القلع لاحقًا.',
    },
    statement:
      'قرأت هذا النص أو قُرئ لي وفهمته، وسألت وأجابني الطبيب، وأوافق على قلع السن المذكور. أعرف أن لي أن أتراجع قبل البدء.',
  },
  items: [{ name: 'قلع بسيط', teeth: [18], area: null }],
  line: 'تتناول مميّعًا للدم. سننسّق مع طبيبك قبل القلع، ولا توقفه من نفسك.',
  how: 'screen',
  signedBy: { name: 'مريض تجريبي', relation: null, whyNotPatient: null },
  signedAt: '2027-01-02T07:12:00.000Z',
  signedOn: '2027-01-02',
  presentName: 'د. سمر العلي',
  reason: null,
  ...extra,
});
export const blank = (): ConsentPaper =>
  drawn({ how: 'blank', signedBy: null, signedAt: null, signedOn: null, presentName: null });

/** More than a page takes: every part and the line at their longest. */
export function long(): ConsentPaper {
  const text = drawn().text;
  if (!text) throw new Error('no text');
  const many = (words: string, max: number) =>
    words
      .repeat(Math.ceil(max / words.length))
      .slice(0, max)
      .trim();
  const { what, benefits, risks, alternatives, without } = text.parts;
  const parts = {
    what: many(`${what} `, 2000),
    benefits: many(`${benefits} `, 2000),
    risks: many(`${risks}\n`, 2000),
    alternatives: many(`${alternatives} `, 2000),
    without: many(`${without} `, 2000),
  };
  return drawn({
    text: { ...text, parts, source: 'shifa', version: '2026.1' },
    items: [18, 28, 38, 48].map((n) => ({ name: 'قلع جراحي', teeth: [n], area: null })),
  });
}

export const consentPage = (consent: ConsentPaper, extra: Partial<PageData> = {}): PageData =>
  page(
    {
      kind: 'dental_consent',
      number: consent.how === 'blank' ? null : '2027-000057',
      content: { lines: [], advice: null },
      consent,
      issuedOn: '2027-01-02',
      ...extra,
    },
    { paper: 'a4' },
  );
