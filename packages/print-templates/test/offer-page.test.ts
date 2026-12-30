// Spec B-02a criterion 14 (slice B-02-02): what the paper of an offer says, without a browser.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { documentHtml } from '../src/index.ts';
import { AREA_TEXT, bridgeWords, toothText } from '../src/tooth-words.ts';
import { page } from './fixtures.ts';
import { drawn, item, long, offerPage } from './offer-fixtures.ts';

const bodyOf = (of: ReturnType<typeof offerPage>) => {
  const html = documentHtml(of, null, { fontCss: '' });
  return html.slice(html.indexOf('<body>'), html.indexOf('<script>'));
};
const textOf = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const NASTY = `"><script>alert(1)</script>'&`;

describe('the paper of an offer', () => {
  it('has the treatments by phase, each currency summed alone and the last day', () => {
    const text = textOf(bodyOf(offerPage(drawn())));
    expect(text).toContain('المرحلة الأولى: العاجل');
    expect(text).toContain('المرحلة الثانية السن');
    expect(text).toContain('1 × 60 دولار');
    expect(text).toContain('الرحى الأولى السفلية اليمنى');
    expect(text).toContain('الفم كله');
    expect(text).toContain('35 إلى 37');
    expect(text).toContain('السفلي الأيسر');
    expect(text).toContain('12 دولار 108 دولار');
    expect(text).toContain('المجموع: 618 دولار');
    expect(text).toContain('المجموع: 1,600 ل.ت');
    expect(text).toContain('حُسب الخيار المقترح. البديل: جسر زيركون 360 دولار');
    expect(text).toContain('العرض صالح حتى 28/01/2027 .');
    expect(text).toContain('اسم المريض أو ولي أمره:');
    expect(text).toContain('وليست فاتورة ولا موافقة طبية');
  });

  it('keeps cents, marks what was accepted before, and says nothing of choices without any', () => {
    const text = textOf(bodyOf(offerPage(long())));
    expect(text).toContain('25.50 دولار');
    expect(text.match(/\(قُبل من قبل\)/g)).toHaveLength(2);
    expect(text).not.toContain('الخيار المقترح');
  });

  it('an offer that no longer stands says so', () => {
    const over = { kind: 'over', printedAt: null, cancelledAt: null, withdrawnOn: null } as const;
    const text = textOf(bodyOf(offerPage(drawn(), { mark: over })));
    expect(text).toContain('انتهى هذا العرض، ولا يصلح للقبول');
    expect(text).toContain('كان العرض صالحًا حتى');
  });

  it('says where a treatment without a tooth is: the whole mouth, or a visit', () => {
    const [cleaning, sedation] = [
      item('تنظيف', ['USD', 20], { per: 'mouth' }),
      item('تهدئة', ['USD', 30], { per: 'visit' }),
    ];
    const text = textOf(bodyOf(offerPage({ ...drawn(), items: [cleaning, sedation] })));
    expect(text).toContain('الفم كله تنظيف');
    expect(text).toContain('الجلسة تهدئة');
  });

  it('a phase that names itself a phase is not told so twice', () => {
    const text = textOf(
      bodyOf(offerPage({ ...drawn(), phases: [{ name: 'المرحلة العاجلة' }, { name: null }] })),
    );
    expect(text).toContain('المرحلة العاجلة');
    expect(text).not.toContain('المرحلة الأولى');
  });

  it('typed text stays text, and it never prints without its plan', () => {
    const plan = drawn();
    const body = bodyOf(
      offerPage({
        ...plan,
        phases: [{ name: NASTY }, { name: null }],
        items: [
          item(NASTY, ['USD', 1]),
          item(NASTY, ['USD', 1], {
            choice: { groupId: '01900000-0000-7000-8000-0000000000ab', recommended: false },
          }),
        ],
      }),
    );
    expect(body).not.toContain('<script');
    expect(() => bodyOf(page({ kind: 'dental_offer' }))).toThrow('without its plan');
  });
});

describe('the names of teeth on paper', () => {
  const texts = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../i18n/src/locales/ar/dental.json'), 'utf8'),
  ) as Record<string, string>;

  it('are those of the screens', () => {
    const teeth = Object.keys(texts).filter((k) => /^tooth\d\d$/.test(k));
    expect(teeth).toHaveLength(52);
    for (const key of teeth) expect(toothText(Number(key.slice(5)))).toBe(texts[key]);
    for (const [area, words] of Object.entries(AREA_TEXT)) {
      expect(words).toBe(texts[`area_${area}`]);
    }
  });

  it('a bridge is read from its two ends, also over the middle', () => {
    expect(bridgeWords([37, 35, 36])).toEqual({ from: 35, to: 37, place: 'السفلي الأيسر' });
    expect(bridgeWords([21, 11, 12])).toEqual({ from: 12, to: 21, place: 'العلوي' });
  });
});
