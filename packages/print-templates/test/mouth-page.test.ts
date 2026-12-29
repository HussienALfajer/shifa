// Spec B-01b criterion 6 (slice B-01-06): what the paper of the mouth says, without a browser.
import { Chart } from '@shifa/dental-chart/testing';
import { describe, expect, it } from 'vitest';
import { documentHtml, documentsHtml } from '../src/index.ts';
import { page } from './fixtures.ts';
import { fullMouth, mouthPage } from './mouth-fixtures.ts';

const options = { fontCss: '' };
const bodyOf = (of: ReturnType<typeof mouthPage>) => {
  const html = documentHtml(of, null, options);
  return html.slice(html.indexOf('<body>'), html.indexOf('<script>'));
};
const NASTY = `"><script>alert(1)</script>'&`;

describe('the paper of the mouth', () => {
  it('lists the mouth, then only the teeth that have something, in the order of the mouth', () => {
    const body = bodyOf(mouthPage(fullMouth()));
    const lines = [...body.matchAll(/<li><b>(.*?):<\/b>/gu)].map(([, name = '']) => name);
    expect(lines[0]).toBe('الفم');
    const numbers = lines.flatMap((l) => /\d\d/u.exec(l)?.[0] ?? []);
    expect(numbers).toEqual(
      '18 17 16 14 11 23 24 25 26 28 48 46 44 41 36'.split(' ').filter((n) => numbers.includes(n)),
    );
    expect(numbers).toHaveLength(15);
    // The mouth and the tooth beside another have no number: that one is in the list, never in the drawing.
    expect(lines.filter((l) => !/\d/u.test(l))).toHaveLength(2);
    expect(body.match(/<text /gu)).toHaveLength(32);
  });

  it('says when nothing is recorded, and never prints without its mouth', () => {
    expect(bodyOf(mouthPage(new Chart()))).toContain('لا شيء مسجّل على الأسنان.');
    expect(() => bodyOf(page({ kind: 'dental_chart' }))).toThrow('without its mouth');
  });

  it('a typed text of the frozen copy stays text', () => {
    const of = mouthPage(fullMouth());
    const { mouth } = of;
    if (mouth === null) throw new Error('no mouth');
    const body = bodyOf({
      ...of,
      mouth: {
        ...mouth,
        whole: mouth.whole.map((w) => ({ ...w, text: NASTY })),
        teeth: mouth.teeth.map((t) => ({ ...t, place: NASTY, found: [NASTY], plan: [NASTY] })),
      },
    });
    expect(body).not.toContain('<script');
    expect(body).toContain('&lt;script&gt;');
  });

  it('two mouths in one file each keep their own drawing', () => {
    const html = documentsHtml(
      [fullMouth(), new Chart()].map((c) => ({ page: mouthPage(c), images: null })) as never,
      options as never,
    );
    expect(html.match(/<svg class="mouth"/gu)).toHaveLength(2);
  });
});
